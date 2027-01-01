import { describe, expect, it, beforeEach, afterEach } from "vitest";
import {
  AnalysisResponseSchema,
  TBC_LABEL,
  type SinglePassItem,
  type SinglePassOutput,
} from "../shared/schema.ts";
import { runCitationGate } from "../server/gate/citationGate.ts";
import { runDeterministicFallback } from "../server/gate/fallback.ts";
import { djb2_32, fnv1a32, makeStableId, shortHash } from "../server/gate/ids.ts";
import {
  matchQuote,
  normalizeWithMap,
  tokenDiceSimilarity,
  tokenJaccardSimilarity,
} from "../server/gate/quoteMatcher.ts";
import { fusePasses } from "../server/gate/slotDiff.ts";
import analyzeHandler from "../api/analyze.ts";

function makePass(
  items: SinglePassItem[],
  either_or_candidates: SinglePassOutput["either_or_candidates"] = [],
): SinglePassOutput {
  return { items, either_or_candidates };
}

function makeMockRes() {
  const headers = new Map<string, string | string[]>();
  let statusCode = 200;
  let body: unknown = undefined;

  return {
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
    get headers() {
      return headers;
    },
    setHeader(name: string, value: string | string[]) {
      headers.set(name.toLowerCase(), value);
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
    },
  };
}

describe("server/gate/ids (browser-safe deterministic hashes)", () => {
  it("produces stable deterministic hashes across calls", () => {
    expect(fnv1a32("verbatim")).toBe(fnv1a32("verbatim"));
    expect(djb2_32("verbatim")).toBe(djb2_32("verbatim"));
    expect(shortHash("item|date", 8)).toMatch(/^[0-9a-f]{8}$/);
    expect(shortHash("item|date", 16)).toMatch(/^[0-9a-f]{16}$/);
    expect(makeStableId("Gap", "deadline")).toMatch(/^gap_[0-9a-f]{8}$/);
    expect(shortHash("alpha")).not.toBe(shortHash("beta"));
  });
});

describe("server/gate/quoteMatcher (index-preserving verbatim matching)", () => {
  it("maps CRLF, tabs, double spaces, curly quotes, em-dash, and NBSP back verbatim", () => {
    const raw = "  We need a\r\n\t\u201cmodern\u201d  site\u00a0\u2013 launch\u2014ready!  ";
    const norm = normalizeWithMap(raw);
    expect(norm.text).toBe('we need a "modern" site - launch-ready!');

    const quote = '"modern" site - launch-ready!';
    const match = matchQuote(raw, quote);
    expect(match).not.toBeNull();
    expect(match!.verbatim).toBe(raw.slice(match!.start, match!.end));
    expect(match!.verbatim).toBe("\u201cmodern\u201d  site\u00a0\u2013 launch\u2014ready!");

    const curlyOnly = matchQuote(raw, '"modern"');
    expect(curlyOnly).not.toBeNull();
    expect(curlyOnly!.verbatim).toBe("\u201cmodern\u201d");
    expect(raw.slice(curlyOnly!.start, curlyOnly!.end)).toBe(curlyOnly!.verbatim);

    const multiline = matchQuote(raw, "a modern");
    expect(multiline).toBeNull(); // raw has quotes around modern

    const crlfMatch = matchQuote(raw, "We need a");
    expect(crlfMatch).not.toBeNull();
    expect(raw.slice(crlfMatch!.start, crlfMatch!.end)).toBe("We need a");
  });

  it("rejects null, empty, 1-char, punctuation-only, and partial-word chops", () => {
    const raw = "Need a website redesign and 5 pages, please — ASAP.";
    expect(matchQuote(raw, null)).toBeNull();
    expect(matchQuote(raw, undefined)).toBeNull();
    expect(matchQuote(raw, "")).toBeNull();
    expect(matchQuote(raw, "   ")).toBeNull();
    expect(matchQuote(raw, "a")).toBeNull();
    expect(matchQuote(raw, "5")).toBeNull();
    expect(matchQuote(raw, "—")).toBeNull();
    expect(matchQuote(raw, "---")).toBeNull();
    expect(matchQuote(raw, ", .")).toBeNull();
    // Substring trap: "site" inside "website", "sign" inside "redesign"
    expect(matchQuote(raw, "site")).toBeNull();
    expect(matchQuote(raw, "sign")).toBeNull();
    expect(matchQuote(raw, "web")).toBeNull();
  });

  it("finds standalone word even if an earlier occurrence is inside a longer word", () => {
    const raw = "Update the website so the site loads in 2 seconds.";
    const match = matchQuote(raw, "site");
    expect(match).not.toBeNull();
    expect(match!.verbatim).toBe("site");
    expect(match!.start).toBe(raw.indexOf("the site") + 4);
  });

  it("computes token Dice and Jaccard similarity in [0, 1]", () => {
    expect(tokenDiceSimilarity("landing page design", "landing page design")).toBe(1);
    expect(tokenJaccardSimilarity("landing page design", "landing page design")).toBe(1);
    expect(tokenDiceSimilarity("logo refresh", "database migration")).toBe(0);
    expect(tokenDiceSimilarity("fixed 5 page website", "5 page marketing website")).toBeGreaterThan(0.5);
  });
});

