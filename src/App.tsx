import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { DomainPackId } from "../shared/domainPacks.ts";
import type {
  AnalysisResponse,
  DraftStorage,
  ReviewItem,
  ReviewItemOverride,
  Slot,
  Status,
} from "../shared/schema.ts";
import type { ReplyResolutionResult, ScopeDiffEntry } from "../server/gate/replyResolver.ts";
import { ClientChoiceCard } from "./components/ClientChoiceCard.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { Header } from "./components/Header.tsx";
import { LandingPage } from "./components/LandingPage.tsx";
import { RequestPane } from "./components/RequestPane.tsx";
import { ReviewPane, type ReviewTab } from "./components/ReviewPane.tsx";
import { analyzeRequest } from "./lib/api.ts";
import type { SampleRequest } from "./lib/samples.ts";
import { decodeShareHash } from "./lib/shareLink.ts";
import { clearDraft, createEmptyDraft, loadDraft, saveDraft } from "./lib/storage.ts";

const MIN_SPLIT_PCT = 30;
const MAX_SPLIT_PCT = 65;
const DEFAULT_SPLIT_PCT = 44;

function clampSplit(value: number): number {
  return Math.min(MAX_SPLIT_PCT, Math.max(MIN_SPLIT_PCT, value));
}

function mergeItems(
  analysis: AnalysisResponse | null,
  overrides: Record<string, ReviewItemOverride>,
  customItems: readonly ReviewItem[],
): ReviewItem[] {
  const base = analysis ? analysis.items : [];
  const mergedBase = base.map((item) => {
    const override = overrides[item.id];
    if (!override) return item;
    return {
      ...item,
      ...(override.summary !== undefined ? { summary: override.summary } : {}),
      ...(override.status !== undefined ? { status: override.status } : {}),
      ...(override.done_test !== undefined ? { done_test: override.done_test } : {}),
      ...(override.readings !== undefined ? { readings: override.readings } : {}),
      ...(override.reply_quote !== undefined ? { reply_quote: override.reply_quote } : {}),
      ...(override.reply_span !== undefined ? { reply_span: override.reply_span } : {}),
      ...(override.resolution_note !== undefined ? { resolution_note: override.resolution_note } : {}),
    };
  });
  return [...mergedBase, ...customItems];
}

