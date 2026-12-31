import type {
  EitherOrQuestion,
  Lens,
  Priority,
  ReviewItem,
  SinglePassItem,
  SinglePassOutput,
  SinglePassQuestion,
  Slot,
  Span,
  Status,
} from "../../shared/schema.ts";
import { TBC_LABEL } from "../../shared/schema.ts";
import { VAGUE_TERMS, findVagueTermSpans } from "../../shared/vagueTerms.ts";
import { makeStableId } from "./ids.ts";
import {
  matchQuote,
  spansOverlap,
  tokenDiceSimilarity,
  tokenJaccardSimilarity,
} from "./quoteMatcher.ts";

/**
 * Conservative multi-pass fusion & Either/Or question synthesis.
 *
 * Ported in spirit from Custodian `fusion/policy.py` and Pramana
 * `evidence_gate.py` / `deduplicator.py`.
 *
 * Rule: when strict vs expanded (or any two passes) disagree on status OR
 * introduce materially different reading notes, NEVER pick a silent winner —
 * promote to `Unclear`, preserve all lens readings, and link an Either/Or question.
 */

export interface PassEntry {
  lens: Lens;
  output: SinglePassOutput;
}

export interface FusedItem {
  id: string;
  slot: Slot;
  summary: string;
  status: Status;
  raw_quote: string | null;
  source_quote: string | null;
  span: Span | null;
  readings: string[];
  done_test: string;
  raw_done_test: string | null;
  provenance: "3pass" | "2pass" | "1pass" | "deterministic";
  downgrade_reason?: string;
  pass_sources: Lens[];
}

export interface SlotDiffResult {
  items: FusedItem[];
  questions: EitherOrQuestion[];
}

interface PassItemRecord {
  lens: Lens;
  item: SinglePassItem;
  match: { start: number; end: number; verbatim: string } | null;
}

interface Cluster {
  slot: Slot;
  records: PassItemRecord[];
}

const LENS_ORDER: Record<Lens, number> = {
  strict: 0,
  standard: 1,
  expanded: 2,
};

const LENS_LABELS: Record<Lens, string> = {
  strict: "Strict",
  standard: "Standard",
  expanded: "Expanded",
};

export const PRIORITY_ORDER: Record<Priority, number> = {
  Blocker: 0,
  High: 1,
  Clarification: 2,
};

const SUMMARY_CLUSTER_THRESHOLD = 0.45;
const QUESTION_LINK_THRESHOLD = 0.3;
const QUESTION_DEDUP_THRESHOLD = 0.45;
const READING_DIVERGENCE_DICE_MAX = 0.55;

function provenanceForLensCount(count: number): FusedItem["provenance"] {
  if (count >= 3) return "3pass";
  if (count === 2) return "2pass";
  if (count === 1) return "1pass";
  return "deterministic";
}

function similarity(a: string, b: string): number {
  return Math.max(tokenDiceSimilarity(a, b), tokenJaccardSimilarity(a, b));
}

function hasMaterialReadingDivergence(notes: Array<{ lens: Lens; note: string }>): boolean {
  for (let i = 0; i < notes.length; i += 1) {
    const a = notes[i];
    if (!a) continue;
    for (let j = i + 1; j < notes.length; j += 1) {
      const b = notes[j];
      if (!b || a.lens === b.lens) continue;
      const normA = a.note.trim().toLowerCase();
      const normB = b.note.trim().toLowerCase();
      if (!normA || !normB || normA === normB) continue;
      if (tokenDiceSimilarity(normA, normB) < READING_DIVERGENCE_DICE_MAX) {
        return true;
      }
    }
  }
  return false;
}

function clusterMatchesRecord(cluster: Cluster, candidate: PassItemRecord): boolean {
  if (cluster.slot !== candidate.item.slot) return false;
  for (const existing of cluster.records) {
    if (
      existing.match &&
      candidate.match &&
      spansOverlap(
        { start: existing.match.start, end: existing.match.end },
        { start: candidate.match.start, end: candidate.match.end },
      )
    ) {
      return true;
    }
    if (similarity(existing.item.summary, candidate.item.summary) >= SUMMARY_CLUSTER_THRESHOLD) {
      return true;
    }
  }
  return false;
}

function clusterScore(cluster: Cluster, candidate: PassItemRecord): number {
  let best = 0;
  for (const existing of cluster.records) {
    let score = similarity(existing.item.summary, candidate.item.summary);
    if (
      existing.match &&
      candidate.match &&
      spansOverlap(
        { start: existing.match.start, end: existing.match.end },
        { start: candidate.match.start, end: candidate.match.end },
      )
    ) {
      score = Math.max(score, 1.0);
    }
    if (score > best) best = score;
  }
  return best;
}