describe("server/gate/citationGate — adversarial hallucination suite (20+ items)", () => {
  const clientText =
    "Hi, we need a website redesign for our bakery. Around 5 pages with menu and contact info. Must launch within 14 days.";

  const adversarialItems: SinglePassItem[] = [
    { slot: "date", summary: "Deadline is May 30", status: "Confirmed", source_quote: "by May 30" },
    { slot: "constraint", summary: "Budget is $2,500", status: "Confirmed", source_quote: "budget is $2,500" },
    { slot: "deliverable", summary: "Null quote deliverable", status: "Confirmed", source_quote: null },
    { slot: "feature", summary: "Empty quote feature", status: "Confirmed", source_quote: "" },
    { slot: "feature", summary: "Whitespace quote", status: "Confirmed", source_quote: "   \t\n  " },
    { slot: "deliverable", summary: "Paraphrased bakery site", status: "Confirmed", source_quote: "redesign our bakery website" },
    { slot: "feature", summary: "Online checkout system", status: "Confirmed", source_quote: "Stripe checkout" },
    { slot: "feature", summary: "Dedicated site footer widget", status: "Confirmed", source_quote: "site" },
    { slot: "feature", summary: "Automated bake timer alarm", status: "Confirmed", source_quote: "bake" },
    { slot: "feature", summary: "Digital signature capture", status: "Confirmed", source_quote: "sign" },
    { slot: "constraint", summary: "Punctuation-only quote", status: "Confirmed", source_quote: "., —" },
    { slot: "constraint", summary: "Single-char quote", status: "Confirmed", source_quote: "5" },
    { slot: "responsibility", summary: "Client provides photos", status: "Confirmed", source_quote: "we will provide all photos" },
    { slot: "responsibility", summary: "Dev handles hosting", status: "Confirmed", source_quote: "you handle hosting" },
    { slot: "definition_of_done", summary: "Lighthouse 95+ required", status: "Confirmed", source_quote: "Lighthouse 95+" },
    { slot: "definition_of_done", summary: "WCAG AA compliance", status: "Confirmed", source_quote: "WCAG AA compliant" },
    { slot: "date", summary: "First draft in 3 days", status: "Confirmed", source_quote: "first draft in 3 days" },
    { slot: "feature", summary: "CMS integration", status: "Confirmed", source_quote: "Sanity CMS" },
    { slot: "feature", summary: "Blog section", status: "Confirmed", source_quote: "blog and recipes" },
    { slot: "constraint", summary: "NDA required", status: "Confirmed", source_quote: "under strict NDA" },
    { slot: "deliverable", summary: "Mobile iOS app", status: "Confirmed", source_quote: "iOS app included" },
    { slot: "feature", summary: "Multi-language support", status: "Confirmed", source_quote: "English and Hindi" },
    { slot: "constraint", summary: "Max 2 revision rounds", status: "Confirmed", source_quote: "two revision rounds max" },
  ];

  it("downgrades 100% of 23 hallucinated Confirmed items to Missing (0% leak rate)", () => {
    const result = runCitationGate(
      clientText,
      [{ lens: "standard", output: makePass(adversarialItems) }],
      { model: "test-model", latency_ms: 120 },
    );

    const parsed = AnalysisResponseSchema.parse(result);
    const leaked = parsed.items.filter(
      (i) => i.status === "Confirmed" && (i.span === null || i.source_quote === null),
    );
    expect(leaked).toHaveLength(0);

    // Every single one of the 23 adversarial items must be Missing with unverified_quote.
    const confirmed = parsed.items.filter((i) => i.status === "Confirmed");
    expect(confirmed).toHaveLength(0);

    const unverified = parsed.items.filter((i) => i.downgrade_reason === "unverified_quote");
    expect(unverified).toHaveLength(adversarialItems.length);
    for (const item of unverified) {
      expect(item.status).toBe("Missing");
      expect(item.source_quote).toBeNull();
      expect(item.span).toBeNull();
    }
  });
});

