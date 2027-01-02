import { useState } from "react";
import { Check, Copy, Download, Lock, Printer } from "lucide-react";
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
  const resolvedDiffItems = confirmedItems.filter((item) => Boolean(item.reply_quote));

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
    downloadText("verbatim-checklist.csv", formatChecklistCsv(items), "text/csv;charset=utf-8");
  };

  const handleDownloadMarkdown = (): void => {
    downloadText(
      "verbatim-brief.md",
      formatBriefMarkdown(title, notes, items, questions),
      "text/markdown;charset=utf-8",
    );
  };

  const handlePrintSheet = (): void => {
    window.print();
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="print:hidden space-y-5">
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

        <button
          type="button"
          onClick={handlePrintSheet}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF]"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Print Sign-Off</span>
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
                    <div className="flex flex-wrap gap-1.5">
                      {item.source_quote && (
                        <span className="font-excerpt rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[11px] text-[#065F46]">
                          "{item.source_quote}"
                        </span>
                      )}
                      {item.reply_quote && (
                        <span className="font-excerpt rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[11px] text-[#065F46]">
                          Reply: "{item.reply_quote}"
                        </span>
                      )}
                    </div>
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

      {/* Dedicated printable Scope-Boundary Sign-Off Sheet (@media print) */}
      <article
        aria-label="Printable scope boundary sign-off sheet"
        className="print-sheet hidden print:block"
      >
        <header className="border-b-2 border-[#18181B] pb-3 mb-5">
          <p className="text-[11px] font-semibold tracking-wide text-[#52525B]">
            Verbatim — Scope Boundary Sign-Off Sheet
          </p>
          <h1 className="mt-1 text-xl font-semibold text-[#18181B]">
            {title.trim() || "Project Brief Draft"}
          </h1>
          <p className="mt-1 text-xs text-[#52525B]">Generated: {todayIso}</p>
        </header>

        <section className="mb-5">
          <h2 className="text-sm font-semibold text-[#18181B] border-b border-[#D4D2CC] pb-1 mb-2">
            1. Confirmed Deliverables &amp; Acceptance Criteria ({confirmedItems.length})
          </h2>
          {confirmedItems.length === 0 ? (
            <p className="text-xs text-[#52525B] italic">
              None confirmed yet — no deliverables are approved for work until verified in writing.
            </p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#18181B] text-left">
                  <th className="py-1.5 pr-3 font-semibold">Category</th>
                  <th className="py-1.5 pr-3 font-semibold">Confirmed Requirement</th>
                  <th className="py-1.5 pr-3 font-semibold">Verbatim Quote</th>
                  <th className="py-1.5 font-semibold">Done Test</th>
                </tr>
              </thead>
              <tbody>
                {confirmedItems.map((item) => {
                  const doneText =
                    item.done_test.trim().length > 0 ? item.done_test.trim() : TBC_LABEL;
                  return (
                    <tr key={item.id} className="border-b border-[#E4E2DC] align-top">
                      <td className="py-1.5 pr-3 font-medium">{SLOT_LABELS[item.slot]}</td>
                      <td className="py-1.5 pr-3">{item.summary}</td>
                      <td className="py-1.5 pr-3 font-excerpt text-[11px]">
                        {item.source_quote ? `"${item.source_quote}"` : "—"}
                        {item.reply_quote ? ` / Reply: "${item.reply_quote}"` : ""}
                      </td>
                      <td className="py-1.5">{doneText}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        {resolvedDiffItems.length > 0 && (
          <section className="mb-5 break-inside-avoid">
            <h2 className="text-sm font-semibold text-[#18181B] border-b border-[#D4D2CC] pb-1 mb-2">
              Before vs After Scope Diff ({resolvedDiffItems.length} clarified)
            </h2>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#18181B] text-left">
                  <th className="py-1.5 pr-3 font-semibold">Category</th>
                  <th className="py-1.5 pr-3 font-semibold">Before (Original)</th>
                  <th className="py-1.5 pr-3 font-semibold">After (Client Reply)</th>
                  <th className="py-1.5 font-semibold">Agreed Choice</th>
                </tr>
              </thead>
              <tbody>
                {resolvedDiffItems.map((item) => (
                  <tr key={item.id} className="border-b border-[#E4E2DC] align-top">
                    <td className="py-1.5 pr-3 font-medium">{SLOT_LABELS[item.slot]}</td>
                    <td className="py-1.5 pr-3 font-excerpt text-[11px]">
                      {item.source_quote ? `"${item.source_quote}"` : "Missing / Unstated"}
                    </td>
                    <td className="py-1.5 pr-3 font-excerpt text-[11px]">
                      &ldquo;{item.reply_quote}&rdquo;
                    </td>
                    <td className="py-1.5">{item.resolution_note ?? "Confirmed via reply"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="mb-5">
          <h2 className="text-sm font-semibold text-[#18181B] border-b border-[#D4D2CC] pb-1 mb-2">
            2. Not Included Until Confirmed ({openItems.length})
          </h2>
          {openItems.length === 0 ? (
            <p className="text-xs text-[#52525B]">No open or excluded items remain.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {openItems.map((item) => (
                <li key={item.id} className="border-b border-[#EAE8E3] pb-1">
                  <span className="font-semibold">
                    [{item.status} · {SLOT_LABELS[item.slot]}]
                  </span>{" "}
                  {item.summary}{" "}
                  <span className="font-semibold">— {TBC_LABEL}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {questions.length > 0 && (
          <section className="mb-5">
            <h2 className="text-sm font-semibold text-[#18181B] border-b border-[#D4D2CC] pb-1 mb-2">
              3. Open Either/Or Decisions ({questions.length})
            </h2>
            <ol className="space-y-2 text-xs list-decimal pl-4">
              {questions.map((q) => (
                <li key={q.id} className="break-inside-avoid">
                  <p className="font-semibold">
                    [{q.priority}] {q.prompt}
                  </p>
                  <p className="mt-0.5 text-[#3F3F46]">
                    Option A: {q.option_a}
                    <br />
                    Option B: {q.option_b}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {notes.trim().length > 0 && (
          <section className="mb-5">
            <h2 className="text-sm font-semibold text-[#18181B] border-b border-[#D4D2CC] pb-1 mb-2">
              Working Notes
            </h2>
            <p className="whitespace-pre-wrap text-xs text-[#18181B]">{notes.trim()}</p>
          </section>
        )}

        <section className="mt-8 grid grid-cols-2 gap-8 border-t border-[#18181B] pt-4 text-xs break-inside-avoid">
          <div>
            <p className="font-semibold">Client Sign-Off</p>
            <div className="mt-8 border-b border-[#52525B]" />
            <p className="mt-1 text-[11px] text-[#52525B]">Name, Signature &amp; Date</p>
          </div>
          <div>
            <p className="font-semibold">Builder Sign-Off</p>
            <div className="mt-8 border-b border-[#52525B]" />
            <p className="mt-1 text-[11px] text-[#52525B]">Name, Signature &amp; Date</p>
          </div>
        </section>

        <footer className="mt-6 border-t border-[#D4D2CC] pt-2 text-[10px] text-[#52525B]">
          Draft generated by Verbatim from verbatim client text. Every unresolved decision remains excluded until confirmed in writing.
        </footer>
      </article>
    </div>
  );
}