function buildFusedItem(cluster: Cluster): FusedItem {
  const sorted = [...cluster.records].sort((a, b) => LENS_ORDER[a.lens] - LENS_ORDER[b.lens]);

  const lensSet = new Set<Lens>();
  const statusSet = new Set<Status>();
  const readingNotes: Array<{ lens: Lens; note: string }> = [];
  const readings: string[] = [];
  const seenReading = new Set<string>();

  for (const rec of sorted) {
    lensSet.add(rec.lens);
    statusSet.add(rec.item.status);
    const note = rec.item.reading_note?.trim();
    if (note) {
      readingNotes.push({ lens: rec.lens, note });
      const formatted = `${LENS_LABELS[rec.lens]}: ${note}`;
      const key = formatted.toLowerCase();
      if (!seenReading.has(key)) {
        seenReading.add(key);
        readings.push(formatted);
      }
    }
  }

  const passSources = [...lensSet].sort((a, b) => LENS_ORDER[a] - LENS_ORDER[b]);
  const primary = sorted[0];
  const summary = primary?.item.summary.trim() || "Unspecified requirement";

  const onlyStatus = statusSet.size === 1 ? [...statusSet][0] : undefined;
  let status: Status;
  let downgradeReason: string | undefined;

  if (statusSet.size > 1) {
    status = "Unclear";
    downgradeReason = "lens_divergence";
  } else if (onlyStatus === "Confirmed" && hasMaterialReadingDivergence(readingNotes)) {
    status = "Unclear";
    downgradeReason = "lens_divergence";
  } else {
    status = onlyStatus ?? "Missing";
  }

  // Prefer verified quote matches ordered by lens strictness (strict > standard > expanded).
  const matchedRec = sorted.find((r) => r.match !== null);
  const rawQuoteRec = matchedRec ?? sorted.find((r) => r.item.source_quote && r.item.source_quote.trim().length > 0);
  const rawQuote = matchedRec?.match?.verbatim ?? rawQuoteRec?.item.source_quote ?? null;
  const verifiedQuote = matchedRec?.match?.verbatim ?? null;
  const verifiedSpan: Span | null = matchedRec?.match
    ? { start: matchedRec.match.start, end: matchedRec.match.end }
    : null;

  const rawDoneTestRec = sorted.find((r) => r.item.done_test && r.item.done_test.trim().length > 0);
  const rawDoneTest = rawDoneTestRec?.item.done_test?.trim() ?? null;

  const seed = `${cluster.slot}|${verifiedSpan ? `${verifiedSpan.start}:${verifiedSpan.end}` : summary.toLowerCase()}`;

  const fused: FusedItem = {
    id: makeStableId("item", seed),
    slot: cluster.slot,
    summary,
    status,
    raw_quote: rawQuote,
    source_quote: verifiedQuote,
    span: verifiedSpan,
    readings,
    done_test: TBC_LABEL,
    raw_done_test: rawDoneTest,
    provenance: provenanceForLensCount(passSources.length),
    pass_sources: passSources,
  };

  if (downgradeReason) {
    fused.downgrade_reason = downgradeReason;
  }

  return fused;
}

function resolveUniqueItemIds(items: FusedItem[]): FusedItem[] {
  const used = new Map<string, number>();
  return items.map((item) => {
    const count = used.get(item.id) ?? 0;
    used.set(item.id, count + 1);
    if (count === 0) return item;
    return { ...item, id: `${item.id}_${count + 1}` };
  });
}

function findBestLinkedItem(
  candidate: SinglePassQuestion,
  items: ReadonlyArray<Pick<FusedItem, "id" | "summary" | "span">>,
  rawText: string,
): string | null {
  if (items.length === 0) return null;

  const qMatch = matchQuote(rawText, candidate.target_quote);
  if (qMatch) {
    const qSpan: Span = { start: qMatch.start, end: qMatch.end };
    const overlapping = items.filter((item) => spansOverlap(qSpan, item.span));
    if (overlapping.length === 1 && overlapping[0]) {
      return overlapping[0].id;
    }
    if (overlapping.length > 1) {
      let bestItem = overlapping[0]!;
      let bestSim = -1;
      for (const item of overlapping) {
        const sim = similarity(candidate.target_summary, item.summary);
        if (sim > bestSim) {
          bestSim = sim;
          bestItem = item;
        }
      }
      return bestItem.id;
    }
  }

  let bestItem: Pick<FusedItem, "id" | "summary" | "span"> | null = null;
  let bestSim = QUESTION_LINK_THRESHOLD;
  for (const item of items) {
    const sim = similarity(candidate.target_summary, item.summary);
    if (sim >= bestSim) {
      bestSim = sim;
      bestItem = item;
    }
  }

  return bestItem?.id ?? null;
}

function deduplicateQuestions(questions: EitherOrQuestion[]): EitherOrQuestion[] {
  const sorted = [...questions].sort((a, b) => {
    const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (pDiff !== 0) return pDiff;
    const itemDiff = a.linked_item_id.localeCompare(b.linked_item_id);
    if (itemDiff !== 0) return itemDiff;
    return a.id.localeCompare(b.id);
  });

  const kept: EitherOrQuestion[] = [];
  for (const q of sorted) {
    const duplicate = kept.some(
      (existing) =>
        existing.linked_item_id === q.linked_item_id &&
        (tokenDiceSimilarity(existing.prompt, q.prompt) >= QUESTION_DEDUP_THRESHOLD ||
          existing.priority === q.priority),
    );
    if (!duplicate) {
      kept.push(q);
    }
  }
  return kept;
}

