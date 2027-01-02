import { z } from "zod";
import { REQUIRED_GAP_DEFS, type RequiredGapDef } from "./vagueTerms.ts";

/**
 * Selectable domain-specific missing-decision gap packs.
 * Pure TypeScript — zero Node deps, safe to share across client & server.
 */

export const DomainPackIdSchema = z.enum([
  "general",
  "branding",
  "mobile",
  "copywriting",
  "video",
]);
export type DomainPackId = z.infer<typeof DomainPackIdSchema>;

export interface DomainPack {
  id: DomainPackId;
  label: string;
  shortLabel: string;
  gaps: readonly RequiredGapDef[];
}

export const DOMAIN_PACKS: readonly DomainPack[] = [
  {
    id: "general",
    label: "General / Web Dev",
    shortLabel: "Web Dev",
    gaps: REQUIRED_GAP_DEFS,
  },
  {
    id: "branding",
    label: "Logo & Brand Design",
    shortLabel: "Branding",
    gaps: [
      {
        id: "brand_formats",
        slot: "definition_of_done",
        label: "Source & export formats",
        summary: "Required vector/print/web file formats (SVG, AI, PDF, CMYK vs RGB) are missing.",
        priority: "Blocker",
        prompt: "Which final file formats and color modes do you need?",
        optionA: "Web pack only (SVG + transparent PNG in RGB)",
        optionB: "Full print + source pack (AI/EPS, CMYK PDF with bleed, + web PNG/SVG)",
        satisfiedBy: /\b(svg|eps|ai|pdf|cmyk|rgb|png|jpeg|jpg|vector|source file|bleed|print-ready|embroidery)\b/i,
      },
      {
        id: "brand_variants",
        slot: "feature",
        label: "Concept & revision count",
        summary: "Exact number of initial logo concepts and revision rounds is not stated.",
        priority: "Blocker",
        prompt: "How many initial concepts and revision rounds should be included?",
        optionA: "2 distinct concepts + 2 rounds of tweaks on the chosen direction",
        optionB: "4+ concepts with extended exploration rounds",
        satisfiedBy: /\b(\d+\s*(?:concept|variant|option|revision|round)|primary|submark|monogram)\b/i,
      },
      {
        id: "brand_usage",
        slot: "constraint",
        label: "Print/usage dimensions & rights",
        summary: "Print dimensions, label sizes, or commercial/trademark usage needs are omitted.",
        priority: "High",
        prompt: "Where will the artwork be used (labels, packaging, embroidery, web) and at what exact sizes?",
        optionA: "Digital & web use only (standard screen sizes)",
        optionB: "Physical print/embroidery with exact dimensions provided upfront",
        satisfiedBy: /\b(dimension|size|mm|cm|inch|label|packaging|embroidery|trademark|rights|license)\b/i,
      },
      {
        id: "brand_deadline",
        slot: "date",
        label: "Concrete deadline",
        summary: "Target delivery date for initial concepts and final artwork is missing.",
        priority: "Blocker",
        prompt: "When do you need the first concepts and final files?",
        optionA: "Concepts in 5 days, final files in 10–14 days",
        optionB: "Rush delivery inside 3–4 days (tight review turnaround)",
        satisfiedBy: /\b(deadline|launch|due|deliver|by\s+\w+\s+\d|\d+\s*(?:day|week|month))\b/i,
      },
    ],
  },
  {
    id: "mobile",
    label: "Mobile App",
    shortLabel: "Mobile App",
    gaps: [
      {
        id: "mobile_platforms",
        slot: "deliverable",
        label: "Target platforms (iOS / Android)",
        summary: "Unclear whether this targets iOS only, Android only, or both platforms.",
        priority: "Blocker",
        prompt: "Which mobile platforms are in scope for v1?",
        optionA: "Single platform first (Android OR iOS — fastest launch)",
        optionB: "Cross-platform iOS + Android build (adds QA on both OSes)",
        satisfiedBy: /\b(ios|android|cross-platform|flutter|react native|swift|kotlin|both platforms|app store|play store)\b/i,
      },
      {
        id: "mobile_backend",
        slot: "feature",
        label: "Auth, backend & offline sync",
        summary: "User login, backend APIs, push notifications, or offline requirements are missing.",
        priority: "Blocker",
        prompt: "Does the app need login/accounts and a backend API, or only local/static screens?",
        optionA: "UI screens / local storage only (no backend auth or push)",
        optionB: "Auth + backend API + push notifications (adds backend scope)",
        satisfiedBy: /\b(login|auth|firebase|supabase|backend|api|offline|push|notification|database)\b/i,
      },
      {
        id: "mobile_store",
        slot: "responsibility",
        label: "App Store / Play Store submission",
        summary: "Unclear who owns developer accounts, store assets, and review compliance.",
        priority: "High",
        prompt: "Who handles Play Store / App Store developer accounts and release submission?",
        optionA: "Client owns accounts & submits the build we hand off",
        optionB: "Builder handles store setup, screenshots & review fixes",
        satisfiedBy: /\b(play store|app store|testflight|developer account|submit|publish|release|signing)\b/i,
      },
      {
        id: "mobile_deadline",
        slot: "date",
        label: "Concrete deadline",
        summary: "Target beta/store-launch date (accounting for review time) is missing.",
        priority: "Blocker",
        prompt: "What is your target beta test and store launch date?",
        optionA: "TestFlight/APK beta in 3–4 weeks (buffer for store review)",
        optionB: "Hard external launch date (freeze scope immediately)",
        satisfiedBy: /\b(deadline|launch|due|deliver|beta|by\s+\w+\s+\d|\d+\s*(?:day|week|month))\b/i,
      },
    ],
  },
  {
    id: "copywriting",
    label: "Content & Copywriting",
    shortLabel: "Copywriting",
    gaps: [
      {
        id: "copy_length",
        slot: "feature",
        label: "Word count & piece count",
        summary: "Exact number of pages/articles and target word count per piece are omitted.",
        priority: "Blocker",
        prompt: "How many pieces and roughly how many words per piece do you need?",
        optionA: "Fixed short pack (e.g., 1 landing page, ~600–800 words)",
        optionB: "Multi-page / blog bundle with itemized word counts upfront",
        satisfiedBy: /\b(\d+\s*(?:word|words|page|pages|article|articles|post|posts|email|emails)|word count)\b/i,
      },
      {
        id: "copy_voice",
        slot: "constraint",
        label: "Audience, tone & SEO keywords",
        summary: "Target reader, brand voice guidelines, or SEO keyword list are missing.",
        priority: "High",
        prompt: "Who is the target audience and will you supply tone/SEO guidelines?",
        optionA: "Client sends 2 sample pieces + target keyword list before writing",
        optionB: "Writer performs keyword & voice discovery (adds research scope)",
        satisfiedBy: /\b(audience|tone|voice|seo|keyword|brand guide|persona|style guide)\b/i,
      },
      {
        id: "copy_revisions",
        slot: "definition_of_done",
        label: "Revisions & delivery format",
        summary: "Included edit rounds and final format (Google Doc, CMS paste, Markdown) are unset.",
        priority: "High",
        prompt: "How many revision rounds and what delivery format count as done?",
        optionA: "Google Doc delivery + 2 rounds of edits",
        optionB: "Direct upload & formatting inside client CMS + extra QA",
        satisfiedBy: /\b(revision|round|edit|google doc|markdown|cms|notion|done|final draft)\b/i,
      },
      {
        id: "copy_deadline",
        slot: "date",
        label: "Concrete deadline",
        summary: "Draft review and final publication dates are not specified.",
        priority: "Blocker",
        prompt: "When do you need the first draft and final approved copy?",
        optionA: "First draft in 5 business days, final in 10 days",
        optionB: "Urgent 48-hour draft turnaround (single piece only)",
        satisfiedBy: /\b(deadline|launch|due|deliver|by\s+\w+\s+\d|\d+\s*(?:day|week|month))\b/i,
      },
    ],
  },
  {
    id: "video",
    label: "Video Editing",
    shortLabel: "Video Edit",
    gaps: [
      {
        id: "video_length",
        slot: "feature",
        label: "Runtime & aspect ratios",
        summary: "Final duration, number of deliverables, and ratios (16:9 / 9:16 / 1:1) are missing.",
        priority: "Blocker",
        prompt: "What is the target runtime and which aspect ratios do you need?",
        optionA: "1 primary cut in a single ratio (e.g., 16:9 OR 9:16)",
        optionB: "Main cut + vertical social cutdowns (9:16, 1:1 — separate exports)",
        satisfiedBy: /\b(\d+\s*(?:min|mins|minute|minutes|sec|secs|second|seconds|reel|reels|short|shorts)|16:9|9:16|1:1|vertical|landscape|youtube|tiktok)\b/i,
      },
      {
        id: "video_assets",
        slot: "responsibility",
        label: "Raw footage, music & captions",
        summary: "Unclear who provides raw footage, licensed music, voiceover, or burned-in captions.",
        priority: "High",
        prompt: "Who supplies raw footage, licensed music, voiceover, and subtitles?",
        optionA: "Client uploads organized raw footage + script/VO before edit starts",
        optionB: "Editor sources stock clips, licensed music & generates captions",
        satisfiedBy: /\b(raw footage|footage|music|voiceover|caption|subtitle|script|stock|b-roll|drive link)\b/i,
      },
      {
        id: "video_handoff",
        slot: "definition_of_done",
        label: "Resolution, codec & revisions",
        summary: "Export spec (1080p/4K), project-file handoff, and revision rounds are missing.",
        priority: "High",
        prompt: "What export resolution counts as final, and are source project files expected?",
        optionA: "Final 1080p/4K MP4 only + 2 timestamped revision rounds",
        optionB: "Include editable Premiere/Resolve/After Effects project archive",
        satisfiedBy: /\b(1080p|4k|mp4|mov|prores|project file|premiere|resolve|after effects|revision|round)\b/i,
      },
      {
        id: "video_deadline",
        slot: "date",
        label: "Concrete deadline",
        summary: "First-cut preview date and final publish deadline are omitted.",
        priority: "Blocker",
        prompt: "When do you need the rough cut and final export?",
        optionA: "Rough cut in 4–5 days, final export after feedback within 7–10 days",
        optionB: "Rush 48-hour edit (requires final footage on hour 1)",
        satisfiedBy: /\b(deadline|launch|due|deliver|publish|by\s+\w+\s+\d|\d+\s*(?:day|week|month))\b/i,
      },
    ],
  },
];

export function getDomainPack(id: DomainPackId = "general"): DomainPack {
  return DOMAIN_PACKS.find((p) => p.id === id) ?? DOMAIN_PACKS[0]!;
}

export function getGapDefsForDomain(id: DomainPackId = "general"): readonly RequiredGapDef[] {
  return getDomainPack(id).gaps;
}