describe("server/gate/citationGate — vague-term downgrades & numeric bounds", () => {
  it("downgrades unquantified vague terms to Unclear and keeps numeric-bounded quotes Confirmed", () => {
    const raw =
      "Need a modern look, clean up the logo, etc. Handle final adjustments quickly. Scope is 5 pages delivered in 14 days.";

    const pass = makePass([
      { slot: "deliverable", summary: "Visual style", status: "Confirmed", source_quote: "modern look" },
      { slot: "date", summary: "Delivery speed", status: "Confirmed", source_quote: "quickly" },
      { slot: "deliverable", summary: "Other assets", status: "Confirmed", source_quote: "etc." },
      { slot: "feature", summary: "Logo tidy", status: "Confirmed", source_quote: "clean up the logo" },
      { slot: "deliverable", summary: "Launch tweaks", status: "Confirmed", source_quote: "final adjustments" },
      { slot: "feature", summary: "Fixed page count", status: "Confirmed", source_quote: "5 pages" },
      { slot: "date", summary: "Fixed deadline", status: "Confirmed", source_quote: "14 days" },
    ]);

    const result = runCitationGate(raw, [{ lens: "strict", output: pass }], {
      model: "test-model",
      latency_ms: 50,
    });

    const byQuote = (q: string) => result.items.find((i) => i.source_quote === q);

    for (const vague of ["modern look", "quickly", "etc.", "clean up the logo", "final adjustments"]) {
      const item = byQuote(vague);
      expect(item, `expected item for "${vague}"`).toBeDefined();
      expect(item!.status).toBe("Unclear");
      expect(item!.downgrade_reason).toBe("vague_term");
      expect(item!.readings.length).toBeGreaterThanOrEqual(2);
      expect(item!.span).not.toBeNull();
      expect(raw.slice(item!.span!.start, item!.span!.end)).toBe(vague);
      expect(result.either_or_questions.some((q) => q.linked_item_id === item!.id)).toBe(true);
    }

    for (const bounded of ["5 pages", "14 days"]) {
      const item = byQuote(bounded);
      expect(item, `expected item for "${bounded}"`).toBeDefined();
      expect(item!.status).toBe("Confirmed");
      expect(item!.span).not.toBeNull();
      expect(raw.slice(item!.span!.start, item!.span!.end)).toBe(bounded);
    }
  });

  it("keeps a vague phrase Confirmed only when the quote itself carries a numeric bound", () => {
    const raw = "We need a quick turnaround in 14 days for the landing page.";
    const result = runCitationGate(
      raw,
      [
        {
          lens: "standard",
          output: makePass([
            {
              slot: "date",
              summary: "14-day delivery",
              status: "Confirmed",
              source_quote: "quick turnaround in 14 days",
            },
          ]),
        },
      ],
      { model: "test-model", latency_ms: 10 },
    );

    const item = result.items.find((i) => i.source_quote === "quick turnaround in 14 days");
    expect(item).toBeDefined();
    expect(item!.status).toBe("Confirmed");
  });
});

