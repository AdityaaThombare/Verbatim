import type { ReviewItem } from "../../shared/schema.ts";

export interface TextSegment {
  start: number;
  end: number;
  text: string;
  itemIds: string[];
  topStatus: "Unclear" | "Confirmed" | null;
}

/**
 * Deterministic non-overlapping interval splitter.
 * Collects all unique boundary points from items with valid character spans
 * (0 <= start < end <= rawText.length) and returns contiguous segments covering
 * 100% of rawText. `Unclear` takes visual precedence over `Confirmed`.
 */
export function buildTextSegments(rawText: string, items: readonly ReviewItem[]): TextSegment[] {
  const textLen = rawText.length;
  if (textLen === 0) {
    return [];
  }

  const validSpans: Array<{ id: string; start: number; end: number; status: ReviewItem["status"] }> = [];
  const boundarySet = new Set<number>([0, textLen]);

  for (const item of items) {
    const span = item.span;
    if (!span) continue;
    if (item.status === "Missing") continue;
    if (!Number.isInteger(span.start) || !Number.isInteger(span.end)) continue;
    if (span.start < 0 || span.end <= span.start || span.end > textLen) continue;

    validSpans.push({
      id: item.id,
      start: span.start,
      end: span.end,
      status: item.status,
    });
    boundarySet.add(span.start);
    boundarySet.add(span.end);
  }

  if (validSpans.length === 0) {
    return [
      {
        start: 0,
        end: textLen,
        text: rawText,
        itemIds: [],
        topStatus: null,
      },
    ];
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    if (start === undefined || end === undefined || end <= start) continue;

    const itemIds: string[] = [];
    let hasUnclear = false;
    let hasConfirmed = false;

    for (const s of validSpans) {
      if (s.start <= start && s.end >= end) {
        if (!itemIds.includes(s.id)) {
          itemIds.push(s.id);
        }
        if (s.status === "Unclear") {
          hasUnclear = true;
        } else if (s.status === "Confirmed") {
          hasConfirmed = true;
        }
      }
    }

    const topStatus: TextSegment["topStatus"] = hasUnclear
      ? "Unclear"
      : hasConfirmed
        ? "Confirmed"
        : null;

    segments.push({
      start,
      end,
      text: rawText.slice(start, end),
      itemIds,
      topStatus,
    });
  }

  return segments;
}

/** Cycles through overlapping itemIds linked to a highlighted text segment. */
export function nextLinkedItemId(itemIds: readonly string[], activeItemId: string | null): string | null {
  if (itemIds.length === 0) return null;
  if (!activeItemId) return itemIds[0] ?? null;
  const idx = itemIds.indexOf(activeItemId);
  if (idx === -1) return itemIds[0] ?? null;
  return itemIds[(idx + 1) % itemIds.length] ?? itemIds[0] ?? null;
}
