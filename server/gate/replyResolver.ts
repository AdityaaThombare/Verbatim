import type {
  EitherOrQuestion,
  Priority,
  ReviewItem,
  ReviewItemOverride,
  Span,
} from "../../shared/schema.ts";
import { matchQuote, tokenDiceSimilarity } from "./quoteMatcher.ts";

export interface ScopeDiffEntry {
  questionId: string;
  itemId: string;
  priority: Priority;
  prompt: string;
  originalStatus: ReviewItem["status"];
  originalQuote: string | null;
  choice: "A" | "B" | "custom";
  replyQuote: string;
  replySpan: Span;
  resolutionNote: string;
}

export interface ReplyResolutionResult {
  overrides: Record<string, ReviewItemOverride>;
  resolvedQuestionIds: string[];
  diffs: ScopeDiffEntry[];
  unmatchedLines: string[];
}

const PRIORITY_ORDER: Record<Priority, number> = {
  Blocker: 0,
  High: 1,
  Clarification: 2,
};

function orderQuestions(questions: readonly EitherOrQuestion[]): EitherOrQuestion[] {
  return [...questions].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}

function resolveChoiceFromText(
  text: string,
  question: EitherOrQuestion,
): { choice: "A" | "B" | "custom"; note: string } | null {
  // Explicit custom answer marker FIRST (emitted by Verbatim's Client Choice Card)
  const customMatch = /^\s*custom\s*:\s*(.+)$/i.exec(text);
  if (customMatch?.[1]?.trim()) {
    return { choice: "custom", note: customMatch[1].trim() };
  }

  const optAMatch = /\boption\s*a\b/i.test(text);
  const optBMatch = /\boption\s*b\b/i.test(text);

  if (optAMatch && !optBMatch) {
    return { choice: "A", note: `Option A: ${question.option_a}` };
  }
  if (optBMatch && !optAMatch) {
    return { choice: "B", note: `Option B: ${question.option_b}` };
  }

  // Standalone single-letter choice like "A" / "B" after delimiter
  const bareLetter = /^\s*([AB])\b(?:\s*[-:.,)]|\s*$)/i.exec(text);
  if (bareLetter?.[1]) {
    const letter = bareLetter[1].toUpperCase();
    return letter === "A"
      ? { choice: "A", note: `Option A: ${question.option_a}` }
      : { choice: "B", note: `Option B: ${question.option_b}` };
  }

  // Semantic token similarity against option text (only used when choosing between A/B
  // inside an explicit answer line that already passes verbatim matchQuote!)
  const simA = tokenDiceSimilarity(text, question.option_a);
  const simB = tokenDiceSimilarity(text, question.option_b);
  if (simA >= 0.45 && simA - simB >= 0.15) {
    return { choice: "A", note: `Option A: ${question.option_a}` };
  }
  if (simB >= 0.45 && simB - simA >= 0.15) {
    return { choice: "B", note: `Option B: ${question.option_b}` };
  }

  return null;
}

/**
 * Deterministically resolves a pasted client reply against prioritised Either/Or questions.
 *
 * Pure TypeScript (zero Node imports — runs identically in browser & Node).
 * Safety rule: an item graduates to `Confirmed` ONLY when a verbatim excerpt matches
 * inside `replyText` via the index-preserving `matchQuote()` verifier. Unanswered items
 * remain untouched (`To be confirmed`).
 */
export function resolveClientReply(
  replyText: string,
  items: readonly ReviewItem[],
  questions: readonly EitherOrQuestion[],
): ReplyResolutionResult {
  const ordered = orderQuestions(questions);
  const itemsById = new Map<string, ReviewItem>();
  for (const item of items) {
    itemsById.set(item.id, item);
  }

  const overrides: Record<string, ReviewItemOverride> = {};
  const resolvedQuestionIds: string[] = [];
  const diffs: ScopeDiffEntry[] = [];
  const unmatchedLines: string[] = [];
  const resolvedSet = new Set<string>();

  const lines = replyText.replace(/\r\n/g, "\n").split("\n");

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    // Skip friendly intro/outro lines from Client Choice Card export
    if (/^(here are my choices|thanks|best|regards|cheers|verbatim)/i.test(trimmed)) continue;

    // 1. Structured reference matching: "[q_1]" or "Q1:" or "1)" / "1."
    let matchedQuestion: EitherOrQuestion | undefined;
    let answerBody = trimmed;

    const idMatch = /^\[([a-zA-Z0-9_-]+)\]\s*[:\-–—]?\s*(.+)$/.exec(trimmed);
    if (idMatch?.[1] && idMatch[2]) {
      const targetId = idMatch[1];
      matchedQuestion = ordered.find((q) => q.id === targetId);
      if (matchedQuestion) {
        answerBody = idMatch[2].trim();
      }
    }

    if (!matchedQuestion) {
      const numMatch = /^(?:q|question)?\s*(\d{1,2})\s*[.):\-–—]\s*(.+)$/i.exec(trimmed);
      if (numMatch?.[1] && numMatch[2]) {
        const idx = Number.parseInt(numMatch[1], 10) - 1;
        if (idx >= 0 && idx < ordered.length) {
          matchedQuestion = ordered[idx];
          answerBody = numMatch[2].trim();
        }
      }
    }

    // 2. Fallback: find best question whose option text strongly matches this line
    if (!matchedQuestion) {
      let bestScore = 0;
      for (const q of ordered) {
        if (resolvedSet.has(q.id)) continue;
        const score = Math.max(
          tokenDiceSimilarity(trimmed, q.option_a),
          tokenDiceSimilarity(trimmed, q.option_b),
        );
        if (score >= 0.5 && score > bestScore) {
          bestScore = score;
          matchedQuestion = q;
        }
      }
    }

    if (!matchedQuestion || resolvedSet.has(matchedQuestion.id)) {
      unmatchedLines.push(trimmed);
      continue;
    }

    const parsedChoice = resolveChoiceFromText(answerBody, matchedQuestion);
    if (!parsedChoice) {
      unmatchedLines.push(trimmed);
      continue;
    }

    // Verify verbatim quote inside the original replyText with exact [start, end] offsets
    const quoteCheck = matchQuote(replyText, trimmed);
    if (!quoteCheck) {
      unmatchedLines.push(trimmed);
      continue;
    }

    const linkedItem = itemsById.get(matchedQuestion.linked_item_id);
    if (!linkedItem) {
      unmatchedLines.push(trimmed);
      continue;
    }

    resolvedSet.add(matchedQuestion.id);
    resolvedQuestionIds.push(matchedQuestion.id);

    overrides[linkedItem.id] = {
      status: "Confirmed",
      reply_quote: quoteCheck.verbatim,
      reply_span: { start: quoteCheck.start, end: quoteCheck.end },
      resolution_note: parsedChoice.note,
    };

    diffs.push({
      questionId: matchedQuestion.id,
      itemId: linkedItem.id,
      priority: matchedQuestion.priority,
      prompt: matchedQuestion.prompt,
      originalStatus: linkedItem.status,
      originalQuote: linkedItem.source_quote,
      choice: parsedChoice.choice,
      replyQuote: quoteCheck.verbatim,
      replySpan: { start: quoteCheck.start, end: quoteCheck.end },
      resolutionNote: parsedChoice.note,
    });
  }

  return { overrides, resolvedQuestionIds, diffs, unmatchedLines };
}
