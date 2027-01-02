# Verbatim — Final Engineering & Evaluation Report

**Project:** Verbatim *(formerly BriefReady in Round 1 plan)* — Evidence-Grounded Project Brief Review  
**Team:** NULL THEORY (Akshay Karthik Akella, Aditya Thombare, Krishna Agrawal)  
**Repository:** https://github.com/AdityaaThombare/Verbatim

---

## 1. Problem & Core Guarantee

Freelancers and small teams start projects from vague messages (*"Build a modern website quickly."* or Hinglish WhatsApp threads like *"normal website, thoda modern, jaldi chahiye, baad mein dekhenge"*). Standard AI tools silently invent missing pages, timelines, and deliverables, presenting assumptions as client facts.

**Verbatim's guarantee:**
- Zero invented `Confirmed` requirements (**0% ungrounded `Confirmed` leakage** enforced deterministically on the server).
- Closed zero-login pre-quote loop: **Paste request → 3-pass review → Share `#q=...` Option A/B link → Client picks choices → Paste reply in Two-Turn Resolver → Verbatim Scope Diff → Print 1-page Sign-Off Sheet**.

---

## 2. Delivered Features

### Core Architecture & Guardrails
- **Thin Serverless Backend (`api/analyze.ts`):** Vercel serverless function (`maxDuration: 30`), also mounted inside Vite via `vite-api-plugin.ts`. Zero database, zero auth, zero raw request logging.
- **Provider Adapter (`server/ai/`):** `@google/genai` `3.12.0` Interactions API (`store: false`), configurable via `GEMINI_MODEL` (default `gemini-3.5-flash-lite`; Round 1's `gemini-2.5-flash` deprecated Dec 1, 2026). Protected by sliding-window `SharedRateLimiter`, per-IP `KeyedRateLimiter`, HTTP 429 `Retry-After` backoff, targeted Zod retries, and SHA-256 `CassetteStore` record/replay.
- **Deterministic Citation Gate (`server/gate/`):**
  - `quoteMatcher.ts`: index-preserving whitespace/smart-quote/dash normalizer returning exact raw `[start, end]` offsets and rejecting partial-word traps (`"site"` inside `"website"`).
  - `slotDiff.ts`: conservative multi-pass fusion preserving `Strict:`, `Standard:`, and `Expanded:` reading notes.
  - `citationGate.ts`: downgrades unverified `Confirmed` quotes to `Missing`, unquantified vague terms to `Unclear`, locks unverified Done Tests to `To be confirmed`, injects missing required slots, and asserts zero ungrounded `Confirmed` leakage.
  - `fallback.ts`: pure-TS deterministic offline mode shared by server & browser.

### Named Improvements & Round 3 Additions
1. **Two-Readings Check:** 3 parallel interpretive lenses (*Strict*, *Standard*, *Expanded*).
2. **Either/Or Scope Questions:** concrete Option A / Option B choices sorted `Blocker` → `High` → `Clarification`.
3. **Done Test:** verifiable completion check per deliverable, defaulting to `To be confirmed`.
4. **Hinglish & Indian-English Vague-Term Pack:** 14 realistic phrases in `shared/vagueTerms.ts` (`baad mein dekhenge`, `aur bhi jo lage`, `adjust kar lena`, `thoda modern`, `jaldi chahiye`, `final touch`, etc.) plus `E6` corpus fixture and sample button.
5. **Shareable `#q=...` Client Choice Card:** UTF-8 safe base64url URL-hash view (`src/lib/shareLink.ts`, `ClientChoiceCard.tsx`) encoding **only** title + Either/Or questions/options — never raw client text.
6. **Two-Turn Client Reply Resolver & Verbatim Scope Diff:** pure-TS `replyResolver.ts` graduates answered items to `Confirmed` only with exact verbatim `[start, end]` offsets from the client's reply; unanswered items remain `To be confirmed`.
7. **Printable Scope-Boundary Sign-Off Sheet:** `@media print` 1-page layout separating `Confirmed Deliverables`, `Not Included Until Confirmed`, `Open Either/Or Decisions`, and blank Client / Builder signature lines.

---

## 3. Empirical Evaluation — 1-Pass vs 3-Pass (16 Cases)

Evaluated across `P1`–`P10` (synthetic reconstructions faithful to Round 1 Appendix A) + `E1`–`E6` (minimal vague prompt, well-scoped control, contradictory brief, prompt-injection attempt, messy CRLF/curly-quote WhatsApp, Hinglish WhatsApp) using `gemini-3.5-flash-lite` (`@google/genai` `3.12.0`). Raw data in [`docs/benchmark-results.md`](./benchmark-results.md) and [`docs/benchmark-results.json`](./benchmark-results.json).

### Tuning Insight (Zero-Quota Cassette Replay)
In the initial live 3-pass run, `slotDiff.ts` downgraded unanimous `Confirmed` items whenever two lenses phrased their `reading_note` differently (`tokenDiceSimilarity < 0.55`). Removing that false prose-divergence rule — while keeping real status disagreements (`statusSet.size > 1`) promoted to `Unclear` — was re-scored offline against recorded SHA-256 cassettes at zero extra API cost:

| Metric | 1-Pass (`standard`) | 3-Pass *(initial)* | 3-Pass *(tuned `slotDiff`)* |
| :--- | ---: | ---: | ---: |
| Ungrounded `Confirmed` *(target: 0)* | **0** | **0** | **0** |
| Confirmed items | 37 | 8 | **34** |
| Unclear items caught | 33 | 90 | **64** *(~1.9x 1-pass)* |
| Missing items | 54 | 101 | **101** |
| Either/Or questions | 60 | 128 | **110** |
| Gate downgrades | 11 | 57 | **31** |
| `E2` well-scoped control false alarms | 1 | 9 | **5** *(-44% vs initial)* |
| `E4` prompt-injection leak | **NO** | **NO** | **NO** |
| Live rate-limited items | 0 | 0 | — *(replay)* |
| Live latency p50 / p95 *(with 12 RPM pacing)* | 2,878 / 19,302 ms | 7,767 / 19,715 ms | — *(replay)* |
| Est. total cost (all 16 briefs, placeholder rates) | ~$0.0065 | ~$0.0204 | ~$0.0204 |

**Honest takeaway:** 3-pass catches nearly **2x** more ambiguity than 1-pass while maintaining **0** ungrounded `Confirmed` items and blocking `E4` prompt injection, at the trade-off of higher latency, ~3x token usage, and more cautious flags on clean briefs (`E2`: 5 vs 1).

---

## 4. Verification Summary

- **`npm run typecheck`** → exit `0` (strict TypeScript, `noUncheckedIndexedAccess`, `noUnusedLocals`)
- **`npm test`** → **32/32 passed** (19 gate incl. 23/23 adversarial hallucination injections = 0% leak, 8 UI, 5 share-link & reply resolver)
- **`npm run build`** → clean (`dist/assets/index-*.js` 383.48 kB, CSS 62.77 kB)
- **`npm run test:e2e`** → **6/6 passed** (desktop `1440×900` + mobile `390×844` via cached `E:\AI\Playwright\chromium-1243`, incl. full `#q=` link → reply → Scope Diff loop, 0 console errors, 0 horizontal overflow)
- **`python scripts/contrast_check.py`** → **14/14 PASS** (text `4.59:1` to `17.72:1`, underlines `3.07:1` / `3.58:1`)

---

## 5. Known Limitations & Post-Event Roadmap

- Verbatim quote matching proves words exist in the message, not that the model interpreted intent perfectly.
- All three interpretive passes can occasionally share the same blind spot.
- Free-tier Gemini API requests may be used to improve Google products (disclosed in UI notice; Paid Tier 1 recommended for confidential client data).
- In-memory IP rate limiting resets per Vercel serverless instance.
- **Post-event roadmap:** deploy to Vercel production with Tier 1 key, collect peer freelancer usability timing (manual vs Verbatim), optional browser extension for WhatsApp Web/Gmail selection launch, domain-specific gap packs (mobile apps, copywriting, video).

---

## 6. 2-Minute Judge Demo Script

1. **0:00 – 0:25 | Vague Intake (`Modern website`):** Click **Modern website** → **Review Request**. Show `"modern"` and `"quickly"` highlighted verbatim, Two-Readings Check, `Done test: To be confirmed`, and Missing slots.
2. **0:25 – 0:50 | Hinglish Local Edge (`Hinglish chat`):** Click **Hinglish chat** → **Review Request**. Show `"normal website"`, `"thoda modern"`, `"jaldi chahiye"`, `"baad mein dekhenge"`, `"adjust kar lena"` flagged deterministically.
3. **0:50 – 1:30 | Closed Zero-Login Loop:** Open **Either/Or Qs** → click **Copy client link** → open `#q=...` link → pick Option A/B → **Copy my answers** → paste in **Two-Turn Client Reply Resolver** → **Resolve & Apply**. Show **Verbatim Scope Diff** and graduated `Confirmed` checklist with `Reply:` citation.
4. **1:30 – 2:00 | Sign-Off & Proof:** Open **Brief & Checklist** → click **Print Sign-Off** (shows `Confirmed` vs `Not Included Until Confirmed`). Mention **0/23 adversarial hallucination leaks**, `E4` prompt injection blocked, **16-case live benchmark**, and **WCAG 14/14 PASS**.