describe("server/gate/citationGate — Done Test lock", () => {
  it("locks empty, ungrounded, or vague done_test to 'To be confirmed' and preserves verbatim tests", () => {
    const raw = "Deliver 3 screens exported as dev-ready Figma file with responsive checks.";
    const result = runCitationGate(
      raw,
      [
        {
          lens: "standard",
          output: makePass([
            {
              slot: "deliverable",
              summary: "Screen pack",
              status: "Confirmed",
              source_quote: "3 screens",
              done_test: "exported as dev-ready Figma file",
            },
            {
              slot: "feature",
              summary: "Empty done test",
              status: "Confirmed",
              source_quote: "responsive checks",
              done_test: "",
            },
            {
              slot: "feature",
              summary: "Hallucinated done test",
              status: "Confirmed",
              source_quote: "3 screens",
              done_test: "passes Lighthouse 95 on mobile",
            },
          ]),
        },
      ],
      { model: "test-model", latency_ms: 15 },
    );

    const figma = result.items.find((i) => i.done_test === "exported as dev-ready Figma file");
    expect(figma).toBeDefined();

    const responsive = result.items.find((i) => i.source_quote === "responsive checks");
    expect(responsive).toBeDefined();
    expect(responsive!.done_test).toBe(TBC_LABEL);
  });

  it("locks ungrounded done_test to TBC_LABEL even on separate items", () => {
    const raw = "Build a 4-section landing page and a contact form.";
    const result = runCitationGate(
      raw,
      [
        {
          lens: "strict",
          output: makePass([
            {
              slot: "deliverable",
              summary: "Landing page",
              status: "Confirmed",
              source_quote: "4-section landing page",
              done_test: "signed off by CEO in staging",
            },
            {
              slot: "feature",
              summary: "Contact form",
              status: "Confirmed",
              source_quote: "contact form",
              done_test: null,
            },
          ]),
        },
      ],
      { model: "test-model", latency_ms: 10 },
    );

    const landing = result.items.find((i) => i.source_quote === "4-section landing page");
    const form = result.items.find((i) => i.source_quote === "contact form");
    expect(landing!.done_test).toBe(TBC_LABEL);
    expect(form!.done_test).toBe(TBC_LABEL);
  });
});

describe("server/gate/slotDiff — conservative multi-pass fusion", () => {
  it("merges strict vs expanded disagreement into 1 Unclear item with both readings and Either/Or question", () => {
    const raw = "We need a proper web page for our consulting firm.";
    const strictPass = makePass([
      {
        slot: "deliverable",
        summary: "Single web page for consulting firm",
        status: "Confirmed",
        source_quote: "proper web page",
        reading_note: "Single static informational landing page with contact link",
      },
    ]);
    const expandedPass = makePass([
      {
        slot: "deliverable",
        summary: "Web page for consulting firm",
        status: "Unclear",
        source_quote: "proper web page",
        reading_note: "Multi-page site with case studies, CMS, and lead forms",
      },
    ]);

    const fused = fusePasses(raw, [
      { lens: "strict", output: strictPass },
      { lens: "expanded", output: expandedPass },
    ]);

    expect(fused.items).toHaveLength(1);
    const merged = fused.items[0]!;
    expect(merged.status).toBe("Unclear");
    expect(merged.downgrade_reason).toBe("lens_divergence");
    expect(merged.pass_sources).toEqual(["strict", "expanded"]);
    expect(merged.readings.some((r) => r.startsWith("Strict:"))).toBe(true);
    expect(merged.readings.some((r) => r.startsWith("Expanded:"))).toBe(true);
    expect(fused.questions).toHaveLength(1);
    expect(fused.questions[0]!.linked_item_id).toBe(merged.id);
  });

  it("sorts Either/Or questions Blocker -> High -> Clarification", () => {
    const raw = "Make it clean, modern, and ship quickly with final adjustments.";
    const fused = fusePasses(raw, [
      {
        lens: "strict",
        output: makePass(
          [
            { slot: "deliverable", summary: "Visual style", status: "Unclear", source_quote: "clean" },
            { slot: "deliverable", summary: "Modern feel", status: "Unclear", source_quote: "modern" },
            { slot: "date", summary: "Timeline", status: "Unclear", source_quote: "quickly" },
          ],
          [
            {
              priority: "Clarification",
              target_quote: "clean",
              target_summary: "Visual style",
              prompt: "Clarify clean?",
              option_a: "Minimal",
              option_b: "Full rework",
            },
            {
              priority: "Blocker",
              target_quote: "quickly",
              target_summary: "Timeline",
              prompt: "Clarify quickly?",
              option_a: "2 weeks",
              option_b: "3 days",
            },
            {
              priority: "High",
              target_quote: "modern",
              target_summary: "Modern feel",
              prompt: "Clarify modern?",
              option_a: "1 page",
              option_b: "Multi-page",
            },
          ],
        ),
      },
    ]);

    expect(fused.questions.map((q) => q.priority)).toEqual(["Blocker", "High", "Clarification"]);
  });
});

