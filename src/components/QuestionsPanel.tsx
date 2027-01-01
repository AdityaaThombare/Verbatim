import { useMemo, useState } from "react";
import { ArrowRight, Check, CheckCircle2, Copy, CornerDownLeft, Link2, ShieldCheck } from "lucide-react";
import type { EitherOrQuestion, Priority, ReviewItem } from "../../shared/schema.ts";
import {
  resolveClientReply,
  type ReplyResolutionResult,
  type ScopeDiffEntry,
} from "../../server/gate/replyResolver.ts";
import { formatQuestionsMessage } from "../lib/exports.ts";
import { buildShareUrl } from "../lib/shareLink.ts";

interface QuestionsPanelProps {
  briefTitle: string;
  questions: readonly EitherOrQuestion[];
  items: readonly ReviewItem[];
  resolvedQuestionIds: readonly string[];
  clientReplyText: string;
  lastScopeDiffs: readonly ScopeDiffEntry[];
  onClientReplyTextChange: (value: string) => void;
  onApplyReplyResolution: (result: ReplyResolutionResult) => void;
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
  briefTitle,
  questions,
  items,
  resolvedQuestionIds,
  clientReplyText,
  lastScopeDiffs,
  onClientReplyTextChange,
  onApplyReplyResolution,
  onToggleResolved,
  onJumpToItem,
}: QuestionsPanelProps) {
  const [copiedKey, setCopiedKey] = useState<"msg" | "link" | null>(null);
  const [replyNotice, setReplyNotice] = useState<string | null>(null);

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

  const copyString = async (value: string, key: "msg" | "link"): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyMessage = (): void => {
    void copyString(formatQuestionsMessage(ordered), "msg");
  };

  const handleCopyLink = (): void => {
    const shareUrl = buildShareUrl(window.location.href, briefTitle, ordered);
    void copyString(shareUrl, "link");
  };

  const handleResolveReply = (): void => {
    const trimmed = clientReplyText.trim();
    if (!trimmed) return;
    const result = resolveClientReply(trimmed, items, ordered);
    onApplyReplyResolution(result);
    if (result.diffs.length === 0) {
      setReplyNotice(
        "No unambiguous Option A/B or custom answers matched. Try lines like 'Q1: Option A' or copy from the shareable choice link.",
      );
    } else {
      setReplyNotice(
        `Resolved ${result.diffs.length} ${result.diffs.length === 1 ? "decision" : "decisions"} and graduated to Confirmed with verbatim reply quotes.`,
      );
    }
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF]"
          >
            {copiedKey === "link" ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Link copied</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy client link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-3 py-1.5 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#27272A]"
          >
            {copiedKey === "msg" ? (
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
      </div>

      <p className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Shareable link encodes only these questions — never your raw client text.</span>
      </p>

      <ul className="space-y-3" aria-label="Either/Or scope questions">
        {ordered.map((q, index) => {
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
                  <span className="text-[11px] font-semibold text-[#52525B]">Q{index + 1}</span>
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

      {/* Two-Turn Client Reply Resolver */}
      <section
        aria-labelledby="reply-resolver-heading"
        className="space-y-3 rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] p-4"
      >
        <div>
          <h2 id="reply-resolver-heading" className="text-xs font-semibold text-[#18181B]">
            Two-Turn Client Reply Resolver
          </h2>
          <p className="mt-0.5 text-[11px] leading-relaxed text-[#52525B]">
            Paste the client&apos;s reply (from WhatsApp, email, or the shareable choice link). Answered items graduate to Confirmed with exact verbatim reply quotes; unanswered items stay locked as To be confirmed.
          </p>
        </div>

        <label htmlFor="client-reply-textarea" className="sr-only">
          Paste client reply
        </label>
        <textarea
          id="client-reply-textarea"
          rows={3}
          value={clientReplyText}
          onChange={(e) => onClientReplyTextChange(e.target.value)}
          placeholder={"Example:\nQ1: Option A — Clean 1-page responsive site\nQ2: Option B — Rush 48-hour delivery"}
          className="w-full resize-y rounded-md border border-[#E4E2DC] bg-white px-3 py-2 text-xs leading-relaxed text-[#18181B] placeholder:text-[#71717A] focus:border-[#18181B] focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={clientReplyText.trim().length === 0}
            onClick={handleResolveReply}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-3 py-1.5 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Resolve &amp; Apply</span>
          </button>

          {replyNotice && (
            <p role="status" className="text-[11px] text-[#52525B]">
              {replyNotice}
            </p>
          )}
        </div>

        {lastScopeDiffs.length > 0 && (
          <div className="space-y-2 border-t border-[#E4E2DC] pt-3">
            <p className="text-[11px] font-semibold text-[#065F46]">
              Verbatim Scope Diff ({lastScopeDiffs.length} updated)
            </p>
            <ul className="space-y-2">
              {lastScopeDiffs.map((diff) => (
                <li
                  key={diff.questionId}
                  className="rounded-md border border-[#A7F3D0] bg-white p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded bg-[#FFFBEB] px-1.5 py-0.5 font-medium text-[#92400E]">
                      {diff.originalStatus}
                      {diff.originalQuote ? `: "${diff.originalQuote}"` : ""}
                    </span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-[#52525B]" aria-hidden="true" />
                    <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-medium text-[#065F46]">
                      Confirmed
                    </span>
                  </div>
                  <p className="font-excerpt mt-1.5 text-[11px] text-[#065F46]">
                    Reply: &ldquo;{diff.replyQuote}&rdquo;
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
