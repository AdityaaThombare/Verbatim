import { useMemo, useState } from "react";
import { Check, Copy, CornerDownLeft } from "lucide-react";
import type { EitherOrQuestion, Priority, ReviewItem } from "../../shared/schema.ts";
import { formatQuestionsMessage } from "../lib/exports.ts";

interface QuestionsPanelProps {
  questions: readonly EitherOrQuestion[];
  items: readonly ReviewItem[];
  resolvedQuestionIds: readonly string[];
  onToggleResolved: (questionId: string) => void;
  onJumpToItem: (itemId: string) => void;
}

const PRIORITY_ORDER: Record<Priority, number> = {
  Blocker: 0,
  High: 1,
  Clarification: 2,
};

const PRIORITY_STYLES: Record<Priority, string> = {
  Blocker: "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]",
  High: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
  Clarification: "border-[#E4E2DC] bg-[#F4F3EF] text-[#52525B]",
};

export function QuestionsPanel({
  questions,
  items,
  resolvedQuestionIds,
  onToggleResolved,
  onJumpToItem,
}: QuestionsPanelProps) {
  const [copied, setCopied] = useState(false);

  const ordered = useMemo(
    () => [...questions].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]),
    [questions],
  );

  const itemsById = useMemo(() => {
    const map = new Map<string, ReviewItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const resolvedSet = useMemo(() => new Set(resolvedQuestionIds), [resolvedQuestionIds]);

  const handleCopy = async (): Promise<void> => {
    const message = formatQuestionsMessage(ordered);
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // Fallback copy via hidden textarea
      const area = document.createElement("textarea");
      area.value = message;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (ordered.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[#E4E2DC] bg-[#FAF9F6] p-6 text-center">
        <p className="text-sm font-medium text-[#18181B]">No either/or questions yet</p>
        <p className="mt-1 text-xs text-[#52525B]">
          Review a request to turn competing readings and missing decisions into concrete Option A / Option B choices.
        </p>
      </div>
    );
  }

  const remainingCount = ordered.filter((q) => !resolvedSet.has(q.id)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#52525B]">
          {remainingCount} open of {ordered.length} prioritised client{" "}
          {ordered.length === 1 ? "question" : "questions"}
        </p>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-3 py-1.5 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#27272A]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy client message</span>
            </>
          )}
        </button>
      </div>

      <ul className="space-y-3" aria-label="Either/Or scope questions">
        {ordered.map((q) => {
          const isResolved = resolvedSet.has(q.id);
          const linkedItem = itemsById.get(q.linked_item_id);
          const hasQuote = Boolean(linkedItem?.source_quote && linkedItem.span);

          return (
            <li
              key={q.id}
              className={`rounded-lg border border-[#E4E2DC] bg-white p-4 transition-opacity ${
                isResolved ? "opacity-65" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${PRIORITY_STYLES[q.priority]}`}
                  >
                    {q.priority}
                  </span>
                  {hasQuote && linkedItem?.source_quote && (
                    <button
                      type="button"
                      onClick={() => onJumpToItem(q.linked_item_id)}
                      className="font-excerpt inline-flex max-w-full items-center gap-1 truncate rounded border border-[#E4E2DC] bg-[#FAF9F6] px-1.5 py-0.5 text-[11px] text-[#52525B] transition-colors hover:border-[#18181B] hover:text-[#18181B]"
                      title={`Jump to "${linkedItem.source_quote}" in request`}
                    >
                      <CornerDownLeft className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">"{linkedItem.source_quote}"</span>
                    </button>
                  )}
                </div>

                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-[#52525B]">
                  <input
                    type="checkbox"
                    checked={isResolved}
                    onChange={() => onToggleResolved(q.id)}
                    className="h-3.5 w-3.5 rounded border-[#C9C6BE] accent-[#18181B]"
                  />
                  <span>Resolved</span>
                </label>
              </div>

              <p
                className={`mt-2.5 text-sm font-medium leading-snug text-[#18181B] ${
                  isResolved ? "line-through decoration-[#71717A]" : ""
                }`}
              >
                {q.prompt}
              </p>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-md border border-[#E4E2DC] bg-[#FAF9F6] p-2.5">
                  <p className="text-[11px] font-semibold text-[#52525B]">Option A</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#18181B]">{q.option_a}</p>
                </div>
                <div className="rounded-md border border-[#E4E2DC] bg-[#FAF9F6] p-2.5">
                  <p className="text-[11px] font-semibold text-[#52525B]">Option B</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#18181B]">{q.option_b}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
