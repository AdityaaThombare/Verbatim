import {
  AnalysisResponseSchema,
  TBC_LABEL,
  type AnalysisResponse,
  type EitherOrQuestion,
  type ReviewItem,
} from "../../shared/schema.ts";
import { getGapDefsForDomain, type DomainPackId } from "../../shared/domainPacks.ts";
import { findVagueTermSpans, hasNumericBound, type RequiredGapDef } from "../../shared/vagueTerms.ts";
import { detectScopeConflicts } from "./conflicts.ts";
import { makeStableId } from "./ids.ts";
import { matchQuote, tokenDiceSimilarity } from "./quoteMatcher.ts";
import {
  fusePasses,
  sortQuestions,
  synthesizeQuestionForUnclearItem,
  type PassEntry,
} from "./slotDiff.ts";

/**
 * Non-bypassable deterministic citation gate.
 *
 * Enforced invariants:
 * 1. Hallucination Gate: `Confirmed` with null/unverified quote -> `Missing` (`unverified_quote`).
 * 2. Unclear Quote Gate: `Unclear` with unverified quote stays `Unclear` only with
 *    divergent/multi-reading context (quote/span nulled), else `Missing` (`unverified_quote`).
 * 3. Vague-Term Gate: `Confirmed` whose verified quote contains a vague term without
 *    a numeric bound -> `Unclear` (`vague_term`) with competing readings.
 * 4. Done Test Lock: empty, ungrounded, or unquantified vague `done_test` -> `"To be confirmed"`.
 * 5. Fixed Gap Injector: injects missing required slots (`date`, `responsibility`,
 *    `feature` breakdown, `definition_of_done`) + linked Either/Or questions.
 * 6. Final Hard Assertion: ZERO items leave with `status === "Confirmed"` and missing/invalid span.
 */

export interface CitationGateMetaBase {
  model: string;
  latency_ms: number;
  input_tokens?: number;
  output_tokens?: number;
  input_hash?: string;
  warnings?: string[];
  mode?: "full" | "partial" | "fallback";
  passes_completed?: number;
  domain?: DomainPackId;
}

function lockDoneTest(rawText: string, candidate: string | null | undefined): string {
  const trimmed = candidate?.trim();
  if (!trimmed || trimmed.toLowerCase() === TBC_LABEL.toLowerCase()) {
    return TBC_LABEL;
  }

  const matched = matchQuote(rawText, trimmed);
  if (!matched) {
    return TBC_LABEL;
  }

  const vagueHits = findVagueTermSpans(matched.verbatim);
  if (vagueHits.length > 0 && !hasNumericBound(matched.verbatim)) {
    return TBC_LABEL;
  }

  return matched.verbatim;
}