export function sortQuestions(questions: EitherOrQuestion[]): EitherOrQuestion[] {
  return [...questions].sort((a, b) => {
    const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (pDiff !== 0) return pDiff;
    const itemDiff = a.linked_item_id.localeCompare(b.linked_item_id);
    if (itemDiff !== 0) return itemDiff;
    return a.id.localeCompare(b.id);
  });
}

/** Synthesizes a clean Either/Or clarification question for an `Unclear` item lacking one. */
export function synthesizeQuestionForUnclearItem(
  item: Pick<ReviewItem, "id" | "summary" | "source_quote" | "readings">,
): EitherOrQuestion {
  const lookupText = item.source_quote ?? item.summary;
  const vagueHits = findVagueTermSpans(lookupText);
  const firstHit = vagueHits[0];

  if (firstHit) {
    const entry = firstHit.entry;
    return {
      id: makeStableId("q", `${item.id}|${entry.term}`),
      priority: entry.priority,
      linked_item_id: item.id,
      prompt: `By "${firstHit.verbatim}", which scope option do you prefer?`,
      option_a: entry.optionA,
      option_b: entry.optionB,
    };
  }

  // Fallback check on summary if source_quote was null or had no direct lexicon hit.
  const summaryHit = findVagueTermSpans(item.summary)[0];
  if (summaryHit) {
    const entry = summaryHit.entry;
    return {
      id: makeStableId("q", `${item.id}|${entry.term}`),
      priority: entry.priority,
      linked_item_id: item.id,
      prompt: `Could you clarify "${summaryHit.verbatim}" so we lock the right scope?`,
      option_a: entry.optionA,
      option_b: entry.optionB,
    };
  }

  const label = item.source_quote ? `"${item.source_quote}"` : item.summary;
  const cleanReadingA = item.readings[0]?.replace(/^(?:Strict|Standard|Expanded):\s*/i, "").trim();
  const cleanReadingB = item.readings[1]?.replace(/^(?:Strict|Standard|Expanded):\s*/i, "").trim();

  // Check if any VAGUE_TERMS entry substring appears inside readings for fallback options.
  const readingHit = item.readings.length > 0 ? VAGUE_TERMS.find((t) => lookupText.toLowerCase().includes(t.term)) : undefined;

  return {
    id: makeStableId("q", `${item.id}|clarify`),
    priority: "High",
    linked_item_id: item.id,
    prompt: `Which interpretation should we treat as agreed for ${label}?`,
    option_a: cleanReadingA || readingHit?.optionA || "Narrower interpretation (fixed baseline scope)",
    option_b: cleanReadingB || readingHit?.optionB || "Broader interpretation (expanded scope, quote separately)",
  };
}

/**
 * Fuses 1–3 structured lens passes conservatively into clustered items and
 * deduplicated, linked Either/Or questions.
 */
export function fusePasses(rawText: string, passes: readonly PassEntry[]): SlotDiffResult {
  const orderedPasses = [...passes].sort((a, b) => LENS_ORDER[a.lens] - LENS_ORDER[b.lens]);
  const clusters: Cluster[] = [];

  for (const pass of orderedPasses) {
    for (const item of pass.output.items) {
      const match = matchQuote(rawText, item.source_quote);
      const record: PassItemRecord = { lens: pass.lens, item, match };

      let bestCluster: Cluster | null = null;
      let bestScore = -1;
      for (const cluster of clusters) {
        if (!clusterMatchesRecord(cluster, record)) continue;
        const score = clusterScore(cluster, record);
        if (score > bestScore) {
          bestScore = score;
          bestCluster = cluster;
        }
      }

      if (bestCluster) {
        bestCluster.records.push(record);
      } else {
        clusters.push({ slot: item.slot, records: [record] });
      }
    }
  }

  const fusedItems = resolveUniqueItemIds(clusters.map(buildFusedItem));

  const candidateQuestions: EitherOrQuestion[] = [];
  for (const pass of orderedPasses) {
    for (const q of pass.output.either_or_candidates) {
      const linkedId = findBestLinkedItem(q, fusedItems, rawText);
      if (!linkedId) continue;
      candidateQuestions.push({
        id: makeStableId("q", `${linkedId}|${q.prompt.toLowerCase()}`),
        priority: q.priority,
        linked_item_id: linkedId,
        prompt: q.prompt.trim(),
        option_a: q.option_a.trim(),
        option_b: q.option_b.trim(),
      });
    }
  }

  const deduped = deduplicateQuestions(candidateQuestions);
  const coveredIds = new Set(deduped.map((q) => q.linked_item_id));

  for (const item of fusedItems) {
    if (item.status === "Unclear" && !coveredIds.has(item.id)) {
      deduped.push(synthesizeQuestionForUnclearItem(item));
      coveredIds.add(item.id);
    }
  }

  return {
    items: fusedItems,
    questions: sortQuestions(deduped),
  };
}
