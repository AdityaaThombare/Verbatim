import type { Priority, Slot } from "./schema.ts";

export type VagueCategory = "subjective_quality" | "unbounded_time" | "unbounded_scope";

export interface VagueTermEntry {
  term: string;
  category: VagueCategory;
  priority: Priority;
  readingA: string;
  readingB: string;
  optionA: string;
  optionB: string;
}

/**
 * Deterministic lexicon grounded in BriefReady's Round 1 10-post audit (Appendix A).
 * Pure TS — safe to share between server citation gate and client offline fallback.
 */
export const VAGUE_TERMS: readonly VagueTermEntry[] = [
  {
    term: "quick turnaround",
    category: "unbounded_time",
    priority: "Blocker",
    readingA: "Delivery within 3–5 business days using existing template",
    readingB: "Same-day / 48-hour rush delivery (limits revisions & custom work)",
    optionA: "Standard 5–7 business day turnaround (normal rate, full QA pass)",
    optionB: "Rush 48-hour turnaround (fixed scope only, minimal revisions)",
  },
  {
    term: "quickly",
    category: "unbounded_time",
    priority: "Blocker",
    readingA: "Within 1–2 weeks with standard review cycles",
    readingB: "Within a few days (requires ready copy/assets upfront)",
    optionA: "Launch target of 2 weeks (room for 1 review round)",
    optionB: "Urgent launch within 3–5 days (requires final assets on day 1)",
  },
  {
    term: "asap",
    category: "unbounded_time",
    priority: "Blocker",
    readingA: "Next available sprint within 1–2 weeks",
    readingB: "Immediate drop-everything start today",
    optionA: "Start next week with a firm milestone date",
    optionB: "Immediate rush start (adds urgency coordination)",
  },
  {
    term: "soon",
    category: "unbounded_time",
    priority: "High",
    readingA: "Within the next 2–4 weeks",
    readingB: "Within the current week",
    optionA: "Target a specific date 2–4 weeks out",
    optionB: "Target delivery within 7 days (tight scope)",
  },
  {
    term: "fast-loading",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Optimized images and clean static assets (standard best practice)",
    readingB: "Strict Core Web Vitals / Lighthouse 90+ target on mobile 4G",
    optionA: "Standard image compression & clean build (included)",
    optionB: "Lighthouse 90+ mobile audit & performance tuning (adds QA time)",
  },
  {
    term: "high-converting",
    category: "subjective_quality",
    priority: "High",
    readingA: "Clear CTA hierarchy and mobile-friendly layout best practices",
    readingB: "Measurable conversion rate target with A/B testing & analytics",
    optionA: "Best-practice UX layout and clear CTAs (design deliverable only)",
    optionB: "Analytics setup, funnel tracking, and iterative A/B tests (ongoing scope)",
  },
  {
    term: "conversion-focused",
    category: "subjective_quality",
    priority: "High",
    readingA: "Structured sections guiding visitors toward one primary action",
    readingB: "Full CRO audit, heatmap review, and post-launch optimization",
    optionA: "Focused page hierarchy and primary CTA (one-off design)",
    optionB: "CRO research + post-launch test cycle (adds research & iteration)",
  },
  {
    term: "modern",
    category: "subjective_quality",
    priority: "High",
    readingA: "Clean 1-page static layout with modern typography and spacing",
    readingB: "Multi-page custom design system with motion, CMS, and bespoke visuals",
    optionA: "Clean 1-page responsive site (fastest delivery, no CMS)",
    optionB: "Multi-page custom layout with animations/CMS (adds design & build scope)",
  },
  {
    term: "proper web page",
    category: "subjective_quality",
    priority: "Blocker",
    readingA: "Single informational landing page presenting services & contact info",
    readingB: "Multi-page company site with case studies, CMS, and lead forms",
    optionA: "Single-page service overview with contact link (fastest scope)",
    optionB: "3–5 page site with service breakdowns & inquiry form (more copy/design)",
  },
  {
    term: "proper",
    category: "subjective_quality",
    priority: "High",
    readingA: "Complete, polished baseline deliverable meeting stated requirements",
    readingB: "Production-hardened build with docs, tests, analytics, and handoff",
    optionA: "Clean production-ready core deliverable",
    optionB: "Full suite with documentation, QA checklist, and post-launch support",
  },
  {
    term: "minimalist",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Clean grid, generous whitespace, 1–2 fonts, limited palette",
    readingB: "Art-directed editorial design matching specific brand references",
    optionA: "Clean utility minimalism using standard components",
    optionB: "Custom art-directed layout (share 2–3 reference links first)",
  },
  {
    term: "premium",
    category: "subjective_quality",
    priority: "High",
    readingA: "Refined typography, cohesive palette, and crisp photography",
    readingB: "Bespoke illustrations, custom motion, and high-end studio assets",
    optionA: "Clean typographic polish using client-supplied imagery",
    optionB: "Custom visuals, micro-interactions, and bespoke direction (adds scope)",
  },
  {
    term: "polished",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Consistent spacing, states, and responsive alignment across screens",
    readingB: "Custom iconography, transitions, and multi-round art direction",
    optionA: "Consistent component system & spacing pass (1 revision round)",
    optionB: "Bespoke visual polish + motion specs (extra design rounds)",
  },
  {
    term: "professional",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Clean, trustworthy corporate styling with clear hierarchy",
    readingB: "Custom brand guidelines, copy refinement, and multi-device QA",
    optionA: "Clean structured layout following your existing logo/brand",
    optionB: "Includes brand style refresh & copy editing (expands scope)",
  },
  {
    term: "simple",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Minimal features, zero custom backend, quick template setup",
    readingB: "Simple for the client to self-edit (requires CMS or admin UI)",
    optionA: "Static / hardcoded build (simplest & fastest to ship)",
    optionB: "Editable CMS or admin panel (simpler for you later, larger build now)",
  },
  {
    term: "clean up",
    category: "unbounded_scope",
    priority: "High",
    readingA: "Vectorize/tidy existing paths without changing the concept",
    readingB: "Redesign proportions, spacing, and typography for new mediums",
    optionA: "Strict vector trace & tidy only (keeps original shape)",
    optionB: "Refined redraw adapted for embroidery/print (adds concept rounds)",
  },
  {
    term: "clean",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Uncluttered layout with neutral palette and clear visual hierarchy",
    readingB: "Full rework of existing copy, imagery, and structure",
    optionA: "Visual declutter using your existing content as-is",
    optionB: "Reorganize structure and tighten copy alongside visual cleanup",
  },
  {
    term: "look better",
    category: "subjective_quality",
    priority: "High",
    readingA: "CSS/visual refresh (colors, fonts, spacing) on existing structure",
    readingB: "Full UX restructuring and new page templates",
    optionA: "Visual refresh of current layout only",
    optionB: "New wireframes, UX flow, and page redesign",
  },
  {
    term: "final adjustments",
    category: "unbounded_scope",
    priority: "Blocker",
    readingA: "Fixed short list of minor layout/copy fixes (e.g., up to 5 items)",
    readingB: "Open-ended polish until launch feels ready",
    optionA: "Fixed checklist of specific bugs/tweaks you list before start",
    optionB: "Time-boxed polish block (e.g., 4 hours max, billed per block)",
  },
  {
    term: "improving",
    category: "unbounded_scope",
    priority: "Blocker",
    readingA: "Targeted updates to specific agreed sections or metrics",
    readingB: "Broad rewrite/redesign across the entire page",
    optionA: "List exact 3–5 changes to make on the current page",
    optionB: "Full section-by-section redesign proposal first",
  },
  {
    term: "easy to maintain",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Clean documented code repository with README",
    readingB: "No-code visual CMS editor for non-technical team edits",
    optionA: "Clean repo + handoff guide (developer-maintained)",
    optionB: "Visual CMS setup (non-technical editing, extra setup scope)",
  },
  {
    term: "and all that",
    category: "unbounded_scope",
    priority: "Blocker",
    readingA: "Only the explicitly listed deliverables immediately before it",
    readingB: "Additional implied brand/web assets discussed later",
    optionA: "Limit scope strictly to the named items in your message",
    optionB: "Itemize every extra asset now as a separate line item",
  },
  {
    term: "etc.",
    category: "unbounded_scope",
    priority: "Blocker",
    readingA: "Only the explicitly named items before 'etc.'",
    readingB: "Additional unspecified deliverables expected under same quote",
    optionA: "Quote only the explicitly listed deliverables",
    optionB: "Send the full final item list before locking scope",
  },
  {
    term: "a few",
    category: "unbounded_scope",
    priority: "High",
    readingA: "2–3 distinct options/variants",
    readingB: "5+ variants with separate revision rounds",
    optionA: "2–3 variants included (1 round of tweaks)",
    optionB: "5+ variants (separate concept pack)",
  },
  {
    term: "some call-to-action",
    category: "unbounded_scope",
    priority: "High",
    readingA: "Simple link button (mailto:, tel:, or external link)",
    readingB: "Working lead-capture form with validation & email delivery",
    optionA: "Simple CTA button linking to phone/email/WhatsApp",
    optionB: "Embedded contact form with backend email delivery & spam guard",
  },
  {
    term: "possibly",
    category: "unbounded_scope",
    priority: "High",
    readingA: "Excluded from initial quote; optional phase 2 add-on",
    readingB: "Expected to be factored into current timeline/design now",
    optionA: "Treat as optional Phase 2 (not included in initial quote)",
    optionB: "Include in current scope and define deliverables now",
  },
  {
    term: "really good",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Subjective bonus tied to taste with no acceptance metric",
    readingB: "Concrete milestone checklist agreed before work begins",
    optionA: "Agree on 2–3 reference examples + fixed milestone check",
    optionB: "Include 1 paid exploration concept before full execution",
  },
  {
    term: "good work",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Complete, bug-free delivery matching agreed scope",
    readingB: "Open-ended revisions until subjective satisfaction",
    optionA: "Clear acceptance checklist + 1 revision round",
    optionB: "Additional revision rounds quoted separately",
  },
  {
    term: "spirit",
    category: "subjective_quality",
    priority: "Clarification",
    readingA: "Keep core silhouette/colors recognizable",
    readingB: "Match specific emotional vibe (needs visual references)",
    optionA: "Retain existing shapes & core palette",
    optionB: "Share 2–3 reference logos capturing the exact feel",
  },
];

