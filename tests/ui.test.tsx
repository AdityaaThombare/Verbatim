import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysisResponse, ReviewItem } from "../shared/schema.ts";
import { App } from "../src/App.tsx";
import {
  escapeCsvValue,
  formatBriefMarkdown,
  formatBriefPlainText,
  formatChecklistCsv,
} from "../src/lib/exports.ts";
import { buildTextSegments } from "../src/lib/spans.ts";
import {
  DRAFT_STORAGE_KEY,
  clearDraft,
  createEmptyDraft,
  loadDraft,
  saveDraft,
} from "../src/lib/storage.ts";

const SAMPLE_TEXT = "Build a modern website quickly.";

function makeMockResponse(): AnalysisResponse {
  return {
    items: [
      {
        id: "item_website",
        slot: "deliverable",
        summary: "Website deliverable",
        status: "Confirmed",
        source_quote: "website",
        span: { start: 15, end: 22 },
        readings: [],
        done_test: "To be confirmed",
        provenance: "3pass",
      },
      {
        id: "item_modern",
        slot: "feature",
        summary: "Subjective styling term 'modern'",
        status: "Unclear",
        source_quote: "modern website",
        span: { start: 8, end: 22 },
        readings: [
          "Strict: clean 1-page static site",
          "Expanded: multi-page custom layout with CMS",
        ],
        done_test: "To be confirmed",
        provenance: "3pass",
        downgrade_reason: "Contains unquantified vague term 'modern'.",
      },
      {
        id: "item_deadline",
        slot: "date",
        summary: "Concrete launch date is not stated",
        status: "Missing",
        source_quote: null,
        span: null,
        readings: [],
        done_test: "To be confirmed",
        provenance: "deterministic",
      },
    ],
    either_or_questions: [
      {
        id: "q_modern",
        priority: "High",
        linked_item_id: "item_modern",
        prompt: "For a 'modern website', which scope fits your goal?",
        option_a: "Clean 1-page static site (fastest turnaround)",
        option_b: "Multi-page custom layout with CMS (adds build scope)",
      },
    ],
    meta: {
      mode: "full",
      passes_completed: 3,
      model: "gemini-3.5-flash-lite",
      latency_ms: 412,
      warnings: [],
    },
  };
}

describe("buildTextSegments", () => {
  it("splits overlapping spans into non-overlapping segments with Unclear precedence and 100% text fidelity", () => {
    const items: ReviewItem[] = [
      {
        id: "confirmed_website",
        slot: "deliverable",
        summary: "Website",
        status: "Confirmed",
        source_quote: "website",
        span: { start: 15, end: 22 },
        readings: [],
        done_test: "To be confirmed",
      },
      {
        id: "unclear_modern",
        slot: "feature",
        summary: "Modern website",
        status: "Unclear",
        source_quote: "modern website",
        span: { start: 8, end: 22 },
        readings: ["A", "B"],
        done_test: "To be confirmed",
      },
      {
        id: "missing_ignored",
        slot: "date",
        summary: "No deadline",
        status: "Missing",
        source_quote: null,
        span: null,
        readings: [],
        done_test: "To be confirmed",
      },
    ];

    const segments = buildTextSegments(SAMPLE_TEXT, items);

    // 100% verbatim text reconstruction
    expect(segments.map((s) => s.text).join("")).toBe(SAMPLE_TEXT);

    // Strictly contiguous & non-overlapping
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]!;
      expect(seg.end).toBeGreaterThan(seg.start);
      if (i > 0) {
        expect(seg.start).toBe(segments[i - 1]!.end);
      }
    }

    // "website" overlaps both Unclear and Confirmed -> Unclear wins
    const overlap = segments.find((s) => s.text === "website");
    expect(overlap).toBeDefined();
    expect(overlap?.topStatus).toBe("Unclear");
    expect(overlap?.itemIds).toEqual(expect.arrayContaining(["confirmed_website", "unclear_modern"]));
  });

  it("ignores out-of-bounds spans without throwing", () => {
    const items: ReviewItem[] = [
      {
        id: "bad_span",
        slot: "feature",
        summary: "Out of bounds",
        status: "Confirmed",
        source_quote: "nope",
        span: { start: 0, end: 999 },
        readings: [],
        done_test: "To be confirmed",
      },
    ];
    const segments = buildTextSegments("Hello", items);
    expect(segments).toEqual([
      {
        start: 0,
        end: 5,
        text: "Hello",
        itemIds: [],
        topStatus: null,
      },
    ]);
  });
});

describe("storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("saves and reloads a valid Zod-validated draft", () => {
    const draft = createEmptyDraft("Build a landing page");
    draft.userEdits.briefTitle = "Landing Page Brief";
    expect(saveDraft(draft)).toBe(true);

    const loaded = loadDraft();
    expect(loaded).not.toBeNull();
    expect(loaded?.rawText).toBe("Build a landing page");
    expect(loaded?.userEdits.briefTitle).toBe("Landing Page Brief");

    clearDraft();
    expect(loadDraft()).toBeNull();
  });

  it("clears corrupt JSON or schema-mismatched drafts safely without throwing", () => {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, "{not valid json");
    expect(() => loadDraft()).not.toThrow();
    expect(loadDraft()).toBeNull();
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();

    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 99, rawText: 123 }),
    );
    expect(loadDraft()).toBeNull();
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });
});

