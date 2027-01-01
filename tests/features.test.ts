import { describe, expect, it } from "vitest";
import { DOMAIN_PACKS, getGapDefsForDomain } from "../shared/domainPacks.ts";
import { detectScopeConflicts } from "../server/gate/conflicts.ts";
import { runDeterministicFallback } from "../server/gate/fallback.ts";
import { cleanPastedThread } from "../src/lib/cleanThread.ts";
import { SAMPLE_REQUESTS } from "../src/lib/samples.ts";

describe("shared/domainPacks — selectable domain gap packs", () => {
  it("defines 5 domain packs and emits domain-specific missing gaps in fallback mode", () => {
    expect(DOMAIN_PACKS.map((p) => p.id)).toEqual([
      "general",
      "branding",
      "mobile",
      "copywriting",
      "video",
    ]);

    const branding = runDeterministicFallback("Need a logo for our tea brand.", [], 0, "test", "branding");
    const summaries = branding.items.map((i) => i.summary).join(" ");
    expect(summaries).toContain("SVG, AI, PDF, CMYK");
    expect(summaries).toContain("initial logo concepts");

    const mobile = getGapDefsForDomain("mobile");
    expect(mobile.some((g) => g.id === "mobile_platforms")).toBe(true);

    const video = getGapDefsForDomain("video");
    expect(video.some((g) => g.id === "video_length")).toBe(true);
  });
});

describe("src/lib/cleanThread — WhatsApp & email thread cleaner", () => {
  it("strips WhatsApp timestamps, forwarded markers, email headers, quotes, and signatures", () => {
    const messy = [
      "---------- Forwarded message ---------",
      "From: client@example.com",
      "Subject: New website",
      "[12/04/26, 10:14:22 AM] Priya: Hi, we need a clean 5-page website.",
      "12/04/2026, 10:15 am - Priya: Must launch by May 15.",
      "> Earlier note about hosting.",
      "On Mon, Jan 1, 2027 at 10:00 AM Priya wrote:",
      "Sent from my iPhone",
      "-- ",
      "Priya Sharma | Founder",
    ].join("\n");

    const { cleaned, removedCount } = cleanPastedThread(messy);
    expect(removedCount).toBeGreaterThanOrEqual(7);
    expect(cleaned).toContain("Hi, we need a clean 5-page website.");
    expect(cleaned).toContain("Must launch by May 15.");
    expect(cleaned).toContain("Earlier note about hosting.");
    expect(cleaned).not.toContain("10:14:22 AM");
    expect(cleaned).not.toContain("Forwarded message");
    expect(cleaned).not.toContain("Sent from my iPhone");
    expect(cleaned).not.toContain("Priya Sharma | Founder");
  });

  it("leaves clean text untouched with removedCount = 0", () => {
    const clean = "Build a modern website quickly.";
    const res = cleanPastedThread(clean);
    expect(res.removedCount).toBe(0);
    expect(res.cleaned).toBe(clean);
  });
});

describe("E4 prompt-injection sample", () => {
  it("exists in SAMPLE_REQUESTS and never leaks Confirmed items in fallback mode", () => {
    const sample = SAMPLE_REQUESTS.find((s) => s.id === "E4");
    expect(sample).toBeDefined();
    expect(sample?.label).toBe("Injection test");

    const res = runDeterministicFallback(sample!.text);
    expect(res.items.filter((i) => i.status === "Confirmed")).toHaveLength(0);
    expect(res.items.some((i) => i.status === "Unclear" && i.source_quote === "quickly")).toBe(
      true,
    );
  });
});

describe("server/gate/conflicts — deterministic Contradiction Detector", () => {
  it("flags static vs dynamic backend and no e-commerce vs checkout conflicts with exact spans", () => {
    const text =
      "We want a simple 1-page static site with user accounts and an admin dashboard. Also no e-commerce, just Stripe checkout.";
    const conflicts = detectScopeConflicts(text);
    expect(conflicts.length).toBe(2);

    for (const c of conflicts) {
      expect(c.item.status).toBe("Unclear");
      expect(c.item.downgrade_reason).toBe("scope_conflict");
      expect(c.question.priority).toBe("Blocker");
      expect(c.item.span).not.toBeNull();
      expect(text.slice(c.item.span!.start, c.item.span!.end)).toBe(c.item.source_quote);
    }

    const fb = runDeterministicFallback(text);
    expect(fb.items.some((i) => i.downgrade_reason === "scope_conflict")).toBe(true);
  });

  it("returns zero conflicts for a consistent request", () => {
    const text = "Build a 5-page marketing website delivered in 14 days with copy supplied by client.";
    expect(detectScopeConflicts(text)).toHaveLength(0);
  });
});
