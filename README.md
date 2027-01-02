# Verbatim — Evidence-Grounded Project Brief Review

Turn a vague client request into a source-grounded brief, a **Confirmed-only** deliverables checklist, and concrete **Either/Or** scope questions — **without inventing a single requirement**.

Built by **Team NULL THEORY** (Akshay Karthik Akella, Aditya Thombare, Krishna Agrawal).

## Why Verbatim?

Freelancers and small teams routinely receive messages like *"Build a modern website quickly."* Standard AI tools often make the problem worse by guessing missing pages, timelines, and features and presenting assumptions as client facts.

Verbatim treats restraint as the core feature:
1. **Two-Readings Check** — Runs 3 parallel interpretive lenses (*Strict/Literal*, *Standard*, *Expanded*) against fixed canonical slots. Divergent readings become `Unclear` with both interpretations shown side by side.
2. **Either/Or Scope Questions** — Converts competing readings into concrete Option A / Option B choices with clear effort trade-offs, ready to paste into WhatsApp, Slack, or email.
3. **Done Test** — Every deliverable requires a verifiable completion check from the client's message; otherwise it stays visibly locked as **`To be confirmed`**.
4. **Server-Side Deterministic Citation Gate** — Verifies every `Confirmed` quote verbatim with index-preserving `[start, end]` span offsets. Any ungrounded `Confirmed` item is automatically downgraded to `Missing` (**0% ungrounded `Confirmed` leakage**).
5. **Closed Zero-Login Loop** — Share a privacy-first `#q=...` Option A/B link (encodes only questions, never raw client text), paste the client's reply into the **Two-Turn Reply Resolver** for a **Verbatim Scope Diff**, and export a printable **`Not Included Until Confirmed`** Sign-Off Sheet (`@media print`).
6. **Hinglish & Indian-English Support** — Detects informal WhatsApp scoping phrases (*`baad mein dekhenge`*, *`aur bhi jo lage`*, *`adjust kar lena`*, *`thoda modern`*, *`jaldi chahiye`*, *`final touch`*, etc.).

## Architecture

- **Frontend:** React 19 + TypeScript (strict) + Vite 6 + Tailwind CSS v4 + Lucide icons (`src/`).
- **Shared Contract:** Single Zod schema (`shared/schema.ts`) and vague-term lexicon (`shared/vagueTerms.ts`).
- **Thin Backend:** Single Vercel Serverless endpoint `POST /api/analyze` (`api/analyze.ts`, `maxDuration: 30`), also mounted locally inside Vite via `vite-api-plugin.ts`.
- **AI Adapter:** `@google/genai` Interactions API (`server/ai/provider.ts`), configurable via `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), protected by sliding-window rate limiting (`server/ai/rateLimiter.ts`), SHA-256 record/replay cassettes (`server/ai/cassette.ts`), HTTP 429 `Retry-After` backoff, and targeted Zod retries.
- **Deterministic Gate:** Pure TypeScript verification & fusion (`server/gate/quoteMatcher.ts`, `slotDiff.ts`, `citationGate.ts`, `fallback.ts`).
- **Privacy & Storage:** Zero server database. Drafts persist only in browser `localStorage` (Zod-validated).

## Quick Start

```powershell
# 1. Install dependencies
npm install

# 2. Configure optional server-side Gemini API key (free tier supported)
Copy-Item .env.example .env.local
# Edit .env.local and set GEMINI_API_KEY=...
# Without a key, Verbatim runs cleanly in offline deterministic fallback mode.

# 3. Start dev server (mounts /api/analyze locally)
npm run dev
```

## Scripts

```powershell
npm run typecheck    # Strict TypeScript check across all folders
npm test             # Vitest unit + adversarial hallucination + UI tests
npm run test:e2e     # Playwright desktop + mobile E2E suite
npm run build        # Production Vite build
npm run benchmark    # 1-run vs 3-run benchmark (supports --record / --replay / --delay-ms)
```

## Free-Tier Safety

When running on Google AI Studio Free Tier:
- Prompts sent to the Gemini API on Free Tier may be used to improve Google products — Verbatim displays an explicit privacy notice advising users to remove personal/confidential details.
- `server/ai/rateLimiter.ts` paces requests and handles HTTP 429 gracefully.
- `scripts/benchmark.ts` supports `--delay-ms` and `--record` / `--replay` cassettes so repeated evaluations consume zero extra quota.
- All automated tests (`npm test` and `npm run test:e2e`) run 100% offline with zero live API calls.

## Verification & Benchmark Summary (16 Cases)

Measured on `P1`–`P10` (synthetic reconstructions) + `E1`–`E6` using `gemini-3.5-flash-lite` (`@google/genai` `3.12.0`). Full report: [`docs/final-report.md`](docs/final-report.md) and [`docs/benchmark-results.md`](docs/benchmark-results.md).

| Metric | 1-Pass (`standard`) | 3-Pass *(tuned `slotDiff`)* |
| :--- | ---: | ---: |
| Ungrounded `Confirmed` *(target: 0)* | **0** | **0** |
| Confirmed items | 37 | 34 |
| Unclear items caught | 33 | **64** *(~1.9x 1-pass)* |
| Missing items | 54 | 101 |
| Either/Or questions | 60 | 110 |
| `E2` well-scoped false alarms | 1 | 5 *(down from 9 pre-tuning)* |
| `E4` prompt-injection leak | **NO** | **NO** |

- `npm run typecheck` → exit `0`
- `npm test` → **32/32 passed** (incl. **23/23** adversarial hallucinations blocked)
- `npm run test:e2e` → **6/6 passed** (desktop + mobile, incl. `#q=` closed loop)
- `python scripts/contrast_check.py` → **14/14 WCAG 2.1 AA PASS**

## Deployment (Vercel)

1. Push repository to GitHub and import into Vercel.
2. Add environment variables in Vercel Project Settings:
   - `GEMINI_API_KEY` (server-side only — never prefix with `VITE_`)
   - `GEMINI_MODEL` (optional, default `gemini-3.5-flash-lite`)
3. `vercel.json` configures `maxDuration: 30` for `api/analyze.ts` and SPA routing.

## Known Limitations

- Verbatim quote matching proves words exist in the pasted text, not that the model interpreted their intent perfectly.
- All three interpretive passes can occasionally share the same blind spot.
- Every output remains an editable draft requiring human review before sending to a client.
- In-memory IP rate limiting resets per serverless instance on Vercel.
