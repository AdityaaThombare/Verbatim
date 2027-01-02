import { type FormEvent, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CornerDownLeft,
  Lock,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { getGapDefsForDomain, type DomainPackId } from "../../shared/domainPacks.ts";
import {
  SLOT_LABELS,
  TBC_LABEL,
  type EitherOrQuestion,
  type ReviewItem,
  type ReviewItemOverride,
  type Slot,
  type Status,
} from "../../shared/schema.ts";
import type { ReplyResolutionResult, ScopeDiffEntry } from "../../server/gate/replyResolver.ts";
import { BriefPanel } from "./BriefPanel.tsx";
import { QuestionsPanel } from "./QuestionsPanel.tsx";
import { StatusBadge } from "./StatusBadge.tsx";

export type ReviewTab = "review" | "questions" | "brief";
type FilterStatus = "All" | Status;

const STATUS_GROUP_ORDER: readonly Status[] = ["Confirmed", "Unclear", "Missing"];
const SLOT_OPTIONS: readonly Slot[] = [
  "deliverable",
  "feature",
  "constraint",
  "date",
  "responsibility",
  "definition_of_done",
];

interface ReviewPaneProps {
  activeTab: ReviewTab;
  onTabChange: (tab: ReviewTab) => void;
  domainPack: DomainPackId;
  items: readonly ReviewItem[];
  questions: readonly EitherOrQuestion[];
  resolvedQuestionIds: readonly string[];
  clientReplyText: string;
  lastScopeDiffs: readonly ScopeDiffEntry[];
  briefTitle: string;
  briefNotes: string;
  activeItemId: string | null;
  scrollRequestKey: number;
  hasAnalysis: boolean;
  onSelectItem: (itemId: string, source: "request" | "review") => void;
  onUpdateItem: (itemId: string, override: ReviewItemOverride) => void;
  onAddItem: (item: { slot: Slot; summary: string; status: Status; done_test: string }) => void;
  onToggleQuestionResolved: (questionId: string) => void;
  onClientReplyTextChange: (value: string) => void;
  onApplyReplyResolution: (result: ReplyResolutionResult) => void;
  onBriefTitleChange: (value: string) => void;
  onBriefNotesChange: (value: string) => void;
}

export function ReviewPane({
  activeTab,
  onTabChange,
  domainPack,
  items,
  questions,
  resolvedQuestionIds,
  clientReplyText,
  lastScopeDiffs,
  briefTitle,
  briefNotes,
  activeItemId,
  scrollRequestKey,
  hasAnalysis,
  onSelectItem,
  onUpdateItem,
  onAddItem,
  onToggleQuestionResolved,
  onClientReplyTextChange,
  onApplyReplyResolution,
  onBriefTitleChange,
  onBriefNotesChange,
}: ReviewPaneProps) {
  const [filter, setFilter] = useState<FilterStatus>("All");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSummary, setEditSummary] = useState("");
  const [editDoneTest, setEditDoneTest] = useState("");
  const [editStatus, setEditStatus] = useState<Status>("Confirmed");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSlot, setNewSlot] = useState<Slot>("deliverable");
  const [newStatus, setNewStatus] = useState<Status>("Confirmed");
  const [newSummary, setNewSummary] = useState("");
  const [newDoneTest, setNewDoneTest] = useState("");
  const [pulseId, setPulseId] = useState<string | null>(null);

  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const tabRefs = useRef<Record<ReviewTab, HTMLButtonElement | null>>({
    review: null,
    questions: null,
    brief: null,
  });

  // Scroll & pulse card when triggered by clicking a highlighted phrase on the left
  useEffect(() => {
    if (activeTab !== "review" || !activeItemId || scrollRequestKey === 0) return;
    const target = items.find((i) => i.id === activeItemId);
    if (target && filter !== "All" && filter !== target.status) {
      setFilter("All");
    }
    const timer = window.setTimeout(() => {
      const card = cardRefs.current.get(activeItemId);
      if (card && typeof card.scrollIntoView === "function") {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      setPulseId(activeItemId);
      window.setTimeout(() => setPulseId(null), 750);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [activeTab, activeItemId, scrollRequestKey, items, filter]);

  const counts = useMemo(() => {
    const result: Record<FilterStatus, number> = {
      All: items.length,
      Confirmed: 0,
      Unclear: 0,
      Missing: 0,
    };
    for (const item of items) {
      result[item.status] += 1;
    }
    return result;
  }, [items]);

  const groupedItems = useMemo(() => {
    const visible = filter === "All" ? items : items.filter((item) => item.status === filter);
    return STATUS_GROUP_ORDER.map((status) => ({
      status,
      items: visible.filter((item) => item.status === status),
    })).filter((group) => group.items.length > 0);
  }, [items, filter]);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const order: ReviewTab[] = ["review", "questions", "brief"];
    const idx = order.indexOf(activeTab);
    if (idx === -1) return;

    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % order.length;
    if (e.key === "ArrowLeft") nextIdx = (idx - 1 + order.length) % order.length;
    if (e.key === "Home") nextIdx = 0;
    if (e.key === "End") nextIdx = order.length - 1;

    if (nextIdx !== -1) {
      e.preventDefault();
      const nextTab = order[nextIdx];
      if (nextTab) {
        onTabChange(nextTab);
        tabRefs.current[nextTab]?.focus();
      }
    }
  };

  const startEditing = (item: ReviewItem): void => {
    setEditingId(item.id);
    setEditSummary(item.summary);
    setEditDoneTest(item.done_test);
    setEditStatus(item.status);
  };

  const saveEditing = (itemId: string): void => {
    const trimmedSummary = editSummary.trim();
    if (!trimmedSummary) return;
    const trimmedDone = editDoneTest.trim() || TBC_LABEL;
    onUpdateItem(itemId, {
      summary: trimmedSummary,
      done_test: trimmedDone,
      status: editStatus,
    });
    setEditingId(null);
  };

  const handleAddSubmit = (e: FormEvent): void => {
    e.preventDefault();
    const trimmed = newSummary.trim();
    if (!trimmed) return;
    onAddItem({
      slot: newSlot,
      summary: trimmed,
      status: newStatus,
      done_test: newDoneTest.trim() || TBC_LABEL,
    });
    setNewSummary("");
    setNewDoneTest("");
    setNewStatus("Confirmed");
    setShowAddForm(false);
  };

  const handlePromote = (item: ReviewItem): void => {
    const nextStatus: Status = item.status === "Missing" ? "Unclear" : "Confirmed";
    onUpdateItem(item.id, { status: nextStatus });
  };

  const handleDemote = (item: ReviewItem): void => {
    const nextStatus: Status = item.status === "Confirmed" ? "Unclear" : "Missing";
    onUpdateItem(item.id, { status: nextStatus });
  };

  return (
    <section
      aria-label="Structured review"
      className="flex min-h-0 flex-1 flex-col bg-[#FAF9F6]"
    >
      <div
        role="tablist"
        aria-label="Review sections"
        onKeyDown={handleTabKeyDown}
        className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[#E4E2DC] bg-white px-4 pt-2 sm:px-5"
      >
        {(
          [
            { id: "review", label: "Review", count: items.length },
            { id: "questions", label: "Either/Or Qs", count: questions.length },
            { id: "brief", label: "Brief & Checklist", count: null },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              role="tab"
              type="button"
              id={`tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onTabChange(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
                isSelected
                  ? "border-[#18181B] text-[#18181B]"
                  : "border-transparent text-[#52525B] hover:text-[#18181B]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                    isSelected
                      ? "bg-[#18181B] text-[#FAF9F6]"
                      : "bg-[#F4F3EF] text-[#52525B]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {items.length > 0 && (() => {
        const gapDefs = getGapDefsForDomain(domainPack);
        const unclearCount = items.filter((i) => i.status === "Unclear").length;
        const confirmedItems = items.filter((i) => i.status === "Confirmed");
        const checks = [
          ...gapDefs.map((gap) => {
            const hasConfirmed = confirmedItems.some(
              (item) => item.slot === gap.slot || gap.satisfiedBy.test(item.summary),
            );
            const hasUnclear = items.some(
              (item) =>
                item.status === "Unclear" &&
                (item.slot === gap.slot || gap.satisfiedBy.test(item.summary)),
            );
            const state: "ok" | "unclear" | "missing" = hasConfirmed
              ? "ok"
              : hasUnclear
                ? "unclear"
                : "missing";
            return { id: gap.id, label: gap.label, state };
          }),
          {
            id: "check_vague",
            label: "No vague terms",
            state: (unclearCount === 0 ? "ok" : "unclear") as "ok" | "unclear" | "missing",
          },
        ];
        const settledCount = checks.filter((c) => c.state === "ok").length;
        const openCount = checks.length - settledCount;
        const pct = Math.round((settledCount / checks.length) * 100);

        return (
          <div
            aria-label="Scope readiness checks"
            className="shrink-0 border-b border-[#E4E2DC] bg-white px-4 py-2.5 sm:px-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-[#18181B]">
                {settledCount} of {checks.length} scoping checks settled
              </span>
              <span className="text-[#52525B]">
                {openCount === 0 ? "Ready to quote" : `${openCount} open before quoting`}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E2DC]">
              <div
                className="h-full rounded-full bg-[#059669] transition-all duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {checks.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onTabChange("review");
                    setFilter(c.state === "ok" ? "Confirmed" : c.state === "unclear" ? "Unclear" : "Missing");
                  }}
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                    c.state === "ok"
                      ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                      : c.state === "unclear"
                        ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                        : "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]"
                  }`}
                >
                  <span aria-hidden="true">
                    {c.state === "ok" ? "✓" : c.state === "unclear" ? "!" : "○"}
                  </span>
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
        {activeTab === "review" && (
          <div
            role="tabpanel"
            id="panel-review"
            aria-labelledby="tab-review"
            className="space-y-4"
          >
            {!hasAnalysis && items.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#E4E2DC] bg-white p-6">
                <h2 className="text-sm font-semibold text-[#18181B]">
                  Ready to review a client request
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                  Paste a message on the left—or pick one of the three sample requests above—and click{" "}
                  <strong className="font-medium text-[#18181B]">Review Request</strong>. Every
                  confirmed requirement must cite verbatim words from the original message; unstated
                  decisions stay visibly locked as{" "}
                  <strong className="font-medium text-[#18181B]">{TBC_LABEL}</strong>.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="Filter items by status"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {(["All", "Confirmed", "Unclear", "Missing"] as const).map((status) => {
                      const active = filter === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setFilter(status)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? "border-[#18181B] bg-[#18181B] text-[#FAF9F6]"
                              : "border-[#E4E2DC] bg-white text-[#52525B] hover:border-[#C9C6BE] hover:text-[#18181B]"
                          }`}
                        >
                          {status} ({counts[status]})
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAddForm((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E2DC] bg-white px-2.5 py-1 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF]"
                  >
                    {showAddForm ? (
                      <>
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Close</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add requirement</span>
                      </>
                    )}
                  </button>
                </div>

                {showAddForm && (
                  <form
                    onSubmit={handleAddSubmit}
                    className="space-y-3 rounded-lg border border-[#18181B] bg-white p-4"
                  >
                    <p className="text-xs font-semibold text-[#18181B]">
                      Add manual requirement
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="block text-xs text-[#52525B]">
                        Slot
                        <select
                          value={newSlot}
                          onChange={(e) => setNewSlot(e.target.value as Slot)}
                          className="mt-1 w-full rounded-md border border-[#E4E2DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#18181B] focus:border-[#18181B] focus:bg-white focus:outline-none"
                        >
                          {SLOT_OPTIONS.map((slot) => (
                            <option key={slot} value={slot}>
                              {SLOT_LABELS[slot]}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs text-[#52525B]">
                        Status
                        <select
                          value={newStatus}
                          onChange={(e) => setNewStatus(e.target.value as Status)}
                          className="mt-1 w-full rounded-md border border-[#E4E2DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#18181B] focus:border-[#18181B] focus:bg-white focus:outline-none"
                        >
                          <option value="Confirmed">Confirmed</option>
                          <option value="Unclear">Unclear</option>
                          <option value="Missing">Missing</option>
                        </select>
                      </label>
                    </div>

                    <label className="block text-xs text-[#52525B]">
                      Requirement summary
                      <input
                        type="text"
                        required
                        value={newSummary}
                        onChange={(e) => setNewSummary(e.target.value)}
                        placeholder="e.g., Responsive navigation bar across mobile & desktop"
                        className="mt-1 w-full rounded-md border border-[#E4E2DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#18181B] placeholder:text-[#71717A] focus:border-[#18181B] focus:bg-white focus:outline-none"
                      />
                    </label>

                    <label className="block text-xs text-[#52525B]">
                      Done test (leave blank to lock as {TBC_LABEL})
                      <input
                        type="text"
                        value={newDoneTest}
                        onChange={(e) => setNewDoneTest(e.target.value)}
                        placeholder="Verifiable acceptance check"
                        className="mt-1 w-full rounded-md border border-[#E4E2DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#18181B] placeholder:text-[#71717A] focus:border-[#18181B] focus:bg-white focus:outline-none"
                      />
                    </label>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddForm(false)}
                        className="rounded-md px-3 py-1.5 text-xs font-medium text-[#52525B] hover:bg-[#F4F3EF]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={newSummary.trim().length === 0}
                        className="rounded-md bg-[#18181B] px-3 py-1.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#27272A] disabled:opacity-45"
                      >
                        Save item
                      </button>
                    </div>
                  </form>
                )}

                {groupedItems.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#E4E2DC] bg-white p-4 text-xs text-[#52525B]">
                    No items match the current filter.
                  </p>
                ) : (
                  <div className="space-y-5">
                    {groupedItems.map((group) => (
                      <div key={group.status} className="space-y-2.5">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={group.status} compact />
                          <span className="text-xs text-[#71717A]">
                            {group.items.length} {group.items.length === 1 ? "item" : "items"}
                          </span>
                        </div>

                        <ul className="space-y-2.5">
                          {group.items.map((item) => {
                            const isActive = activeItemId === item.id;
                            const isPulsing = pulseId === item.id;
                            const isEditing = editingId === item.id;
                            const canJump = Boolean(item.source_quote && item.span);
                            const isDoneLocked =
                              item.done_test.trim().length === 0 ||
                              item.done_test.trim() === TBC_LABEL;

                            return (
                              <li
                                key={item.id}
                                ref={(el) => {
                                  if (el) {
                                    cardRefs.current.set(item.id, el);
                                  } else {
                                    cardRefs.current.delete(item.id);
                                  }
                                }}
                                className={`rounded-lg border border-[#E4E2DC] bg-white p-3.5 transition-shadow ${
                                  isActive ? "card--active" : ""
                                } ${isPulsing ? "card--pulse" : ""}`}
                              >
                                {isEditing ? (
                                  <div className="space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-medium text-[#52525B]">
                                        Editing {SLOT_LABELS[item.slot]}
                                      </span>
                                      <select
                                        aria-label="Item status"
                                        value={editStatus}
                                        onChange={(e) => setEditStatus(e.target.value as Status)}
                                        className="rounded border border-[#E4E2DC] bg-[#FAF9F6] px-2 py-1 text-xs text-[#18181B]"
                                      >
                                        <option value="Confirmed">Confirmed</option>
                                        <option value="Unclear">Unclear</option>
                                        <option value="Missing">Missing</option>
                                      </select>
                                    </div>

                                    <textarea
                                      aria-label="Edit requirement summary"
                                      rows={2}
                                      value={editSummary}
                                      onChange={(e) => setEditSummary(e.target.value)}
                                      className="w-full rounded-md border border-[#E4E2DC] bg-[#FAF9F6] p-2 text-xs text-[#18181B] focus:border-[#18181B] focus:bg-white focus:outline-none"
                                    />

                                    <input
                                      aria-label="Edit done test"
                                      type="text"
                                      value={editDoneTest}
                                      onChange={(e) => setEditDoneTest(e.target.value)}
                                      placeholder={TBC_LABEL}
                                      className="w-full rounded-md border border-[#E4E2DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#18181B] focus:border-[#18181B] focus:bg-white focus:outline-none"
                                    />

                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setEditingId(null)}
                                        className="rounded px-2.5 py-1 text-xs font-medium text-[#52525B] hover:bg-[#F4F3EF]"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => saveEditing(item.id)}
                                        className="inline-flex items-center gap-1 rounded bg-[#18181B] px-2.5 py-1 text-xs font-medium text-[#FAF9F6] hover:bg-[#27272A]"
                                      >
                                        <Check className="h-3 w-3" aria-hidden="true" />
                                        Save
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <StatusBadge status={item.status} compact />
                                        <span className="text-xs font-medium text-[#52525B]">
                                          {SLOT_LABELS[item.slot]}
                                        </span>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1">
                                        {item.status !== "Confirmed" && (
                                          <button
                                            type="button"
                                            onClick={() => handlePromote(item)}
                                            className="rounded border border-[#E4E2DC] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-medium text-[#18181B] transition-colors hover:border-[#059669] hover:bg-[#ECFDF5] hover:text-[#065F46]"
                                          >
                                            {item.status === "Missing" ? "Promote to Unclear" : "Promote to Confirmed"}
                                          </button>
                                        )}
                                        {item.status !== "Missing" && (
                                          <button
                                            type="button"
                                            onClick={() => handleDemote(item)}
                                            className="rounded border border-[#E4E2DC] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-medium text-[#52525B] transition-colors hover:border-[#D97706] hover:bg-[#FFFBEB] hover:text-[#92400E]"
                                          >
                                            {item.status === "Confirmed" ? "Demote to Unclear" : "Demote to Missing"}
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => startEditing(item)}
                                          aria-label={`Edit ${item.summary}`}
                                          className="inline-flex items-center gap-1 rounded border border-transparent px-1.5 py-0.5 text-[11px] font-medium text-[#52525B] transition-colors hover:border-[#E4E2DC] hover:bg-[#F4F3EF] hover:text-[#18181B]"
                                        >
                                          <Pencil className="h-3 w-3" aria-hidden="true" />
                                          <span>Edit</span>
                                        </button>
                                      </div>
                                    </div>

                                    <p className="text-sm leading-snug text-[#18181B]">
                                      {item.summary}
                                    </p>

                                    {canJump && item.source_quote && (
                                      <button
                                        type="button"
                                        onClick={() => onSelectItem(item.id, "review")}
                                        className="font-excerpt inline-flex max-w-full items-center gap-1.5 rounded border border-[#E4E2DC] bg-[#FAF9F6] px-2 py-1 text-left text-xs text-[#18181B] transition-colors hover:border-[#18181B] hover:bg-[#F4F3EF]"
                                      >
                                        <CornerDownLeft
                                          className="h-3 w-3 shrink-0 text-[#52525B]"
                                          aria-hidden="true"
                                        />
                                        <span className="truncate">"{item.source_quote}"</span>
                                      </button>
                                    )}

                                    {item.downgrade_reason && (
                                      <p className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1.5 text-[11px] leading-relaxed text-[#92400E]">
                                        {item.downgrade_reason === "vague_term"
                                          ? "Flagged by deterministic vague-term check"
                                          : item.downgrade_reason === "unverified_quote"
                                            ? "Auto-downgraded: quote not found verbatim in request"
                                            : item.downgrade_reason === "lens_divergence"
                                              ? "Two-Readings Check: passes interpreted this differently"
                                              : item.downgrade_reason === "scope_conflict"
                                                ? "Scope conflict detected between two phrases in the request"
                                                : `Verification gate: ${item.downgrade_reason}`}
                                      </p>
                                    )}

                                    {item.reply_quote && (
                                      <p className="font-excerpt rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1.5 text-[11px] leading-relaxed text-[#065F46]">
                                        Client reply: &ldquo;{item.reply_quote}&rdquo;
                                      </p>
                                    )}

                                    {item.readings.length > 0 && (
                                      <div className="space-y-1.5 pt-0.5">
                                        <p className="text-[11px] font-medium text-[#52525B]">
                                          Two-Readings Check
                                        </p>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                          {item.readings.map((reading, idx) => (
                                            <div
                                              key={`${item.id}-reading-${idx}`}
                                              className="rounded-md border border-[#E4E2DC] bg-[#FAF9F6] p-2 text-xs leading-relaxed text-[#18181B]"
                                            >
                                              {reading}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                                      <span
                                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${
                                          isDoneLocked
                                            ? "border-[#E4E2DC] bg-[#F4F3EF] text-[#52525B]"
                                            : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                                        }`}
                                      >
                                        {isDoneLocked && (
                                          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                        )}
                                        <span>
                                          Done test:{" "}
                                          <strong className="font-medium">
                                            {isDoneLocked ? TBC_LABEL : item.done_test}
                                          </strong>
                                        </span>
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === "questions" && (
          <div role="tabpanel" id="panel-questions" aria-labelledby="tab-questions">
            <QuestionsPanel
              briefTitle={briefTitle}
              questions={questions}
              items={items}
              resolvedQuestionIds={resolvedQuestionIds}
              clientReplyText={clientReplyText}
              lastScopeDiffs={lastScopeDiffs}
              onClientReplyTextChange={onClientReplyTextChange}
              onApplyReplyResolution={onApplyReplyResolution}
              onToggleResolved={onToggleQuestionResolved}
              onJumpToItem={(itemId) => {
                onTabChange("review");
                onSelectItem(itemId, "review");
              }}
            />
          </div>
        )}

        {activeTab === "brief" && (
          <div role="tabpanel" id="panel-brief" aria-labelledby="tab-brief">
            <BriefPanel
              title={briefTitle}
              notes={briefNotes}
              onTitleChange={onBriefTitleChange}
              onNotesChange={onBriefNotesChange}
              items={items}
              questions={questions}
            />
          </div>
        )}
      </div>
    </section>
  );
}
