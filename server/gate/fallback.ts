import {
  AnalysisResponseSchema,
  TBC_LABEL,
  type AnalysisResponse,
  type EitherOrQuestion,
  type ReviewItem,
  type Slot,
} from "../../shared/schema.ts";
import { getGapDefsForDomain, type DomainPackId } from "../../shared/domainPacks.ts";
import { findVagueTermSpans, type VagueTermEntry } from "../../shared/vagueTerms.ts";
import { detectScopeConflicts } from "./conflicts.ts";
import { makeStableId } from "./ids.ts";
import { sortQuestions } from "./slotDiff.ts";

/**
 * Pure TS deterministic offline fallback.
 *
 * ZERO Node imports — executes identically in browser and Node/Vercel serverless.
 * Never fabricates `Confirmed` items; only emits verbatim-anchored `Unclear`
 * items from `VAGUE_TERMS` plus missing required gap items from `REQUIRED_GAP_DEFS`.
 */

function slotForVagueEntry(entry: VagueTermEntry): Slot {
  if (entry.category === "unbounded_time") {
    return "date";
  }
  if (entry.category === "unbounded_scope") {
    if (
      entry.term === "and all that" ||
      entry.term === "etc." ||
      entry.term === "final adjustments"
    ) {
      return "deliverable";
    }
    return "feature";
  }
  if (
    entry.term === "really good" ||
    entry.term === "good work" ||
    entry.term === "fast-loading"
  ) {
    return "definition_of_done";
  }
  return "deliverable";
}

export function runDeterministicFallback(
  rawText: string,
  warnings: string[] = [],
  latencyMs = 0,
  model = "deterministic-fallback",
  domain: DomainPackId = "general",
): AnalysisResponse {
  const items: ReviewItem[] = [];
  const questions: EitherOrQuestion[] = [];
  const seenTerms = new Set<string>();

  const vagueMatches = findVagueTermSpans(rawText);
  for (const match of vagueMatches) {
    const termKey = match.entry.term.toLowerCase();
    if (seenTerms.has(termKey)) continue;
    seenTerms.add(termKey);

    const itemId = makeStableId("item", `vague|${termKey}|${match.start}:${match.end}`);
    const slot = slotForVagueEntry(match.entry);

    items.push({
      id: itemId,
      slot,
      summary: `Vague wording "${match.verbatim}" needs concrete bounds before quoting.`,
      status: "Unclear",
      source_quote: match.verbatim,
      span: { start: match.start, end: match.end },
      readings: [match.entry.readingA, match.entry.readingB],
      done_test: TBC_LABEL,
      provenance: "deterministic",
      downgrade_reason: "vague_term",
    });

    questions.push({
      id: makeStableId("q", `vague|${termKey}`),
      priority: match.entry.priority,
      linked_item_id: itemId,
      prompt: `By "${match.verbatim}", which option matches what you have in mind?`,
      option_a: match.entry.optionA,
      option_b: match.entry.optionB,
    });
  }

  for (const conflict of detectScopeConflicts(rawText)) {
    items.push(conflict.item);
    questions.push(conflict.question);
  }

  for (const gap of getGapDefsForDomain(domain)) {
    const gapItemId = makeStableId("item", gap.id);
    items.push({
      id: gapItemId,
      slot: gap.slot,
      summary: gap.summary,
      status: "Missing",
      source_quote: null,
      span: null,
      readings: [],
      done_test: TBC_LABEL,
      provenance: "deterministic",
    });

    questions.push({
      id: makeStableId("q", gap.id),
      priority: gap.priority,
      linked_item_id: gapItemId,
      prompt: gap.prompt,
      option_a: gap.optionA,
      option_b: gap.optionB,
    });
  }

  return AnalysisResponseSchema.parse({
    items,
    either_or_questions: sortQuestions(questions),
    meta: {
      mode: "fallback",
      passes_completed: 0,
      model,
      latency_ms: Math.max(0, latencyMs),
      warnings: [...warnings],
    },
  });
}