export interface VagueMatch {
  entry: VagueTermEntry;
  start: number;
  end: number;
  verbatim: string;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Matches vague terms case-insensitively with safe boundaries while skipping
 * overlapping shorter matches (e.g. prefers "quick turnaround" over "quick",
 * and "clean up" over "clean").
 */
export function findVagueTermSpans(rawText: string): VagueMatch[] {
  const sorted = [...VAGUE_TERMS].sort((a, b) => b.term.length - a.term.length);
  const occupied: Array<{ start: number; end: number }> = [];
  const matches: VagueMatch[] = [];

  for (const entry of sorted) {
    const escaped = escapeRegex(entry.term);
    const endsWithDot = entry.term.endsWith(".");
    const pattern = endsWithDot
      ? new RegExp(`(?<![a-zA-Z0-9])${escaped}`, "gi")
      : new RegExp(`(?<![a-zA-Z0-9])${escaped}(?![a-zA-Z0-9])`, "gi");

    let hit: RegExpExecArray | null;
    while ((hit = pattern.exec(rawText)) !== null) {
      const start = hit.index;
      const end = start + hit[0].length;
      const overlaps = occupied.some((r) => start < r.end && end > r.start);
      if (!overlaps) {
        occupied.push({ start, end });
        matches.push({
          entry,
          start,
          end,
          verbatim: rawText.slice(start, end),
        });
      }
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

/** Detects whether a quoted phrase contains an explicit numeric bound (e.g., "5 pages", "14 days", "2 weeks"). */
export function hasNumericBound(text: string): boolean {
  return /\b\d+\s*(?:page|pages|screen|screens|section|sections|day|days|week|weeks|month|months|hour|hours|hr|hrs|variant|variants|revision|revisions|round|rounds|px|mb|kb|%|fps|ms|s)\b/i.test(
    text,
  ) || /\b(?:19|20)\d{2}[-/]\d{1,2}[-/]\d{1,2}\b/.test(text) || /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b/i.test(text);
}

export interface RequiredGapDef {
  id: string;
  slot: Slot;
  label: string;
  summary: string;
  priority: Priority;
  prompt: string;
  optionA: string;
  optionB: string;
  /** Keywords in confirmed/unclear item summaries that satisfy this gap. */
  satisfiedBy: RegExp;
}

export const REQUIRED_GAP_DEFS: readonly RequiredGapDef[] = [
  {
    id: "gap_deadline",
    slot: "date",
    label: "Concrete deadline",
    summary: "Target launch date or milestone deadline is not specified.",
    priority: "Blocker",
    prompt: "When do you need the first draft and final delivery?",
    optionA: "Flexible 2–3 week window (standard pacing & review)",
    optionB: "Fixed target date under 1 week (tight scope, fast feedback)",
    satisfiedBy: /\b(deadline|launch|due|deliver|by\s+\w+\s+\d|\d+\s*(?:day|week|month)|contract)\b/i,
  },
  {
    id: "gap_ownership",
    slot: "responsibility",
    label: "Content & asset ownership",
    summary: "Unclear who provides copy, images, brand assets, or hosting access.",
    priority: "High",
    prompt: "Who is supplying the written copy, images, and hosting credentials?",
    optionA: "Client supplies all final text, images, and accounts before build",
    optionB: "Builder sources placeholders or writes copy (adds content scope)",
    satisfiedBy: /\b(copy|content|logo|asset|brand|canva|image|photo|hosting|domain|provide|suppl|existing)\b/i,
  },
  {
    id: "gap_breakdown",
    slot: "feature",
    label: "Explicit page/feature/asset count",
    summary: "Exact page count, feature list, or deliverable formats/quantities are missing.",
    priority: "Blocker",
    prompt: "How many pages, features, or asset variations are included in this phase?",
    optionA: "Single-page / core fixed list only (fastest turnaround)",
    optionB: "Multi-page / extended asset pack (define exact count before quoting)",
    satisfiedBy: /\b(\d+\s*(?:page|screen|section|asset|variant|business|sub-brand)|homepage|collection|faq|contact|navigation|product showcase|brand story|ingredients)\b/i,
  },
  {
    id: "gap_done",
    slot: "definition_of_done",
    label: "Definition of done",
    summary: "No verifiable acceptance check or handoff format is stated.",
    priority: "High",
    prompt: "What verifiable test or handoff format counts as 'done'?",
    optionA: "Deliverable checklist agreed upfront + 1 sign-off review round",
    optionB: "Formal handoff package (e.g., deployed URL, Figma dev-ready, QA pass)",
    satisfiedBy: /\b(done|accept|handoff|hand-off|deploy|figma|developer-ready|submit|live|export|format|verify|test)\b/i,
  },
];
