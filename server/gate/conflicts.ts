import { TBC_LABEL, type EitherOrQuestion, type ReviewItem } from "../../shared/schema.ts";
import { makeStableId } from "./ids.ts";

/**
 * Pure TS deterministic scope-contradiction detector.
 * ZERO Node imports — runs identically in server citation gate and browser fallback.
 *
 * Detects pairs of verbatim phrases in the same client request that pull scope in
 * opposite directions (e.g., "1-page static site" vs "user accounts, admin dashboard").
 */

interface ConflictRule {
  id: string;
  label: string;
  sideA: RegExp;
  sideB: RegExp;
  optionA: (qA: string) => string;
  optionB: (qB: string) => string;
}

const CONFLICT_RULES: readonly ConflictRule[] = [
  {
    id: "static_vs_dynamic",
    label: "Static scope vs dynamic backend",
    sideA: /\b(?:1-page|one-page|single-page|single page|static site|static website|simple static)\b/i,
    sideB: /\b(?:user accounts?|login|authentication|admin dashboard|admin panel|blog cms|payments?|checkout)\b/i,
    optionA: (qA) => `Keep it strictly "${qA}" (no login, dashboard, or CMS backend)`,
    optionB: (qB) => `Expand scope to support "${qB}" (requires backend/auth & extra timeline)`,
  },
  {
    id: "no_ecom_vs_checkout",
    label: "No e-commerce vs ordering/checkout",
    sideA: /\b(?:no e-?commerce|no online store|not e-?commerce)\b/i,
    sideB: /\b(?:checkout|shopping cart|online ordering|stripe|razorpay|payments?|tipping)\b/i,
    optionA: (qA) => `Confirm "${qA}" (informational showcase only, no payments)`,
    optionB: (qB) => `Include "${qB}" (adds payment integration, security & testing scope)`,
  },
  {
    id: "design_only_vs_build",
    label: "Design-only vs build/deploy",
    sideA: /\b(?:design-only|design only|figma only|no coding|no development)\b/i,
    sideB: /\b(?:deploy(?:ing|ment)?|live website|hosting setup|backend api|production build)\b/i,
    optionA: (qA) => `Confirm "${qA}" (Figma/design handoff only, no code or deployment)`,
    optionB: (qB) => `Add development & "${qB}" (separate engineering deliverable)`,
  },
  {
    id: "rush_vs_heavy_scope",
    label: "Rush timeline vs broad scope",
    sideA: /\b(?:48 hours?|2 days?|tomorrow|asap|rush)\b/i,
    sideB: /\b(?:multi-page|custom animations?|full redesign|mobile app|design system|10\+? pages?)\b/i,
    optionA: (qA) => `Hold "${qA}" timeline by cutting scope to a minimal phase-1 deliverable`,
    optionB: (qB) => `Deliver full "${qB}" scope on a realistic multi-week schedule`,
  },
  {
    id: "client_copy_vs_writer",
    label: "Client-supplied vs builder-written copy",
    sideA: /\b(?:client (?:provides?|supplies?) copy|we will provide (?:all )?(?:copy|content))\b/i,
    sideB: /\b(?:write (?:all |the )?copy|copywriting included|create (?:the )?content)\b/i,
    optionA: (qA) => `Follow "${qA}" (builder receives final text before build)`,
    optionB: (qB) => `Include "${qB}" (adds copywriting & review rounds)`,
  },
];

export interface DetectedConflict {
  item: ReviewItem;
  question: EitherOrQuestion;
}

export function detectScopeConflicts(rawText: string): DetectedConflict[] {
  const conflicts: DetectedConflict[] = [];

  for (const rule of CONFLICT_RULES) {
    const matchA = rule.sideA.exec(rawText);
    const matchB = rule.sideB.exec(rawText);
    if (!matchA || !matchB) continue;

    const quoteA = matchA[0];
    const quoteB = matchB[0];
    const startA = matchA.index;
    const endA = startA + quoteA.length;

    const itemId = makeStableId("item", `conflict|${rule.id}|${startA}:${endA}`);
    conflicts.push({
      item: {
        id: itemId,
        slot: "constraint",
        summary: `Conflicting requirements (${rule.label}): "${quoteA}" vs "${quoteB}".`,
        status: "Unclear",
        source_quote: quoteA,
        span: { start: startA, end: endA },
        readings: [
          `Side A: "${quoteA}" (narrower/stated constraint)`,
          `Side B: "${quoteB}" (conflicting capability or timeline)`,
        ],
        done_test: TBC_LABEL,
        provenance: "deterministic",
        downgrade_reason: "scope_conflict",
      },
      question: {
        id: makeStableId("q", `conflict|${rule.id}`),
        priority: "Blocker",
        linked_item_id: itemId,
        prompt: `Your message mentions both "${quoteA}" and "${quoteB}" — which should govern Phase 1?`,
        option_a: rule.optionA(quoteA),
        option_b: rule.optionB(quoteB),
      },
    });
  }

  return conflicts;
}
