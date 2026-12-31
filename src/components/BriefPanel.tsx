import { useState } from "react";
import { Check, Copy, Download, Lock } from "lucide-react";
import {
  SLOT_LABELS,
  TBC_LABEL,
  type EitherOrQuestion,
  type ReviewItem,
} from "../../shared/schema.ts";
import {
  downloadText,
  formatBriefMarkdown,
  formatBriefPlainText,
  formatChecklistCsv,
} from "../lib/exports.ts";

interface BriefPanelProps {
  title: string;
  notes: string;
  onTitleChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  items: readonly ReviewItem[];
  questions: readonly EitherOrQuestion[];
}

export function BriefPanel({
  title,
  notes,
  onTitleChange,
  onNotesChange,
  items,
  questions,
}: BriefPanelProps) {
  const [copiedKey, setCopiedKey] = useState<"md" | "txt" | null>(null);

  const confirmedItems = items.filter((item) => item.status === "Confirmed");
  const openItems = items.filter((item) => item.status !== "Confirmed");

  const copyText = async (content: string, key: "md" | "txt"): Promise<void> => {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const area = document.createElement("textarea");
      area.value = content;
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

  const handleCopyMarkdown = (): void => {
    void copyText(formatBriefMarkdown(title, notes, items, questions), "md");
  };

  const handleCopyPlainText = (): void => {
    void copyText(formatBriefPlainText(title, notes, items, questions), "txt");
  };

  const handleDownloadCsv = (): void => {
    downloadText("briefready-checklist.csv", formatChecklistCsv(items), "text/csv;charset=utf-8");
  };

  const handleDownloadMarkdown = (): void => {
    downloadText(
      "briefready-brief.md",
      formatBriefMarkdown(title, notes, items, questions),
      "text/markdown;charset=utf-8",
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E4E2DC] pb-3">
        <button
          type="button"
          onClick={handleCopyMarkdown}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-3 py-1.5 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#27272A]"
        >
          {copiedKey === "md" ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Markdown</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleCopyPlainText}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF]"
        >
          {copiedKey === "txt" ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Plain Text</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={items.length === 0}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Download CSV</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadMarkdown}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Download .md</span>
        </button>
      </div>

      <div className="space-y-3 rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] p-4">
        <div>
          <label
            htmlFor="brief-title-input"
            className="block text-xs font-medium text-[#52525B]"
          >
            Brief title
          </label>
          <input
            id="brief-title-input"
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Project Brief Draft"
            className="mt-1 w-full rounded-md border border-[#E4E2DC] bg-white px-3 py-1.5 text-sm font-medium text-[#18181B] placeholder:text-[#71717A] focus:border-[#18181B] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="brief-notes-input"
            className="block text-xs font-medium text-[#52525B]"
          >
            Working notes (not auto-sent)
          </label>
          <textarea
            id="brief-notes-input"
            rows={2}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Add meeting context, assumptions to verify on a call, or handoff reminders…"
            className="mt-1 w-full resize-y rounded-md border border-[#E4E2DC] bg-white px-3 py-2 text-xs leading-relaxed text-[#18181B] placeholder:text-[#71717A] focus:border-[#18181B] focus:outline-none"
          />
        </div>
      </div>

      <section aria-labelledby="confirmed-checklist-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="confirmed-checklist-heading"
            className="text-xs font-semibold text-[#18181B]"
          >
            Confirmed-Only Deliverables Checklist
          </h2>
          <span className="text-[11px] text-[#065F46]">
            {confirmedItems.length} confirmed
          </span>
        </div>

        {confirmedItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#E4E2DC] bg-[#FAF9F6] p-4 text-xs text-[#52525B]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#18181B]">
              <Lock className="h-3.5 w-3.5 text-[#52525B]" aria-hidden="true" />
              {TBC_LABEL}
            </span>
            <p className="mt-1">
              No items are currently marked Confirmed. Unclear and Missing items stay locked out of the confirmed checklist until verified.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E4E2DC] rounded-lg border border-[#E4E2DC] bg-white">
            {confirmedItems.map((item) => {
              const isLockedDone =
                item.done_test.trim().length === 0 || item.done_test.trim() === TBC_LABEL;
              return (
                <li key={item.id} className="space-y-1.5 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#52525B]">
                      {SLOT_LABELS[item.slot]}
                    </span>
                    {item.source_quote && (
                      <span className="font-excerpt rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[11px] text-[#065F46]">
                        "{item.source_quote}"
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#18181B]">{item.summary}</p>
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#52525B]">
                    {isLockedDone ? (
                      <>
                        <Lock className="h-3 w-3 shrink-0 text-[#92400E]" aria-hidden="true" />
                        <span>
                          Done test:{" "}
                          <strong className="font-medium text-[#92400E]">{TBC_LABEL}</strong>
                        </span>
                      </>
                    ) : (
                      <span>
                        Done test:{" "}
                        <span className="font-medium text-[#065F46]">{item.done_test}</span>
                      </span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="open-decisions-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="open-decisions-heading"
            className="text-xs font-semibold text-[#18181B]"
          >
            Open decisions — {TBC_LABEL}
          </h2>
          <span className="text-[11px] text-[#52525B]">{openItems.length} locked</span>
        </div>

        {openItems.length === 0 ? (
          <p className="rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] p-3 text-xs text-[#52525B]">
            Every tracked item is currently confirmed.
          </p>
        ) : (
          <ul className="divide-y divide-[#E4E2DC] rounded-lg border border-[#E4E2DC] bg-[#FAF9F6]">
            {openItems.map((item) => (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 p-3">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[11px] font-medium text-[#52525B]">
                    {SLOT_LABELS[item.slot]} · {item.status}
                  </p>
                  <p className="text-xs leading-relaxed text-[#18181B]">{item.summary}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E4E2DC] bg-white px-2 py-0.5 text-[11px] font-medium text-[#52525B]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>{TBC_LABEL}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
