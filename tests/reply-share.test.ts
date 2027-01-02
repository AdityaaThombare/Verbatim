import { describe, expect, it } from "vitest";
import type { EitherOrQuestion, ReviewItem } from "../shared/schema.ts";
import { resolveClientReply } from "../server/gate/replyResolver.ts";
import {
  buildShareUrl,
  decodeShareHash,
  formatClientChoiceReply,
} from "../src/lib/shareLink.ts";

const ITEMS: ReviewItem[] = [
  {
    id: "item_modern",
    slot: "deliverable",
    summary: 'Vague wording "modern" needs concrete bounds.',
    status: "Unclear",
    source_quote: "modern",
    span: { start: 8, end: 14 },
    readings: ["1-page static site", "Multi-page custom CMS"],
    done_test: "To be confirmed",
  },
  {
    id: "item_deadline",
    slot: "date",
    summary: "Target launch date is not specified.",
    status: "Missing",
    source_quote: null,
    span: null,
    readings: [],
    done_test: "To be confirmed",
  },
  {
    id: "item_owner",
    slot: "responsibility",
    summary: "Content ownership is missing.",
    status: "Missing",
    source_quote: null,
    span: null,
    readings: [],
    done_test: "To be confirmed",
  },
];

const QUESTIONS: EitherOrQuestion[] = [
  {
    id: "q_1",
    priority: "Blocker",
    linked_item_id: "item_deadline",
    prompt: "When do you need final delivery?",
    option_a: "Flexible 2-3 week window",
    option_b: "Rush delivery within 5 days",
  },
  {
    id: "q_2",
    priority: "High",
    linked_item_id: "item_modern",
    prompt: "For 'modern', which direction fits best?",
    option_a: "Clean 1-page responsive site",
    option_b: "Multi-page custom layout with animations",
  },
  {
    id: "q_3",
    priority: "Clarification",
    linked_item_id: "item_owner",
    prompt: "Who provides written copy and images?",
    option_a: "Client supplies all final assets",
    option_b: "Builder writes copy & sources stock",
  },
];

describe("src/lib/shareLink — privacy-first URL-hash Client Choice Card", () => {
  it("roundtrips UTF-8/Hinglish payloads and never includes raw client text", () => {
    const rawSecretText = "CONFIDENTIAL_CLIENT_NAME_XYZ Acme Corp — NDA project";
    const url = buildShareUrl("https://verbatim.app/", "Website — Jaldi Scope ✨", QUESTIONS);
    const hash = url.slice(url.indexOf("#"));

    expect(url).toContain("#q=");
    expect(url).not.toContain(rawSecretText);

    const decoded = decodeShareHash(hash);
    expect(decoded).not.toBeNull();
    expect(decoded?.v).toBe(1);
    expect(decoded?.title).toBe("Website — Jaldi Scope ✨");
    expect(decoded?.questions).toHaveLength(3);
    expect(JSON.stringify(decoded)).not.toContain("linked_item_id");
  });

  it("safely rejects malformed, tampered, or non-#q hashes", () => {
    expect(decodeShareHash("")).toBeNull();
    expect(decodeShareHash("#other=abc")).toBeNull();
    expect(decodeShareHash("#q=not-valid-base64!!!")).toBeNull();
    expect(decodeShareHash(`#q=${btoa('{"v":2}')}`)).toBeNull();
  });
});

describe("server/gate/replyResolver — Two-Turn verbatim reply resolution", () => {
  it("graduates answered questions from Client Choice Card output with exact reply_span offsets", () => {
    const reply = formatClientChoiceReply("Modern Website", QUESTIONS, {
      q_1: { choice: "A" },
      q_2: { choice: "B" },
    });

    const result = resolveClientReply(reply, ITEMS, QUESTIONS);
    expect(result.resolvedQuestionIds).toEqual(["q_1", "q_2"]);
    expect(result.diffs).toHaveLength(2);

    // Unanswered item (q_3 / item_owner) stays untouched!
    expect(result.overrides["item_owner"]).toBeUndefined();

    // Original source_quote is preserved in diff alongside exact verbatim reply_quote
    const modernDiff = result.diffs.find((d) => d.itemId === "item_modern");
    expect(modernDiff?.originalStatus).toBe("Unclear");
    expect(modernDiff?.originalQuote).toBe("modern");
    expect(modernDiff?.choice).toBe("B");
    expect(reply.slice(modernDiff!.replySpan.start, modernDiff!.replySpan.end)).toBe(
      modernDiff!.replyQuote,
    );

    const ov = result.overrides["item_modern"];
    expect(ov?.status).toBe("Confirmed");
    expect(ov?.reply_quote).toBe(modernDiff?.replyQuote);
  });

  it("parses shorthand replies (Q1: Option A, 2) B) and custom notes safely", () => {
    const reply = [
      "Q1: Option A",
      "2) B",
      "Q3: Custom: Client supplies logo, builder writes short copy",
      "By the way let's chat Monday!",
    ].join("\n");

    const result = resolveClientReply(reply, ITEMS, QUESTIONS);
    expect(result.resolvedQuestionIds).toEqual(["q_1", "q_2", "q_3"]);
    expect(result.overrides["item_owner"]?.resolution_note).toBe(
      "Client supplies logo, builder writes short copy",
    );
    expect(result.unmatchedLines).toContain("By the way let's chat Monday!");
  });

  it("never fabricates confirmations on ambiguous or unrelated text", () => {
    const result = resolveClientReply("Sounds good, will confirm soon!", ITEMS, QUESTIONS);
    expect(result.resolvedQuestionIds).toHaveLength(0);
    expect(result.diffs).toHaveLength(0);
    expect(Object.keys(result.overrides)).toHaveLength(0);
  });
});