function uniqueReadings(readings: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of readings) {
    const trimmed = r.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

function hasGapCoverage(
  items: readonly ReviewItem[],
  gap: RequiredGapDef,
): boolean {
  // Covered if any surviving Confirmed/Unclear item matches the gap keywords.
  const activeHit = items.some(
    (item) =>
      item.status !== "Missing" &&
      gap.satisfiedBy.test(`${item.summary} ${item.source_quote ?? ""}`),
  );
  if (activeHit) return true;

  // Avoid emitting a duplicate Missing item if the same slot already carries an equivalent gap.
  return items.some(
    (item) =>
      item.status === "Missing" &&
      item.slot === gap.slot &&
      (gap.satisfiedBy.test(item.summary) ||
        tokenDiceSimilarity(item.summary, gap.summary) >= 0.35),
  );
}

export function runCitationGate(
  rawText: string,
  passes: readonly PassEntry[],
  metaBase: CitationGateMetaBase,
): AnalysisResponse {
  const fused = fusePasses(rawText, passes);
  const gatedItems: ReviewItem[] = [];

  for (const candidate of fused.items) {
    const verified = matchQuote(rawText, candidate.source_quote ?? candidate.raw_quote);
    let status = candidate.status;
    let sourceQuote: string | null = verified ? verified.verbatim : null;
    let span = verified ? { start: verified.start, end: verified.end } : null;
    let readings = [...candidate.readings];
    let downgradeReason = candidate.downgrade_reason;
    const doneTest = lockDoneTest(rawText, candidate.raw_done_test);

    if (status === "Confirmed") {
      // Invariant 1: Hallucination Gate
      if (!verified || !sourceQuote || !span) {
        status = "Missing";
        sourceQuote = null;
        span = null;
        downgradeReason = "unverified_quote";
      } else {
        // Invariant 3: Vague-Term Gate
        const vagueHits = findVagueTermSpans(sourceQuote);
        if (vagueHits.length > 0 && !hasNumericBound(sourceQuote)) {
          status = "Unclear";
          downgradeReason = "vague_term";
          if (readings.length === 0) {
            const added: string[] = [];
            for (const hit of vagueHits) {
              added.push(hit.entry.readingA, hit.entry.readingB);
            }
            readings = uniqueReadings(added);
          }
        }
      }
    } else if (status === "Unclear") {
      // Invariant 2: Unclear Quote Gate
      if (!verified) {
        sourceQuote = null;
        span = null;
        const hasDivergentContext =
          readings.length >= 2 || downgradeReason === "lens_divergence";
        if (!hasDivergentContext) {
          status = "Missing";
          downgradeReason = "unverified_quote";
        }
      }
    } else {
      // Missing items never carry a fabricated quote or span.
      sourceQuote = null;
      span = null;
    }

    const item: ReviewItem = {
      id: candidate.id,
      slot: candidate.slot,
      summary: candidate.summary,
      status,
      source_quote: sourceQuote,
      span,
      readings: uniqueReadings(readings),
      done_test: doneTest,
      provenance: candidate.provenance,
      pass_sources: candidate.pass_sources,
    };
    if (downgradeReason) {
      item.downgrade_reason = downgradeReason;
    }

    gatedItems.push(item);
  }

  // Invariant 5: Fixed Gap Injector
  const questions: EitherOrQuestion[] = [];
  const validItemIds = new Set(gatedItems.map((i) => i.id));
  for (const q of fused.questions) {
    if (validItemIds.has(q.linked_item_id)) {
      questions.push(q);
    }
  }

  const gapDefs = getGapDefsForDomain(metaBase.domain);
  for (const gap of gapDefs) {
    if (hasGapCoverage(gatedItems, gap)) continue;

    const gapItemId = makeStableId("item", gap.id);
    const gapItem: ReviewItem = {
      id: gapItemId,
      slot: gap.slot,
      summary: gap.summary,
      status: "Missing",
      source_quote: null,
      span: null,
      readings: [],
      done_test: TBC_LABEL,
      provenance: "deterministic",
    };
    gatedItems.push(gapItem);
    validItemIds.add(gapItemId);

    questions.push({
      id: makeStableId("q", gap.id),
      priority: gap.priority,
      linked_item_id: gapItemId,
      prompt: gap.prompt,
      option_a: gap.optionA,
      option_b: gap.optionB,
    });
  }

  // Invariant 5b: Deterministic Contradiction Detector (flags conflicting verbatim pairs)
  const conflicts = detectScopeConflicts(rawText);
  for (const conflict of conflicts) {
    gatedItems.push(conflict.item);
    validItemIds.add(conflict.item.id);
    questions.push(conflict.question);
  }

  // Synthesize Either/Or questions for any Unclear item (e.g., freshly downgraded by vague_term gate).
  const coveredItemIds = new Set(questions.map((q) => q.linked_item_id));
  for (const item of gatedItems) {
    if (item.status === "Unclear" && !coveredItemIds.has(item.id)) {
      questions.push(synthesizeQuestionForUnclearItem(item));
      coveredItemIds.add(item.id);
    }
  }

  // Invariant 6: Final Hard Assertion — 0% ungrounded Confirmed leakage.
  const finalItems: ReviewItem[] = gatedItems.map((item) => {
    if (item.status === "Confirmed") {
      if (
        item.span === null ||
        item.source_quote === null ||
        item.span.start < 0 ||
        item.span.end <= item.span.start ||
        item.span.end > rawText.length ||
        rawText.slice(item.span.start, item.span.end) !== item.source_quote
      ) {
        return {
          ...item,
          status: "Missing",
          source_quote: null,
          span: null,
          downgrade_reason: "unverified_quote",
        };
      }
    }
    return item;
  });

  const passesCompleted = Math.min(3, Math.max(0, metaBase.passes_completed ?? passes.length));
  const mode =
    metaBase.mode ?? (passesCompleted >= 3 ? "full" : passesCompleted > 0 ? "partial" : "fallback");

  const meta: AnalysisResponse["meta"] = {
    mode,
    passes_completed: passesCompleted,
    model: metaBase.model,
    latency_ms: Math.max(0, metaBase.latency_ms),
    warnings: [...(metaBase.warnings ?? [])],
  };
  if (metaBase.input_tokens !== undefined) {
    meta.input_tokens = metaBase.input_tokens;
  }
  if (metaBase.output_tokens !== undefined) {
    meta.output_tokens = metaBase.output_tokens;
  }
  if (metaBase.input_hash !== undefined) {
    meta.input_hash = metaBase.input_hash;
  }

  return AnalysisResponseSchema.parse({
    items: finalItems,
    either_or_questions: sortQuestions(questions),
    meta,
  });
}