function VerbatimWorkspace() {
  const [showLanding, setShowLanding] = useState(
    () => !(typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)),
  );
  const initialDraft = useMemo<DraftStorage>(() => loadDraft() ?? createEmptyDraft(), []);

  const [rawText, setRawText] = useState(initialDraft.rawText);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(initialDraft.analysis);
  const [briefTitle, setBriefTitle] = useState(initialDraft.userEdits.briefTitle);
  const [briefNotes, setBriefNotes] = useState(initialDraft.userEdits.briefNotes);
  const [customItems, setCustomItems] = useState<ReviewItem[]>(initialDraft.userEdits.customItems);
  const [overrides, setOverrides] = useState<Record<string, ReviewItemOverride>>(
    initialDraft.userEdits.overrides,
  );
  const [resolvedQuestionIds, setResolvedQuestionIds] = useState<string[]>(
    initialDraft.userEdits.resolvedQuestionIds,
  );
  const [clientReplyText, setClientReplyText] = useState(
    initialDraft.userEdits.clientReplyText ?? "",
  );
  const [domainPack, setDomainPack] = useState<DomainPackId>(
    initialDraft.userEdits.domainPack ?? "general",
  );
  const [lastScopeDiffs, setLastScopeDiffs] = useState<ScopeDiffEntry[]>([]);

  const [requestMode, setRequestMode] = useState<"edit" | "annotated">(
    initialDraft.analysis ? "annotated" : "edit",
  );
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ReviewTab>("review");
  const [mobilePane, setMobilePane] = useState<"request" | "review">("request");
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [scrollRequestKey, setScrollRequestKey] = useState(0);
  const [liveMessage, setLiveMessage] = useState("");
  const [splitPct, setSplitPct] = useState(DEFAULT_SPLIT_PCT);
  const [isDragging, setIsDragging] = useState(false);

  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const customCounterRef = useRef(initialDraft.userEdits.customItems.length);

  const items = useMemo(
    () => mergeItems(analysis, overrides, customItems),
    [analysis, overrides, customItems],
  );
  const questions = analysis ? analysis.either_or_questions : [];

  // Debounced localStorage draft persistence
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const draft: DraftStorage = {
        schemaVersion: 1,
        rawText,
        analysis,
        userEdits: {
          briefTitle,
          briefNotes,
          customItems,
          overrides,
          resolvedQuestionIds,
          clientReplyText,
          domainPack,
        },
        updatedAt: new Date().toISOString(),
      };
      saveDraft(draft);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    rawText,
    analysis,
    briefTitle,
    briefNotes,
    customItems,
    overrides,
    resolvedQuestionIds,
    clientReplyText,
    domainPack,
  ]);

  const announce = useCallback((message: string): void => {
    setLiveMessage(message);
  }, []);

  const handleAnalyze = useCallback(async (): Promise<void> => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setActiveItemId(null);
    announce("Reviewing client request…");

    try {
      const normalized = rawText.replace(/\r\n/g, "\n").trim();
      const result = await analyzeRequest(normalized, domainPack);
      setRawText(normalized);
      setAnalysis(result);
      setOverrides({});
      setCustomItems([]);
      setResolvedQuestionIds([]);
      setRequestMode("annotated");
      setActiveTab("review");
      setMobilePane("review");
      const modeLabel =
        result.meta.mode === "full"
          ? `${result.meta.passes_completed} of 3 passes verified`
          : result.meta.mode === "partial"
            ? `${result.meta.passes_completed} of 3 passes partial`
            : "offline deterministic mode";
      announce(
        `Review complete (${modeLabel}): ${result.items.length} items and ${result.either_or_questions.length} either/or questions.`,
      );
    } finally {
      setIsLoading(false);
    }
  }, [rawText, domainPack, announce]);

  const handleSelectSample = useCallback(
    (sample: SampleRequest): void => {
      setRawText(sample.text);
      setAnalysis(null);
      setOverrides({});
      setCustomItems([]);
      setResolvedQuestionIds([]);
      setClientReplyText("");
      setLastScopeDiffs([]);
      if (sample.id === "P10") {
        setDomainPack("branding");
      } else {
        setDomainPack("general");
      }
      setBriefTitle(`${sample.label} — Brief Draft`);
      setBriefNotes("");
      setActiveItemId(null);
      setRequestMode("edit");
      setActiveTab("review");
      setMobilePane("request");
      announce(`Loaded sample request: ${sample.label}. Click Review Request to analyze.`);
    },
    [announce],
  );

  const handleClearDraft = useCallback((): void => {
    clearDraft();
    setRawText("");
    setAnalysis(null);
    setBriefTitle("");
    setBriefNotes("");
    setCustomItems([]);
    setOverrides({});
    setResolvedQuestionIds([]);
    setClientReplyText("");
    setLastScopeDiffs([]);
    setActiveItemId(null);
    setScrollRequestKey(0);
    setRequestMode("edit");
    setActiveTab("review");
    setMobilePane("request");
    announce("Draft cleared.");
  }, [announce]);

  const handleEnterEditMode = useCallback((): void => {
    setAnalysis(null);
    setOverrides({});
    setResolvedQuestionIds([]);
    setClientReplyText("");
    setLastScopeDiffs([]);
    setActiveItemId(null);
    setRequestMode("edit");
    setMobilePane("request");
    announce("Edit mode enabled. Previous highlights cleared.");
  }, [announce]);

  const handleSelectItem = useCallback(
    (itemId: string, source: "request" | "review"): void => {
      setActiveItemId(itemId);
      setScrollRequestKey((k) => k + 1);
      if (source === "request") {
        setActiveTab("review");
        setMobilePane("review");
      } else {
        setMobilePane("request");
      }
    },
    [],
  );

  const handleUpdateItem = useCallback(
    (itemId: string, override: ReviewItemOverride): void => {
      const isCustom = customItems.some((c) => c.id === itemId);
      if (isCustom) {
        setCustomItems((prev) =>
          prev.map((item) => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              ...(override.summary !== undefined ? { summary: override.summary } : {}),
              ...(override.status !== undefined ? { status: override.status } : {}),
              ...(override.done_test !== undefined ? { done_test: override.done_test } : {}),
              ...(override.readings !== undefined ? { readings: override.readings } : {}),
            };
          }),
        );
      } else {
        setOverrides((prev) => ({
          ...prev,
          [itemId]: {
            ...prev[itemId],
            ...override,
          },
        }));
      }

      if (override.status) {
        announce(`Updated item status to ${override.status}. Brief refreshed.`);
      } else {
        announce("Updated requirement details. Brief refreshed.");
      }
    },
    [customItems, announce],
  );

  const handleAddItem = useCallback(
    (input: { slot: Slot; summary: string; status: Status; done_test: string }): void => {
      customCounterRef.current += 1;
      const id = `custom_${customCounterRef.current}_${Date.now()}`;
      const newItem: ReviewItem = {
        id,
        slot: input.slot,
        summary: input.summary,
        status: input.status,
        source_quote: null,
        span: null,
        readings: [],
        done_test: input.done_test,
        provenance: "user",
      };
      setCustomItems((prev) => [...prev, newItem]);
      setActiveItemId(id);
      announce(`Added custom ${input.status} requirement.`);
    },
    [announce],
  );

  const handleToggleQuestionResolved = useCallback((questionId: string): void => {
    setResolvedQuestionIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId],
    );
  }, []);

  const handleApplyReplyResolution = useCallback(
    (result: ReplyResolutionResult): void => {
      setLastScopeDiffs(result.diffs);
      if (result.diffs.length === 0) {
        announce("No matching answers found in client reply.");
        return;
      }
      setOverrides((prev) => {
        const next = { ...prev };
        for (const [itemId, ov] of Object.entries(result.overrides)) {
          next[itemId] = { ...next[itemId], ...ov };
        }
        return next;
      });
      setResolvedQuestionIds((prev) =>
        Array.from(new Set([...prev, ...result.resolvedQuestionIds])),
      );
      announce(
        `Resolved ${result.diffs.length} decisions from client reply. Brief & Checklist updated.`,
      );
    },
    [announce],
  );

  // Resizable split divider pointer handlers
  const handlePointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setIsDragging(true);
    if (typeof e.currentTarget.setPointerCapture === "function") {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic test environments
      }
    }
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: PointerEvent): void => {
      const container = workspaceRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(clampSplit(Math.round(pct * 10) / 10));
    };

    const handleUp = (): void => {
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [isDragging]);

  const handleDividerKeyDown = useCallback((e: ReactKeyboardEvent<HTMLDivElement>): void => {
    const step = e.shiftKey ? 5 : 2;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSplitPct((prev) => clampSplit(prev - step));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSplitPct((prev) => clampSplit(prev + step));
    } else if (e.key === "Home") {
      e.preventDefault();
      setSplitPct(MIN_SPLIT_PCT);
    } else if (e.key === "End") {
      e.preventDefault();
      setSplitPct(MAX_SPLIT_PCT);
    }
  }, []);

  const hasContent = rawText.trim().length > 0 || analysis !== null || customItems.length > 0;

  if (showLanding) {
    return <LandingPage onLaunch={() => setShowLanding(false)} />;
  }

  return (
    <div className="flex h-full min-h-screen flex-col bg-[#FAF9F6] text-[#18181B]">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      <Header
        onSelectSample={handleSelectSample}
        onClearDraft={handleClearDraft}
        hasContent={hasContent}
        isLoading={isLoading}
      />

      {/* Mobile < 900px pane switcher */}
      <div
        role="group"
        aria-label="Switch mobile workspace pane"
        className="workspace-mobile-tabs shrink-0 border-b border-[#E4E2DC] bg-white px-4"
      >
        <button
          type="button"
          aria-pressed={mobilePane === "request"}
          onClick={() => setMobilePane("request")}
          className={`flex-1 border-b-2 py-2 text-xs font-medium transition-colors ${
            mobilePane === "request"
              ? "border-[#18181B] text-[#18181B]"
              : "border-transparent text-[#52525B]"
          }`}
        >
          Request pane
        </button>
        <button
          type="button"
          aria-pressed={mobilePane === "review"}
          onClick={() => setMobilePane("review")}
          className={`flex-1 border-b-2 py-2 text-xs font-medium transition-colors ${
            mobilePane === "review"
              ? "border-[#18181B] text-[#18181B]"
              : "border-transparent text-[#52525B]"
          }`}
        >
          Review pane ({items.length})
        </button>
      </div>

      <main
        id="workspace"
        ref={workspaceRef}
        className="workspace-split min-h-0 flex-1 overflow-hidden"
      >
        <div
          className="workspace-pane flex min-h-0 min-w-0 flex-col"
          style={{ width: `${splitPct}%`, flex: `0 0 ${splitPct}%` }}
          data-mobile-hidden={mobilePane !== "request"}
        >
          <RequestPane
            rawText={rawText}
            onRawTextChange={setRawText}
            domainPack={domainPack}
            onDomainPackChange={setDomainPack}
            items={items}
            meta={analysis?.meta ?? null}
            mode={requestMode}
            isLoading={isLoading}
            activeItemId={activeItemId}
            scrollRequestKey={scrollRequestKey}
            onAnalyze={() => void handleAnalyze()}
            onEnterEditMode={handleEnterEditMode}
            onSelectItem={handleSelectItem}
          />
        </div>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize request and review panes"
          aria-valuemin={MIN_SPLIT_PCT}
          aria-valuemax={MAX_SPLIT_PCT}
          aria-valuenow={Math.round(splitPct)}
          tabIndex={0}
          data-dragging={isDragging}
          onPointerDown={handlePointerDown}
          onKeyDown={handleDividerKeyDown}
          className="workspace-handle-slot split-handle"
          title="Drag or use Left/Right arrow keys to resize panes"
        />

        <div
          className="workspace-pane flex min-h-0 min-w-0 flex-1 flex-col"
          data-mobile-hidden={mobilePane !== "review"}
        >
          <ReviewPane
            activeTab={activeTab}
            onTabChange={setActiveTab}
            domainPack={domainPack}
            items={items}
            questions={questions}
            resolvedQuestionIds={resolvedQuestionIds}
            clientReplyText={clientReplyText}
            lastScopeDiffs={lastScopeDiffs}
            briefTitle={briefTitle}
            briefNotes={briefNotes}
            activeItemId={activeItemId}
            scrollRequestKey={scrollRequestKey}
            hasAnalysis={analysis !== null}
            onSelectItem={handleSelectItem}
            onUpdateItem={handleUpdateItem}
            onAddItem={handleAddItem}
            onToggleQuestionResolved={handleToggleQuestionResolved}
            onClientReplyTextChange={setClientReplyText}
            onApplyReplyResolution={handleApplyReplyResolution}
            onBriefTitleChange={setBriefTitle}
            onBriefNotesChange={setBriefNotes}
          />
        </div>
      </main>
    </div>
  );
}

export function App() {
  const [hash, setHash] = useState(() =>
    typeof window !== "undefined" ? window.location.hash : "",
  );

  useEffect(() => {
    const onHashChange = (): void => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const isShareMode = hash.startsWith("#q=");
  const sharePayload = useMemo(() => (isShareMode ? decodeShareHash(hash) : null), [isShareMode, hash]);

  const handleExitShare = useCallback((): void => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setHash("");
  }, []);

  return (
    <ErrorBoundary>
      {isShareMode ? (
        <ClientChoiceCard payload={sharePayload} onExitToWorkspace={handleExitShare} />
      ) : (
        <VerbatimWorkspace />
      )}
    </ErrorBoundary>
  );
}

export default App;