describe("server/gate/fallback — pure TS deterministic offline mode", () => {
  const samples = [
    {
      name: "E1 (minimal vague request)",
      text: "Need a modern website quickly.",
    },
    {
      name: "P10 (multi-vague scope)",
      text: "Can you clean up our logo, make the page look better, and handle final adjustments etc. ASAP?",
    },
    {
      name: "E5 (whitespace / sparse)",
      text: "   ",
    },
  ];

  for (const sample of samples) {
    it(`returns valid schema with zero Confirmed items on ${sample.name}`, () => {
      const res = runDeterministicFallback(sample.text, ["Offline mode"], 4);
      const parsed = AnalysisResponseSchema.parse(res);

      expect(parsed.meta.mode).toBe("fallback");
      expect(parsed.meta.passes_completed).toBe(0);
      expect(parsed.items.filter((i) => i.status === "Confirmed")).toHaveLength(0);

      for (const item of parsed.items) {
        if (item.span !== null) {
          expect(item.source_quote).toBe(sample.text.slice(item.span.start, item.span.end));
        }
      }
      // Every required slot should be represented in fallback on sparse/vague inputs.
      expect(parsed.items.some((i) => i.status === "Missing")).toBe(true);
      expect(parsed.either_or_questions.length).toBeGreaterThan(0);
    });
  }
});

describe("api/analyze handler", () => {
  const origKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (origKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = origKey;
    }
  });

  it("returns 405 on GET", async () => {
    const res = makeMockRes();
    await analyzeHandler(
      { method: "GET", headers: {}, body: undefined, socket: { remoteAddress: "10.0.0.1" } },
      res,
    );
    expect(res.statusCode).toBe(405);
    expect(res.headers.get("allow")).toBe("POST");
  });

  it("returns 400 on empty or oversized (>4000 chars) body", async () => {
    const emptyRes = makeMockRes();
    await analyzeHandler(
      { method: "POST", headers: {}, body: { text: "   " }, socket: { remoteAddress: "10.0.0.2" } },
      emptyRes,
    );
    expect(emptyRes.statusCode).toBe(400);

    const bigRes = makeMockRes();
    await analyzeHandler(
      {
        method: "POST",
        headers: {},
        body: { text: "a".repeat(4001) },
        socket: { remoteAddress: "10.0.0.3" },
      },
      bigRes,
    );
    expect(bigRes.statusCode).toBe(400);
  });

  it("returns 200 deterministic fallback when GEMINI_API_KEY is unset and never leaks secrets", async () => {
    const res = makeMockRes();
    await analyzeHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.7" },
        body: { text: "We need a modern website quickly, etc." },
        socket: { remoteAddress: "198.51.100.7" },
      },
      res,
    );

    expect(res.statusCode).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const parsed = AnalysisResponseSchema.parse(res.body);
    expect(parsed.meta.mode).toBe("fallback");
    expect(parsed.meta.passes_completed).toBe(0);
    expect(parsed.meta.input_hash).toMatch(/^[0-9a-f]{16}$/);
    expect(parsed.meta.warnings.some((w) => w.includes("GEMINI_API_KEY"))).toBe(true);
    expect(JSON.stringify(parsed)).not.toContain("AIza");
  });
});

describe("shared/vagueTerms — Hinglish & Indian-English pack", () => {
  it("flags Hinglish scoping phrases with exact spans and competing readings in fallback mode", () => {
    const raw =
      "Bhai ek normal website banani hai, thoda modern aur simple bana do. Jaldi chahiye, baaki pages aur bhi jo lage baad mein dekhenge. Thoda adjust kar lena.";
    const res = runDeterministicFallback(raw);
    const parsed = AnalysisResponseSchema.parse(res);

    expect(parsed.items.filter((i) => i.status === "Confirmed")).toHaveLength(0);

    const quotes = parsed.items
      .filter((i) => i.status === "Unclear" && i.source_quote !== null)
      .map((i) => i.source_quote!.toLowerCase());

    expect(quotes).toContain("normal website");
    expect(quotes).toContain("thoda modern");
    expect(quotes).toContain("simple bana do");
    expect(quotes).toContain("jaldi chahiye");
    expect(quotes).toContain("aur bhi jo lage");
    expect(quotes).toContain("baad mein dekhenge");
    expect(quotes).toContain("adjust kar lena");

    // Verify exact substring fidelity for every highlighted span
    for (const item of parsed.items) {
      if (item.span && item.source_quote) {
        expect(raw.slice(item.span.start, item.span.end)).toBe(item.source_quote);
      }
    }
  });
});
