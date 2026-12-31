# Disclosures — BriefReady

This file documents external AI APIs, model updates, open-source packages, reused/ported prior team code, test fixture provenance, and AI coding assistants used during development.

## 1. External AI API & Model Update

- **Provider / SDK:** Google Gemini Developer API via `@google/genai` (Interactions API, `store: false` for zero-retention privacy).
- **Model Change from Round 1 Plan:** The Round 1 plan named `gemini-2.5-flash`. As of December 1, 2026, `gemini-2.5-flash` is deprecated and automatically routes to **`gemini-3.5-flash-lite`**. BriefReady uses a thin provider adapter (`server/ai/provider.ts`) configured via `GEMINI_MODEL` defaulting to `gemini-3.5-flash-lite`.
- **Free-Tier Privacy Note:** On the Gemini API Free Tier, prompts/responses may be used to improve Google products. BriefReady advises users on screen to remove personal or confidential details before reviewing.

## 2. Reused & Ported Logic from Prior Team Projects

No secrets, environment files, or API keys were copied. The following modules/patterns from prior projects owned by team members were adapted into BriefReady:

- **`SkilloopPramana` (`Pramana` & `SkillLoop/evolution-agent`)**
  - `provider.ts` interface concepts (`ModelProvider`, `ModelResponse`, `ModelOutputError`, `ModelUnavailableError`) → `server/ai/provider.ts`.
  - `ollama.ts` multi-stage `extractJson()` recovery & Zod retry loop → `server/ai/provider.ts`.
  - `models.py` sliding-window `SharedRateLimiter`, HTTP 429 `Retry-After` backoff, and SHA-256 `CassetteStore` record/replay → `server/ai/rateLimiter.ts`, `server/ai/cassette.ts`, `server/ai/provider.ts`.
  - `repair.ts` / `parser.py` `UNTRUSTED_*_BEGIN/END` prompt-injection delimiter pattern and verbatim-quote rule → `server/ai/prompts.ts`.
  - `binder.py` / `ranker.ts` NFKC normalization and token Dice similarity concepts (used for slot clustering only, never to bypass exact quote verification) → `server/gate/quoteMatcher.ts`.
  - `Workspace.tsx` keyboard-accessible `role="separator"` split-pane resize pattern → `src/App.tsx`.
- **`Custodian` (`SIH2026/Custodian`)**
  - `evidence/gate.py` deterministic post-inference gating pattern → `server/gate/citationGate.ts`.
  - `fusion/policy.py` conservative multi-pass disagreement policy (never silently invent a winner) → `server/gate/slotDiff.ts`.
  - `exports/service.py` OWASP CSV formula-injection neutralization (`escapeCsvValue`) → `src/lib/exports.ts`.
- **`uwb-trust` (`Code Apex 3.0`)**
  - `PositionEvidenceNotice.tsx` accessible `role="status"` verification notice pattern → `src/components/RequestPane.tsx`.
- **`AgentDB-DBMS` (`E:\ui's\AgentDB-DBMS`)**
  - Safe `try/catch` `localStorage` draft persistence pattern → `src/lib/storage.ts`.
- **`formant` (`E:\ui's\formant`)**
  - Self-hosted `Public Sans` font declaration and license (`src/styles/public-sans.css`, `src/styles/OFL.txt`, SIL OFL 1.1).
  - Accessibility utilities (`.skip-link`, `:focus-visible`, `prefers-reduced-motion`) → `src/styles/index.css`.
- **`gnnfest` (`TechFiesta'27`)**
  - `downloadText()` Blob export helper → `src/lib/exports.ts`.
- **`customs_clearance_engine`**
  - React class `ErrorBoundary` recovery pattern → `src/components/ErrorBoundary.tsx`.

## 3. Test Fixture Provenance

- `fixtures/corpus.ts` contains **synthetic reconstructions** (`P1`–`P10`) authored to faithfully match the anonymised summaries and verbatim key phrases recorded in Round 1 Appendix A, plus 5 synthetic edge cases (`E1`–`E5`: minimal vague prompt, well-scoped control, contradictory brief, prompt-injection attempt, and messy CRLF/curly-quote formatting). See `fixtures/README.md` for details.

## 4. Open-Source Dependencies

Runtime: `react`, `react-dom`, `zod`, `@google/genai`, `lucide-react`.  
Dev/Test: `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `@playwright/test`, `tsx`.  
Font: `Public Sans` (SIL Open Font License 1.1, see `src/styles/OFL.txt`).

## 5. AI Coding Assistants & Agent Orchestration

Development of this repository used **Google Antigravity** (parallel subagent orchestration across AI/Prompts, Backend/Gate, and Frontend/UI lanes, plus integration, testing, and documentation review). All generated code was verified with TypeScript strict checking (`npm run typecheck`), automated Vitest suites (`npm test`), production Vite builds (`npm run build`), and Playwright E2E checks (`npm run test:e2e`).
