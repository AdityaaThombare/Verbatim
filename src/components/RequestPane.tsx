import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Eraser,
  Loader2,
  ShieldAlert,
  Undo2,
} from "lucide-react";
import { DOMAIN_PACKS, type DomainPackId } from "../../shared/domainPacks.ts";
import type { AnalysisMeta, ReviewItem } from "../../shared/schema.ts";
import { cleanPastedThread } from "../lib/cleanThread.ts";
import { buildTextSegments, nextLinkedItemId } from "../lib/spans.ts";

const MAX_REQUEST_CHARS = 4000;

interface RequestPaneProps {
  rawText: string;
  onRawTextChange: (value: string) => void;
  domainPack: DomainPackId;
  onDomainPackChange: (value: DomainPackId) => void;
  items: readonly ReviewItem[];
  meta: AnalysisMeta | null;
  mode: "edit" | "annotated";
  isLoading: boolean;
  activeItemId: string | null;
  scrollRequestKey: number;
  onAnalyze: () => void;
  onEnterEditMode: () => void;
  onSelectItem: (itemId: string, source: "request" | "review") => void;
}

function getRunStatusInfo(meta: AnalysisMeta): {
  title: string;
  toneClass: string;
  Icon: typeof CheckCircle2;
} {
  if (meta.mode === "full") {
    return {
      title: `${meta.passes_completed}/3 passes verified`,
      toneClass: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]",
      Icon: CheckCircle2,
    };
  }
  if (meta.mode === "partial") {
    return {
      title: `${meta.passes_completed}/3 passes (partial)`,
      toneClass: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
      Icon: AlertCircle,
    };
  }
  return {
    title: "Offline deterministic mode",
    toneClass: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
    Icon: ShieldAlert,
  };
}

