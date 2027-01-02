import type { Span } from "../../shared/schema.ts";

/**
 * Index-preserving quote normalizer and strict verbatim matcher.
 *
 * Critical invariant:
 * `Confirmed` status requires an exact normalized verbatim match with valid
 * `[start, end]` raw offsets such that `rawText.slice(start, end) === verbatim`.
 * Fuzzy token similarity (`tokenDiceSimilarity` / `tokenJaccardSimilarity`) is
 * strictly for slot clustering and deduplication — NEVER for quote promotion.
 *
 * Ported in spirit from SkillLoop `ranker.ts` and Pramana `binder.py`.
 */

export interface NormalizedText {
  text: string;
  normToRawStart: number[];
  normToRawEnd: number[];
}

export interface QuoteMatch {
  start: number;
  end: number;
  verbatim: string;
}

const WORD_CHAR_RE = /[\p{L}\p{N}]/u;
const WS_CHAR_RE = /[\s\u00a0]/;

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "that",
  "the",
  "this",
  "to",
  "with",
]);

function foldChar(ch: string): string {
  switch (ch) {
    case "\u2018":
    case "\u2019":
      return "'";
    case "\u201c":
    case "\u201d":
      return '"';
    case "\u2013":
    case "\u2014":
      return "-";
    default:
      return ch.toLowerCase();
  }
}

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return WORD_CHAR_RE.test(ch);
}

/**
 * Normalizes whitespace and common typographic punctuation while preserving
 * exact `[start, end)` character offsets into the original `rawText`.
 */
export function normalizeWithMap(rawText: string): NormalizedText {
  const chars: string[] = [];
  const normToRawStart: number[] = [];
  const normToRawEnd: number[] = [];

  let i = 0;
  let pendingWsStart: number | null = null;
  let pendingWsEnd = 0;
  let seenNonWs = false;

  while (i < rawText.length) {
    const ch = rawText[i];
    if (ch === undefined) break;

    if (WS_CHAR_RE.test(ch)) {
      if (pendingWsStart === null) {
        pendingWsStart = i;
      }
      pendingWsEnd = i + 1;
      i += 1;
      continue;
    }

    if (seenNonWs && pendingWsStart !== null) {
      chars.push(" ");
      normToRawStart.push(pendingWsStart);
      normToRawEnd.push(pendingWsEnd);
    }
    pendingWsStart = null;
    seenNonWs = true;

    const folded = foldChar(ch);
    // Preserve exact 1-to-1 offset even if a rare locale lowercases differently.
    for (let k = 0; k < folded.length; k += 1) {
      const fch = folded[k];
      if (fch !== undefined) {
        chars.push(fch);
        normToRawStart.push(i);
        normToRawEnd.push(i + 1);
      }
    }
    i += 1;
  }

  return {
    text: chars.join(""),
    normToRawStart,
    normToRawEnd,
  };
}

/**
 * Matches `quote` strictly against `rawText` after index-preserving
 * whitespace/punctuation normalization and case folding.
 *
 * Rejects:
 * - null, undefined, empty, or 1-character quotes
 * - punctuation-only quotes with no alphanumeric content
 * - partial word chops inside longer alphanumeric words (e.g. "site" inside "website")
 */
export function matchQuote(rawText: string, quote: string | null | undefined): QuoteMatch | null {
  if (!rawText || !quote) return null;

  const normQuote = normalizeWithMap(quote).text;
  if (normQuote.length < 2) return null;
  if (!WORD_CHAR_RE.test(normQuote)) return null;

  const normRaw = normalizeWithMap(rawText);
  if (normRaw.text.length < normQuote.length) return null;

  const checkLeftBoundary = isWordChar(normQuote[0]);
  const checkRightBoundary = isWordChar(normQuote[normQuote.length - 1]);

  let searchFrom = 0;
  while (searchFrom <= normRaw.text.length - normQuote.length) {
    const idx = normRaw.text.indexOf(normQuote, searchFrom);
    if (idx === -1) break;

    const endIdx = idx + normQuote.length - 1;
    const rawStart = normRaw.normToRawStart[idx];
    const rawEnd = normRaw.normToRawEnd[endIdx];

    if (rawStart !== undefined && rawEnd !== undefined && rawEnd > rawStart) {
      const leftOk = !checkLeftBoundary || rawStart === 0 || !isWordChar(rawText[rawStart - 1]);
      const rightOk =
        !checkRightBoundary || rawEnd === rawText.length || !isWordChar(rawText[rawEnd]);

      if (leftOk && rightOk) {
        return {
          start: rawStart,
          end: rawEnd,
          verbatim: rawText.slice(rawStart, rawEnd),
        };
      }
    }

    searchFrom = idx + 1;
  }

  return null;
}

/** Returns true if two non-null character spans overlap by at least 1 character. */
export function spansOverlap(a: Span | null | undefined, b: Span | null | undefined): boolean {
  if (!a || !b) return false;
  return a.start < b.end && b.start < a.end;
}

function tokenize(text: string): string[] {
  const folded = normalizeWithMap(text).text;
  const rawTokens = folded.split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 0);
  if (rawTokens.length === 0) return [];
  const filtered = rawTokens.filter((t) => !STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered : rawTokens;
}

/**
 * Computes set-based Dice similarity (2 * |A ∩ B| / (|A| + |B|)) in [0, 1].
 * For clustering and deduplication ONLY — never for grounding `Confirmed` items.
 */
export function tokenDiceSimilarity(a: string, b: string): number {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  return (2 * intersection) / (setA.size + setB.size);
}

/**
 * Computes set-based Jaccard similarity (|A ∩ B| / |A ∪ B|) in [0, 1].
 * For clustering and deduplication ONLY — never for grounding `Confirmed` items.
 */
export function tokenJaccardSimilarity(a: string, b: string): number {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}