describe("exports", () => {
  const sampleItems: ReviewItem[] = [
    {
      id: "c1",
      slot: "deliverable",
      summary: "Confirmed landing page",
      status: "Confirmed",
      source_quote: "landing page",
      span: { start: 0, end: 12 },
      readings: [],
      done_test: "To be confirmed",
    },
    {
      id: "u1",
      slot: "feature",
      summary: "Unclear animation scope",
      status: "Unclear",
      source_quote: "animations",
      span: null,
      readings: ["Subtle CSS", "Full motion"],
      done_test: "To be confirmed",
    },
    {
      id: "m1",
      slot: "date",
      summary: "Missing launch date",
      status: "Missing",
      source_quote: null,
      span: null,
      readings: [],
      done_test: "To be confirmed",
    },
  ];

  it("enforces Confirmed-only deliverables and keeps unresolved slots locked as To be confirmed", () => {
    const plain = formatBriefPlainText("Test Brief", "Notes", sampleItems, []);
    const [confirmedBlock = "", openBlock = ""] = plain.split("Open Decisions — To be confirmed");

    expect(confirmedBlock).toContain("Confirmed landing page");
    expect(confirmedBlock).toContain("Done test: To be confirmed");
    expect(confirmedBlock).not.toContain("Unclear animation scope");
    expect(confirmedBlock).not.toContain("Missing launch date");

    expect(openBlock).toContain("Unclear animation scope");
    expect(openBlock).toContain("Missing launch date");
    expect(openBlock).toContain("To be confirmed");

    const md = formatBriefMarkdown("Test Brief", "", sampleItems, []);
    const [mdConfirmed = "", mdOpen = ""] = md.split("## Open Decisions (To be confirmed)");
    expect(mdConfirmed).toContain("Confirmed landing page");
    expect(mdConfirmed).not.toContain("Unclear animation scope");
    expect(mdOpen).toContain("Unclear animation scope");
  });

  it("neutralizes CSV formula injection payloads per OWASP guidance", () => {
    expect(escapeCsvValue("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(escapeCsvValue("+1+1")).toBe(`"'+1+1"`);
    expect(escapeCsvValue("-2+3")).toBe(`"'-2+3"`);
    expect(escapeCsvValue("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    expect(escapeCsvValue('Safe "quoted" text')).toBe(`"Safe ""quoted"" text"`);

    const csv = formatChecklistCsv([
      {
        id: "evil",
        slot: "deliverable",
        summary: "=HYPERLINK(\"http://evil.test\",\"Click\")",
        status: "Confirmed",
        source_quote: null,
        span: null,
        readings: [],
        done_test: "To be confirmed",
      },
    ]);
    expect(csv).toContain(`"'=HYPERLINK`);
  });
});

describe("App workspace", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not crash when localStorage contains corrupt data", () => {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, "corrupt{{{data");
    render(<App />);
    expect(screen.getByText("Verbatim")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Modern website" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Food truck" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Logo & labels" })).toBeInTheDocument();
  });

  it("reviews a sample request via mocked fetch, renders highlights, switches tabs, and updates Confirmed-only brief live", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => makeMockResponse(),
    } as Response);

    render(<App />);

    // Load sample and review
    await user.click(screen.getByRole("button", { name: "Modern website" }));
    await user.click(screen.getByRole("button", { name: /Review Request/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    // Verbatim annotated request pane + run-status banner
    expect(await screen.findByText("3/3 passes verified")).toBeInTheDocument();
    const annotated = screen.getByTestId("annotated-request-text");
    expect(annotated.textContent).toBe(SAMPLE_TEXT);
    expect(within(annotated).getAllByRole("button").length).toBeGreaterThanOrEqual(1);

    // Switch to Either/Or Qs tab
    await user.click(screen.getByRole("tab", { name: /Either\/Or Qs/i }));
    expect(
      screen.getByText(/For a 'modern website', which scope fits your goal\?/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copy client message/i })).toBeInTheDocument();

    // Switch to Brief & Checklist tab — verify Confirmed-only gate
    await user.click(screen.getByRole("tab", { name: /Brief & Checklist/i }));
    const confirmedSection = screen.getByRole("region", {
      name: /Confirmed-Only Deliverables Checklist/i,
    });
    expect(within(confirmedSection).getByText("Website deliverable")).toBeInTheDocument();
    expect(
      within(confirmedSection).queryByText("Subjective styling term 'modern'"),
    ).not.toBeInTheDocument();

    // Return to Review tab and promote Unclear item -> Confirmed
    await user.click(screen.getByRole("tab", { name: /^Review/i }));
    const promoteButtons = screen.getAllByRole("button", { name: "Promote to Confirmed" });
    expect(promoteButtons.length).toBeGreaterThan(0);
    await user.click(promoteButtons[0]!);

    // Verify Brief updates live
    await user.click(screen.getByRole("tab", { name: /Brief & Checklist/i }));
    const updatedConfirmedSection = screen.getByRole("region", {
      name: /Confirmed-Only Deliverables Checklist/i,
    });
    expect(
      within(updatedConfirmedSection).getByText("Subjective styling term 'modern'"),
    ).toBeInTheDocument();

    // Verify printable Scope-Boundary Sign-Off Sheet and Print button
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const printBtn = screen.getByRole("button", { name: /Print Sign-Off/i });
    await user.click(printBtn);
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();

    const printSheet = screen.getByRole("article", {
      name: /Printable scope boundary sign-off sheet/i,
    });
    expect(within(printSheet).getByText(/Not Included Until Confirmed/i)).toBeInTheDocument();
    expect(within(printSheet).getByText(/Client Sign-Off/i)).toBeInTheDocument();
    expect(within(printSheet).getByText(/Builder Sign-Off/i)).toBeInTheDocument();
  });
});