export function RequestPane({
  rawText,
  onRawTextChange,
  domainPack,
  onDomainPackChange,
  items,
  meta,
  mode,
  isLoading,
  activeItemId,
  scrollRequestKey,
  onAnalyze,
  onEnterEditMode,
  onSelectItem,
}: RequestPaneProps) {
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [confirmEditOpen, setConfirmEditOpen] = useState(false);
  const [cleanUndoText, setCleanUndoText] = useState<string | null>(null);
  const [cleanNotice, setCleanNotice] = useState<string | null>(null);
  const markRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const handleCleanThread = (): void => {
    const result = cleanPastedThread(rawText);
    if (result.removedCount === 0) {
      setCleanNotice("No chat timestamps or email headers found.");
      setCleanUndoText(null);
      return;
    }
    setCleanUndoText(rawText);
    onRawTextChange(result.cleaned);
    setCleanNotice(
      `Stripped ${result.removedCount} ${result.removedCount === 1 ? "line/prefix" : "lines/prefixes"}.`,
    );
  };

  const handleUndoClean = (): void => {
    if (cleanUndoText !== null) {
      onRawTextChange(cleanUndoText);
    }
    setCleanUndoText(null);
    setCleanNotice(null);
  };

  const segments = useMemo(
    () => (mode === "annotated" ? buildTextSegments(rawText, items) : []),
    [mode, rawText, items],
  );

  const itemsById = useMemo(() => {
    const map = new Map<string, ReviewItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  // Scroll & pulse the matching quote mark when triggered from the right pane
  useEffect(() => {
    if (mode !== "annotated" || !activeItemId || scrollRequestKey === 0) return;
    const node = markRefs.current.get(activeItemId);
    if (!node) return;

    if (typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setPulseId(activeItemId);
    const timer = window.setTimeout(() => setPulseId(null), 750);
    return () => window.clearTimeout(timer);
  }, [mode, activeItemId, scrollRequestKey]);

  const trimmedLength = rawText.trim().length;
  const runStatus = meta ? getRunStatusInfo(meta) : null;

  return (
    <section
      aria-label="Client request"
      className="flex min-h-0 flex-1 flex-col bg-white"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E4E2DC] px-4 py-3 sm:px-5">
        <div>
          <h1 className="text-sm font-semibold tracking-tight text-[#18181B]">
            Client request
          </h1>
          <p className="text-xs text-[#52525B]">
            {mode === "annotated"
              ? "Verbatim text — click any highlighted phrase to jump to its card"
              : "Paste the raw email, DM, or WhatsApp message"}
          </p>
        </div>

        {mode === "annotated" && !confirmEditOpen && (
          <button
            type="button"
            onClick={() => setConfirmEditOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#E4E2DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF]"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit request</span>
          </button>
        )}
      </div>

      {mode === "annotated" && confirmEditOpen && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E] sm:px-5"
        >
          <span>Editing resets current highlights and requires re-reviewing the text.</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmEditOpen(false);
                onEnterEditMode();
              }}
              className="rounded border border-[#D97706] bg-white px-2.5 py-1 font-medium text-[#92400E] transition-colors hover:bg-[#FEF3C7]"
            >
              Continue editing
            </button>
            <button
              type="button"
              onClick={() => setConfirmEditOpen(false)}
              className="rounded px-2 py-1 font-medium text-[#92400E] underline underline-offset-2 hover:text-[#78350F]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {runStatus && mode === "annotated" && (
        <div
          role="status"
          className={`flex shrink-0 flex-col gap-1 border-b px-4 py-2 text-xs sm:px-5 ${runStatus.toneClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <runStatus.Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{runStatus.title}</span>
            </span>
            {meta && (
              <span className="font-excerpt text-[11px] opacity-85">
                {meta.latency_ms} ms · {meta.model}
              </span>
            )}
          </div>
          {meta && meta.warnings.length > 0 && (
            <ul className="list-inside list-disc space-y-0.5 text-[11px] opacity-90">
              {meta.warnings.map((warning, idx) => (
                <li key={`${idx}-${warning}`}>{warning}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4 sm:px-5">
        {mode === "edit" ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <label htmlFor="raw-request-input" className="sr-only">
              Paste client project request
            </label>
            <textarea
              id="raw-request-input"
              value={rawText}
              onChange={(e) => onRawTextChange(e.target.value)}
              maxLength={MAX_REQUEST_CHARS}
              placeholder='Example: "Build a modern website quickly."'
              disabled={isLoading}
              className="min-h-[240px] flex-1 resize-none rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] p-4 text-[15px] leading-relaxed text-[#18181B] placeholder:text-[#71717A] focus:border-[#18181B] focus:bg-white focus:outline-none disabled:opacity-60"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="domain-pack-select" className="text-xs text-[#52525B]">
                  Scope checklist:
                </label>
                <select
                  id="domain-pack-select"
                  value={domainPack}
                  disabled={isLoading}
                  onChange={(e) => onDomainPackChange(e.target.value as DomainPackId)}
                  className="rounded-md border border-[#E4E2DC] bg-white px-2 py-1 text-xs font-medium text-[#18181B] focus:border-[#18181B] focus:outline-none disabled:opacity-60"
                >
                  {DOMAIN_PACKS.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {cleanNotice && (
                  <span role="status" className="text-[11px] text-[#52525B]">
                    {cleanNotice}
                  </span>
                )}
                {cleanUndoText !== null && (
                  <button
                    type="button"
                    onClick={handleUndoClean}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E2DC] bg-white px-2 py-1 text-[11px] font-medium text-[#18181B] hover:bg-[#F4F3EF]"
                  >
                    <Undo2 className="h-3 w-3" aria-hidden="true" />
                    <span>Undo</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCleanThread}
                  disabled={isLoading || trimmedLength === 0}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E2DC] bg-white px-2.5 py-1 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF] disabled:cursor-not-allowed disabled:opacity-45"
                  title="Strip WhatsApp timestamps, email headers, and signatures"
                >
                  <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clean chat/email</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="space-y-0.5">
                <p className="text-xs text-[#52525B]">
                  Text is sent to an external AI provider for review; nothing is stored on a server.
                </p>
                <p className="font-excerpt text-[11px] text-[#71717A]" aria-live="polite">
                  {rawText.length.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} characters
                </p>
              </div>

              <button
                type="button"
                onClick={onAnalyze}
                disabled={isLoading || trimmedLength === 0}
                className="inline-flex items-center gap-2 rounded-md bg-[#18181B] px-4 py-2 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Reviewing…</span>
                  </>
                ) : (
                  <>
                    <span>Review Request</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] p-4 sm:p-5">
              <div
                className="font-excerpt whitespace-pre-wrap break-words text-[14px] leading-[1.85] text-[#18181B]"
                data-testid="annotated-request-text"
              >
                {segments.map((seg) => {
                  if (seg.itemIds.length === 0 || !seg.topStatus) {
                    return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
                  }

                  const isActive = activeItemId !== null && seg.itemIds.includes(activeItemId);
                  const shouldPulse = pulseId !== null && seg.itemIds.includes(pulseId);
                  const firstId = seg.itemIds[0];
                  const firstItem = firstId ? itemsById.get(firstId) : undefined;
                  const statusTone =
                    seg.topStatus === "Unclear" ? "quote-mark--unclear" : "quote-mark--confirmed";
                  const overlapNote =
                    seg.itemIds.length > 1
                      ? ` (${seg.itemIds.length} linked items — click to cycle)`
                      : "";
                  const ariaLabel = `${seg.topStatus} excerpt: ${seg.text}${
                    firstItem ? ` — ${firstItem.summary}` : ""
                  }${overlapNote}`;

                  return (
                    <button
                      key={`${seg.start}-${seg.end}`}
                      type="button"
                      ref={(el) => {
                        for (const id of seg.itemIds) {
                          if (el) {
                            if (!markRefs.current.has(id)) {
                              markRefs.current.set(id, el);
                            }
                          } else {
                            markRefs.current.delete(id);
                          }
                        }
                      }}
                      onClick={() => {
                        const nextId = nextLinkedItemId(seg.itemIds, activeItemId);
                        if (nextId) {
                          onSelectItem(nextId, "request");
                        }
                      }}
                      aria-label={ariaLabel}
                      aria-pressed={isActive}
                      className={`quote-mark ${statusTone} ${isActive ? "quote-mark--active" : ""} ${
                        shouldPulse ? "quote-mark--pulse" : ""
                      }`}
                    >
                      {seg.text}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#52525B]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-3.5 w-3.5 rounded-[3px] border border-[#A7F3D0] border-b-2 border-b-[#059669] bg-[#ECFDF5]"
                  aria-hidden="true"
                />
                Confirmed excerpt
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-3.5 w-3.5 rounded-[3px] border border-[#FDE68A] border-b-2 border-b-[#D97706] bg-[#FFFBEB]"
                  aria-hidden="true"
                />
                Unclear / ambiguous phrase
              </span>
              <span className="text-[#71717A]">
                No text is altered — character offsets match the original message verbatim.
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
