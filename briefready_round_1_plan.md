# BriefReady — Round 1 Plan

**Problem Statement:** BriefReady — Project Brief Review  
**Team Name:** [Team Name]  
**Submission Stage:** Round 1 (The Plan)

---

## 1. Understanding of the Problem Statement

Freelancers and small teams rarely receive structured requirements. Most projects start as a short chat message or email—such as *"Build a modern website quickly"*—that leaves out page count, core functionality, content ownership, target deadlines, and what "done" looks like.

The problem statement is not asking for another AI writer that turns one vague sentence into a polished, multi-page proposal. Standard AI tools often make the core failure worse by silently inventing missing pages, timelines, and deliverables, presenting assumptions as client facts. When either a builder or an AI tool guesses silently, client and builder start with different expectations, causing rework, friction, and unpaid scope creep.

### How It Affects People (Industry Evidence)
* **Unbilled scope leakage:** Ignition's May 2025 survey of 273 agency leaders found 57% lose \$1,000–\$5,000 per month to unbilled work, 30% lose more than \$5,000 per month, and 78% rarely or only sometimes charge for out-of-scope tasks. *(Covers small agencies rather than solo freelancers alone.)*
* **Scope creep as the #1 challenge:** Moovila's 2025 *State of the Industry* report found scope creep is the most common project management challenge, cited by 58.7% of respondents (up from 46% in 2024).
* **Unpaid weekly labor:** The Accountancy Partnership's April 2026 survey of 1,060 UK freelancers and self-employed workers found 42% work 5 or more unpaid hours each week. *(Includes unpaid admin alongside unbilled revisions, not scope creep exclusively.)*
* **Platform-level confirmation:** Freelance marketplace **Workana** explicitly rejects client project postings when scope, deliverables, deadlines, or acceptance criteria are missing—confirming at the platform level that vague intake is an operational failure mode.
* **Scale of informal multi-client work:** Upwork's 2026 *Future Workforce Index* reports that 39% of U.S. workers freelance and 63% work across multiple clients simultaneously; Upwork's scope creep guidance directly cites undocumented decisions and differing readings of requirements as primary causes of disputes.
* **Historical baseline:** PMI's 2018 *Pulse of the Profession* reported scope creep in 52% of projects. *(Covers organisational projects broadly and is several years old; included only as a historical baseline.)*

### Primary Observational Research *(n = 10 Public Client Requests)*
To verify how often real inquiries omit critical scoping details—without relying solely on self-reported surveys—we audited **10 public freelance hiring posts** across web development (6 posts) and logo/brand design (4 posts) sampled from `r/forhire`, `r/DesignJobs`, and `Freelancer.com` (June–December 2026; all poster identifiers removed). Each post was scored strictly **Gap / Stated** against five concrete scoping signals *(full anonymised scoring log in Appendix A)*:

| Requirement / Ambiguity Signal | Observed Count | Share |
| :--- | :--- | :--- |
| **Missing concrete deadline** *(none stated, or only "quick turnaround")* | **9 / 10** | **90%** |
| **Missing content or asset ownership** *(unclear who supplies copy, images, or full assets)* | **8 / 10** | **80%** |
| **Missing explicit page, feature, or asset breakdown** *(unspecified counts or "etc.")* | **7 / 10** | **70%** |
| **Missing definition of "done" / acceptance criteria** *(no handoff format or verifiable test)* | **8 / 10** | **80%** |
| **Contains subjective or unbounded wording** *(e.g., "clean", "simple", "proper", "etc.")* | **10 / 10** | **100%** |

```mermaid
xychart-beta horizontal
    title "Scoping Gaps Across 10 Public Freelance Requests (Jun–Dec 2026)"
    x-axis ["Vague Wording", "No Concrete Deadline", "No Content Owner", "No Done Criteria", "No Page/Feature Split"]
    y-axis "Share of Posts (%)" 0 --> 100
    bar [100, 90, 80, 80, 70]
```

**Key observational findings & design synthesis:**
* **9 of 10 posts (90%)** exhibited **4 or more** of the 5 scoping gaps simultaneously. Even the most detailed post (a 1-month food truck website contract, P4) left feature scope ambiguous by mentioning online ordering, reservations, and tipping without confirming which were actually in scope.
* **Freelancers repeatedly had to ask basic scoping questions in comments and bids**—such as which specific landing page changes were expected, whether existing analytics or heatmaps would be provided, and whether copy and brand assets were already written.
* **Direct evidence of "two-readings" ambiguity:** One branding request (P10) wrote *"Website, jpegs for labels, etc."* without clarifying whether *"Website"* meant designing a full site or only exporting web-sized logo files, while a real estate landing page post (P6) requested *"some call-to-action button"* and *"quick turnaround"* without defining either.
* **Root failure mode:** The evidence shows that scope creep begins with **interpretation divergence, not bad intent**. BriefReady's job is not to lecture clients, but to surface exactly where two sides could read the same phrase differently before work begins—directly motivating our **Two-Readings Check** and **Either/Or Questions**.

### The Specific Part Our Team Intends to Solve
We focus strictly on the **pre-proposal intake and clarification gap**—the 15-minute window right after a single raw message arrives via chat or email, before any quote, contract, or project workspace exists. BriefReady converts that one message into a source-grounded audit, an editable brief built strictly from confirmed facts, and high-signal clarification questions—without inventing missing decisions.

---

## 2. Users Affected by the Problem

| User Group | Work Setting | How the Problem Affects Them | Core Need |
| :--- | :--- | :--- | :--- |
| **Solo Freelancers** (web, UI/UX, dev, content) | Inquiries arrive via WhatsApp, email, or DMs; they handle sales and build alone | Under-specify scope to avoid sounding difficult, then absorb unpaid revisions and unclear "done" criteria | A fast, source-backed scope check and 5–7 polite questions they can send before quoting |
| **Small Studios & Agencies** (2–10 people) | A founder or account lead takes the request and hands it off to a builder | Informal assumptions survive the handoff; builders implement features the client never confirmed | A shared written brief separating verified client words from open `To be confirmed` decisions |
| **Student & Early-Career Teams** | Informal campus, startup, or local business clients on fixed deadlines | Lack an instinct for what clients omit (copywriting, hosting, revisions, acceptance tests) | A structured gap check and testable deliverables checklist before coding starts |

---

## 3. Proposed Solution & Originality of Approach

**BriefReady** is a zero-login, single-screen web application that converts one pasted project request into an editable brief, a Confirmed-only deliverables checklist, and copy-ready client questions. Every confirmed requirement is anchored verbatim to the client's original text via clickable highlights; every unstated decision remains visibly locked as `To be confirmed`.

### Comparison with Existing Platforms & Similar Projects
Turning requests into briefs is not new. The comparison below is based on each product's published description (not hands-on testing).

| Alternative | What It Does | How BriefReady Differs |
| :--- | :--- | :--- |
| **ReqBrief** | AI interviews the client via a shared link and drafts a brief | Works directly from the messy message the builder already received |
| **BriefOps** | Client answers seven fixed questions to generate a brief | Generates questions strictly from the specific gaps and ambiguities in this request |
| **Briefance** | Extracts scope, timeline, budget range, and missing items from client emails | Refuses to propose timelines, budgets, or scope items the client never stated |
| **HoneyBook AI** | Drafts recaps and emails inside a paid client-management suite | Focused, zero-account pre-scoping utility with no CRM bloat |
| **Public BriefReady builds** *(baseline implementations)* | Three-way labels, quote checks, ranked questions, and basic checklists | Treats quote verification and gap lists as baseline safeguards and adds the three improvements below |

### What Makes Our Approach Different (The Three Named Improvements)
Most teams building for this brief will ask *"what is missing?"* BriefReady also asks: **"could this phrase be read two different ways?"**

1. **Two-Readings Check:** Rather than trusting a single AI pass, BriefReady analyses the pasted request in three parallel passes using distinct interpretive lenses (*Strict/Literal*, *Standard*, *Expanded*). Where the passes diverge on a canonical requirement slot, the point is marked `Unclear` and both competing readings are shown side by side.
2. **Either/Or Scope Questions:** Clients often ignore open-ended questions like *"What do you mean by modern?"* BriefReady turns competing readings into concrete **either/or choices**, stating what each option adds to the work (e.g., *Option A: clean 1-page static site — fastest delivery* vs. *Option B: multi-page custom layout with animations — adds design and build time*).
3. **Done Test:** Each extracted deliverable requires a verifiable completion condition the client can check (e.g., *"a visitor can submit the contact form and receive an email"*). If the request does not provide one, that deliverable's acceptance condition stays locked as `To be confirmed`.

**Honest grounding:** These ideas adapt proven research rather than claiming invention from scratch. *ClarifyGPT* demonstrated comparing multiple LLM outputs to detect ambiguity and generate clarifying questions in code generation, and testable completion conditions are standard acceptance criteria. Our original contribution is combining them into a single, zero-friction freelance intake workflow—and empirically measuring **1 analysis run vs. 3 parallel runs** on our anonymised test corpus to verify whether the extra passes catch real gaps without excessive false alarms.

---

## 4. Complete Product Workflow

Using the prompt's example (*"Build a modern website quickly."*), a user completes the entire flow in six steps on one split-screen workspace:

1. **Paste Raw Request:** The user pastes *"Build a modern website quickly."* into the left pane (which displays a brief privacy notice advising removal of sensitive personal details) and clicks **Review Request**.
2. **Parallel Extraction & Deterministic Verification:** The thin serverless endpoint (`POST /api/analyze`) runs three parallel structured extraction passes (*Strict/Literal*, *Standard*, *Expanded*) and executes server-side TypeScript verbatim quote matching (`[start, end]` offsets), vague-term detection, and canonical slot comparison.
3. **Inspect with Bidirectional Quote Highlights:** The left pane keeps the exact original text visible with inline highlights (`modern`, `quickly`). The right pane groups extracted items under **Confirmed**, **Unclear**, and **Missing**:
   * **Confirmed:** `"website"` (verified verbatim quote; deliverable's **Done test** locked as `To be confirmed`).
   * **Unclear:** `"modern"` and `"quickly"` — each showing its competing readings from the Two-Readings Check.
   * **Missing:** Page count, core features, content ownership, target launch date, and acceptance criteria.
   * Clicking any card highlights and scrolls to the exact cited phrase on the left; clicking a highlighted phrase jumps directly to its card on the right.
4. **Human Review & Inline Edits:** The user edits any wording, manually promotes or demotes a label, or adds a custom requirement. No label is treated as final without human review.
5. **Generate Locked Draft Brief & Checklist:** BriefReady updates the **Draft Brief** and **Deliverables Checklist** live using `Confirmed` points only. Every unresolved field and untested deliverable explicitly displays `To be confirmed`.
6. **Copy Brief & Either/Or Client Message:** With one click, the user copies either the editable Markdown/plain-text brief or the prioritised **Either/Or Questions** list and pastes it straight into WhatsApp, Slack, or email.

```mermaid
flowchart LR
    S1["1. Paste Request<br/>'Build a modern<br/>website quickly.'"] --> S2["2. 3 Parallel Passes<br/>+ Server-Side TS Gate"]
    S2 --> S3{"3. Slot Triage"}
    S3 -->|"Exact quote,<br/>passes agree"| C["Confirmed<br/>'website'<br/>(Done Test: TBC)"]
    S3 -->|"Vague term or<br/>readings diverge"| U["Unclear<br/>'modern' · 'quickly'<br/>(2 competing readings)"]
    S3 -->|"Not stated or<br/>ungrounded quote"| M["Missing<br/>Pages, content owner,<br/>deadline, acceptance"]
    C --> S4["4. Human Review<br/>Bidirectional highlights<br/>+ inline status edits"]
    U --> S4
    M --> S4
    S4 --> S5["5. Copy & Send<br/>• Brief & Checklist (Confirmed only)<br/>• Open slots locked 'To be confirmed'<br/>• Prioritised Either/Or Questions"]
```

---

## 5. Main Features & Scope Boundaries

### Core Must-Have Features (Baseline Safeguards)
* Side-by-side workspace displaying the verbatim original request alongside the structured review.
* Extraction of explicit deliverables, features, constraints, dates, and responsibilities.
* Three-state triage (**Confirmed**, **Unclear**, **Missing**) with verbatim phrase citations for Confirmed and Unclear items.
* **Bidirectional click-to-highlight** linking review items and questions directly to exact character spans in the original text.
* Server-side deterministic verbatim quote verifier (auto-downgrades any unquoted `Confirmed` item to `Missing`) and deterministic vague-term + required-field gap checker.
* Editable brief and Confirmed-only deliverables checklist locking unresolved slots as `To be confirmed`.
* One-click copy exports (plain text and Markdown) for the brief, checklist, and client questions.

### The Three Named Improvements (Tracked in Rounds 2 & 3)
1. **Two-Readings Check** (3 parallel interpretive passes with slot-level disagreement surfacing).
2. **Either/Or Scope-Impact Questions** (prioritised options showing effort/scope trade-offs).
3. **Done Test** (verifiable completion condition per deliverable, defaulting to `To be confirmed`).

### Explicitly Out of Scope (Feasibility Guardrails)
* User accounts, authentication, or cloud databases.
* Third-party integrations (Gmail, Slack, WhatsApp, CRM, or payment tools).
* File/PDF attachments, multi-user real-time collaboration, or automated pricing/budget generation.

---

## 6. Technology Stack, Architecture & Technical Challenges

### Proposed Stack & Selection Rationale

| Layer | Planned Choice | Why We Selected It |
| :--- | :--- | :--- |
| **Front End** | **React + TypeScript + Vite + Tailwind CSS + `shadcn/ui`** | Fast client-side state updates for inline brief editing, shared Zod/TypeScript types, accessible WCAG 2.1 AA components out of the box, and clean character-offset span highlighting. |
| **Back End** | **Single Thin Serverless Endpoint (`POST /api/analyze`, TypeScript + Zod)** | ~150 lines of server code in the same repository; zero CORS friction, shared schema validation, API key isolation, and configured `maxDuration` + per-pass abort timeouts. |
| **AI Model** | **Gemini 2.5 Flash** via Structured JSON Outputs (behind a thin provider adapter) | Low latency and strong JSON schema adherence at low cost; a thin adapter lets us swap providers server-side without redeploying the frontend. |
| **Deterministic Engine & Testing** | **Plain TypeScript + Zod Retry + Vitest** | Handles whitespace-normalized verbatim quote matching (`normalizeWhitespace + includes()`), `[start, end]` span mapping, vague-term lexicon checks, and canonical slot comparison—backed by automated Vitest unit tests. |
| **Storage & Hosting** | **Zero Server Database** (`localStorage` for in-progress browser drafts only); hosted on **Vercel** | Matches the zero-integration requirement, enforces zero-retention privacy for confidential client messages, and ensures fast public deployment for judges. |

### Why a Thin Backend (Not Backendless) & Storage Comparison
Going fully backendless (calling the LLM directly from the browser) fails on three engineering counts:
1. **API key exposure:** Calling the LLM from the client exposes the API key in browser devtools.
2. **The guardrail is the product:** Running the Deterministic Citation Gate server-side ensures the anti-hallucination validator cannot be bypassed or edited in devtools.
3. **Prompt & schema isolation:** Keeping extraction prompts and schemas on the server keeps them out of the client bundle and lets us swap models without touching the frontend.

At the same time, the backend stays deliberately minimal—**one route handler (`POST /api/analyze`, ~150 lines)** with no database, auth, sessions, or queues. We also evaluated a dedicated Python micro-API before locking in our stack:

| Architectural Factor | Vercel Serverless (TypeScript + Zod) *(Selected)* | Dedicated Micro-API (FastAPI + Pydantic) *(Considered)* |
| :--- | :--- | :--- |
| **Schema & Type Safety** | Single shared `shared/schema.ts` (Zod) imported by frontend, API, and deterministic gate—zero cross-language schema drift. | Strong Python validation via Pydantic, but requires maintaining parallel TypeScript types on the frontend. |
| **3 Parallel LLM Calls & Timeouts** | Runs via `Promise.all` with `maxDuration: 30` in `vercel.json` and an 8–10s per-pass abort timeout to trigger graceful fallback cleanly before any gateway 504. | Full process-level control over timeouts, but free-tier container hosts (Render/Railway) sleep after inactivity, introducing 15–30s cold starts during live demos. |
| **Deployment & Testing** | Single repository, single Vercel URL, zero CORS setup, and unified `vitest` + `npm run build` verification. | Requires dual hosting, CORS configuration, and separate Python/Node test runners. |

**Why Zero Server Storage (`localStorage` Only):** Persistence is the one place where going backendless genuinely wins. Adding PostgreSQL, MongoDB, or Supabase would introduce authentication, schema migrations, and data-retention liability for private client emails with zero benefit to the single-request workflow. Keeping processing strictly stateless in memory—and persisting only active drafts in browser `localStorage` (validated with Zod on load so stale drafts never crash the UI)—turns "no database" into an intentional **zero-retention privacy architecture**.

### Most Technically Challenging Part & Architectural Solution
**The Core Challenge:** Preventing two opposite failure modes at once—*(a) silent AI hallucination*, where the model invents or over-confirms unstated scope, and *(b) noisy false alarms in our 3-run Two-Readings Check*, where naive multi-run prompting either agrees identically (at temperature 0), produces meaningless wording differences (at high temperature), or triples response latency.

**How Our Architecture Solves It:**
1. **Parallel Structured Passes with Fixed Lenses (`Promise.all`) & Zod Retry:** All three calls execute concurrently so total wait time stays close to a single API call (target: under 3 seconds). Rather than relying on high randomness, we run low-temperature (`0.2`) calls against **fixed canonical slots** (`deliverable`, `feature`, `constraint`, `date`, `responsibility`, `definition_of_done`) using three controlled interpretive prompts: *Strict/Literal*, *Standard*, and *Expanded*. Each response is validated with Zod; if a pass returns malformed JSON, up to **2 targeted retries** feed the Zod validation error back to the model.
2. **Deterministic Citation Verification Gate (Pure Server-Side TS):** Before results reach the UI, plain TypeScript runs whitespace-normalized verbatim matching (`normalizeWhitespace + includes()`) against the raw input to avoid false rejections from line breaks or extra spaces, and maps exact `[start, end]` character offsets. Any `Confirmed` item without an exact match is **automatically downgraded to `Missing`**, and any `Confirmed` item quoting an unquantified vague term (*"quickly", "modern"*) is downgraded to `Unclear`.
3. **Slot-Level Diff & Graceful Fallback:** Canonical slots where the *Strict* and *Expanded* passes diverge are merged deterministically into `Unclear` items carrying both readings (feeding Either/Or question generation). If the AI API times out or fails retries, the UI keeps the user's pasted text intact and falls back to the client-side vague-term highlighter and fixed gap checklist.

```mermaid
flowchart TB
    U["User Pastes Raw Client Request<br/>(React + TypeScript + Vite + shadcn/ui)"] --> API["Thin Serverless Endpoint: POST /api/analyze<br/>(~150 lines TS + Zod · API Key Isolation · Rate Limit)"]

    subgraph PARALLEL ["Parallel Structured Extraction (Promise.all · Temp 0.2 · Max 2 Zod Retries)"]
        direction LR
        P1["Pass 1: Strict / Literal<br/>(Gemini 2.5 Flash JSON)"]
        P2["Pass 2: Standard<br/>(Gemini 2.5 Flash JSON)"]
        P3["Pass 3: Expanded<br/>(Gemini 2.5 Flash JSON)"]
    end

    API --> PARALLEL

    subgraph GATE ["Server-Side Deterministic Verification Layer (Pure TS — No LLM)"]
        direction TB
        Q["1. Verbatim Quote Gate<br/>normalizeWhitespace + [start, end] spans;<br/>No exact match → Downgrade to Missing"]
        V["2. Vague-Term & Fixed Gap Linter<br/>Unquantified vague quote → Downgrade to Unclear;<br/>Flag missing required fields"]
        D["3. Canonical Slot Diff & Done Test Check<br/>Strict vs. Expanded diverge → Unclear (2 readings);<br/>Untested deliverable → Done Test locked 'To be confirmed'"]
        Q --> V --> D
    end

    PARALLEL --> GATE

    API -. "API Timeout / Invalid JSON" .-> FB["Graceful Fallback<br/>Preserve raw text + Client-side vague-term<br/>highlighter & fixed gap checklist"]

    GATE --> UI["Split-Pane Review Workspace<br/>• Bidirectional Click-to-Highlight<br/>• Editable Brief & Confirmed-Only Checklist<br/>• Prioritised Either/Or Questions (1-Click Copy)"]
    FB --> UI
```

### Core JSON Output Contract
```json
{
  "items": [
    {
      "id": "item_1",
      "slot": "deliverable | feature | constraint | date | responsibility | definition_of_done",
      "summary": "Build a modern website",
      "status": "Confirmed | Unclear | Missing",
      "source_quote": "modern website",
      "span": { "start": 8, "end": 22 },
      "readings": [
        "Strict: clean 1-page static site with standard layout",
        "Expanded: multi-page custom-designed site with animations and CMS"
      ],
      "done_test": "To be confirmed"
    }
  ],
  "either_or_questions": [
    {
      "id": "q_1",
      "priority": "Blocker | High | Clarification",
      "linked_item_id": "item_1",
      "prompt": "For a 'modern website', which direction fits your goal?",
      "option_a": "Clean 1-page site (fastest turnaround, no CMS)",
      "option_b": "Multi-page custom layout with animations (adds design and build scope)"
    }
  ]
}
```

### Responsible Design, Privacy, Security & Integrity
* **Privacy:** Zero server-side storage; pasted requests are discarded immediately after processing. A clear on-screen notice tells users text is sent to an external AI provider and advises removing personal or confidential details.
* **Security:** Server-side API key isolation, input length and request rate limits, strict prompt-injection delimiters treating pasted text strictly as data, and XSS-safe React JSON rendering.
* **Human Oversight & Known Limits:** Quote matching proves words exist in the message, not that the AI interpreted them accurately, and three matching readings can still share the same blind spot. Every output remains an editable draft and nothing is sent automatically.
* **Fairness:** No scoring or ranking of clients and no automated accept/reject project decisions—BriefReady surfaces ambiguity neutrally for human review.
* **Accessibility & Disclosure:** Built with `shadcn/ui` targeting WCAG 2.1 AA—status labels combine text, icons, and high-contrast colour with full keyboard navigation. A root `DISCLOSURES.md` will document all APIs, open-source packages, and AI development tools used.

---

## 7. Team Member Responsibilities

Every team member owns a distinct technical subsystem with clear commit and testing boundaries. Cross-cutting tasks (the 10-post observational audit, peer usability testing, final presentation, and `DISCLOSURES.md`) are shared, with each engineer documenting their own module.

| Team Member | Technical Role | Round 1 Ownership | Round 2 & Round 3 Ownership |
| :--- | :--- | :--- | :--- |
| **[Member 1 Name]** | **AI & Prompt Systems Engineer** | 3-lens extraction design (*Strict / Standard / Expanded*), structured JSON schema, prompt-injection boundaries, evaluation plan | Gemini 2.5 Flash provider adapter, parallel `Promise.all` structured-output prompts, Zod retry loop, **Either/Or question** & **Done Test** generation, token/latency profiling, and automated **1-run vs. 3-run benchmark script** (P1–P10 + 5 edge cases) |
| **[Member 2 Name]** | **Backend & Verification Systems Engineer** | Thin serverless architecture (`POST /api/analyze`), deterministic quote-gate algorithm, canonical slot-diff spec, security & API fallback design | Vercel Serverless endpoint (API key isolation, rate/length limits, timeouts), **Deterministic Citation Gate** (whitespace-normalized verbatim `[start, end]` span matching & auto-downgrading), vague-term lexicon, fixed gap checker, slot-diff merger, fallback handler, and Vitest unit tests (synthetic hallucination injection proving 0% leak rate) |
| **[Member 3 Name]** | **Frontend & Interactive Systems Engineer** | Split-pane UX workflow, character-offset highlight architecture, client state model, WCAG 2.1 AA accessibility plan | React + TypeScript + Vite + `shadcn/ui` interface, **bidirectional click-to-highlight** text renderer, inline brief & Confirmed-only checklist editor (`To be confirmed` locks), Zod-validated `localStorage` draft persistence, 1-click plain-text/Markdown copy exports, keyboard navigation, and Vercel deployment |

---

## 8. Development Plan Across All Three Rounds

| Round | Focus & Key Milestones | Exit Criteria ("Done When") |
| :--- | :--- | :--- |
| **Round 1: The Plan** | Completed 10-post public observational audit (preserving anonymised posts P1–P10 as the initial Round 2 test corpus), competitive differentiation, 3-run architecture, JSON contract, risk mitigation, and formal definition of the 3 named improvements. | Complete Round 1 PDF submitted; zero application code written prior to the official build window (Rule #1). |
| **Round 2: The Build** | **M1:** Split-pane UI (`shadcn/ui`), paste input, fixed gap checklist. **M2:** Thin serverless endpoint (`POST /api/analyze`), structured AI extraction with Zod retry, server-side deterministic verbatim quote check, and bidirectional click-to-highlight. **M3:** Deliver all **3 named improvements** (parallel 3-run Two-Readings check, Either/Or questions, Done Test) plus editable brief, Confirmed-only checklist, and copy exports. **M4:** End-to-end testing across the P1–P10 anonymised corpus and initial peer usability feedback. | Core workflow runs live on a deployed URL; public repo shows clean build-window commit history; 0 unsupported items appear as `Confirmed`; initial user feedback logged. |
| **Round 3: The Finish** | **Benchmarking:** Formal **1-run vs. 3-run evaluation** across 15 realistic requests (P1–P10 plus 5 detailed/contradictory edge cases) logging gaps found, false-alarm rate, latency, and API cost. **Hardening:** Refine prompt/lexicon from Round 2 feedback, harden API fallback states, complete WCAG 2.1 AA keyboard/contrast pass. **Documentation:** Final report, known limitations, roadmap, and `DISCLOSURES.md`. | Production-ready deployed app, verified 0% ungrounded `Confirmed` leak rate, benchmark evidence table, and complete final submission package delivered. |

**Primary Technical Risk & Mitigation:** External AI API outage, timeout, or malformed JSON. Mitigation: per-pass abort timeouts and Zod schema validation with up to 2 targeted retries on `POST /api/analyze`, preserving the pasted request in the UI and automatically falling back to the deterministic vague-term highlighter and fixed gap checklist.

---

## 9. Expected Impact

BriefReady aims to cut pre-project guesswork before quoting so freelancers and small teams enter work with aligned expectations and less unpaid rework. **Honest framing:** the expected impact is reduced ambiguity and clearer pre-project communication—not guaranteed project success. We will evaluate real impact during Rounds 2 and 3 using four concrete metrics:

1. **Pre-Scoping Speed:** Time required to produce a brief and client question list manually vs. with BriefReady (target: reduce a 25–30 minute task to under 3 minutes).
2. **Zero Unsupported Scope Leakage:** Count of `Confirmed` items lacking a verbatim quote in the original request (**target: 0**).
3. **Three-Run Value vs. Noise:** Direct comparison of **1 run vs. 3 parallel runs** across our 15-request test suite (P1–P10 plus 5 edge cases) measuring *(a)* genuine ambiguities caught and *(b)* false-alarm rate.
4. **Operational Practicality:** Measured end-to-end response latency (target: under 3 seconds) and per-request API token cost to verify sustainability for solo freelancers.

---

## 10. Future Scope After the Event

To keep the hackathon build tight and reliable, we intentionally defer the following extensions to post-event versions:

* **Two-Turn Client Reply Resolution & Scope Diff:** Let users paste the client's reply to the Either/Or questions so answered slots automatically graduate from `To be confirmed` to `Confirmed` and produce a clean *Original vs. Clarified* diff for sign-off.
* **Domain-Specific Gap Packs:** Selectable missing-decision checklists tailored to distinct freelance categories (web development, mobile apps, UI/UX branding, copywriting, and video editing).
* **Multilingual & Mixed-Language Chat Support:** Expand the vague-term lexicon and extraction prompts to handle informal regional and mixed-language chat messages (e.g., Hinglish WhatsApp threads).
* **Client-Ready Sign-Off Exports:** One-click branded PDF export combining the Confirmed deliverables, Done Tests, and an explicit *"Not Included Until Confirmed"* scope boundary section.
* **Privacy-Preserving Browser Extension:** Right-click a selected email or WhatsApp Web message to launch BriefReady directly with the text pre-filled—maintaining zero server storage.

---

## 11. Complete Team and Participant Details

| Field | Details |
| :--- | :--- |
| **Team Name** | [Team Name] |
| **Institution / Organisation** | [College / Organisation Name, City] |
| **Project Title** | BriefReady — Evidence-Grounded Project Brief Reviewer |
| **Planned Repository URL** | [GitHub URL — to be created during official build window] |

### Participant Roster

| # | Full Name | Technical Role | Email Address | GitHub / Portfolio | Individual R1 Contribution |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | [Member 1 Full Name] | AI & Prompt Systems Engineer | [email@domain.com] | [github.com/handle] | [Exact R1 contribution] |
| **2** | [Member 2 Full Name] | Backend & Verification Systems Engineer | [email@domain.com] | [github.com/handle] | [Exact R1 contribution] |
| **3** | [Member 3 Full Name] | Frontend & Interactive Systems Engineer | [email@domain.com] | [github.com/handle] | [Exact R1 contribution] |

**Submission Integrity & Disclosure Note:** All planning, competitor analysis, and the 10-post observational audit documented above were conducted prior to the official build window in accordance with General Rule #2. No application code has been written before the permitted development window. All external AI APIs, open-source libraries, and AI coding assistants used during Rounds 2 and 3 will be disclosed in the repository's `DISCLOSURES.md`.

---

## Appendix A: Anonymised 10-Post Observational Audit Log *(Round 2 Test Corpus)*

*Sampled from public `[Hiring]` posts on `r/forhire`, `r/DesignJobs`, and `Freelancer.com` (June–December 2026; all usernames, links, and client identifiers removed). Scoring key: **Gap** = missing requirement or ambiguity present; **Stated** = explicitly defined in the post.*

| ID | Category & Source | Anonymised Request Summary | Deadline | Content Owner | Page / Asset Breakdown | Done Criteria | Vague / Unbounded Wording |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P1** | Web Dev (`r/forhire`, Dec 2026) | Finish a site before launch: *"updating and improving the landing page"*, debug a web scraper, integrate Google Ads, *"making final adjustments"* (\$70 fixed). | Gap | Gap | Gap | Gap | Gap (*"improving"*, *"final adjustments"*, *"good work"*) |
| **P2** | Web Dev (`r/forhire`, Sep 2026) | *"A proper web page where to present my services (IT related)"* (€100+ budget; *"mainly looking to get this done"*). | Gap | Gap | Gap | Gap | Gap (*"small"*, *"proper web page"*) |
| **P3** | UX/UI Web (`r/forhire`, Sep 2026) | One-off Shopify ecommerce redesign focusing on Homepage UX/UI, navigation/product discovery, and collection pages (\$800–\$1,500). | Gap | Gap | Stated | Gap | Gap (*"high-converting"*, *"look better"*) |
| **P4** | Web Dev (`r/forhire`, Aug 2026) | 1-month contract to build and launch a food truck website with self-managed menu/schedule CMS, Canva brand link, deployment + team handoff (\$20–\$25/hr). | Stated | Stated | Gap | Stated | Gap (*"simple way"*, *"fast-loading"*, *"easy to maintain"*) |
| **P5** | Web Design (`r/forhire`, Jul 2026) | Design-only Figma storefront for a wellness brand with desktop/mobile views, design system, and developer-ready handoff (\$15–\$40/hr). | Gap | Gap | Gap | Stated | Gap (*"polished"*, *"premium"*, *"conversion-focused"*) |
| **P6** | Web Dev (`r/forhire`, Jun 2026) | Real estate landing page for 2 sub-brands containing client's logo, social links, Google reviews, and *"some call-to-action button"* with *"quick turnaround"* (\$100/\$150). | Gap | Gap\* | Stated | Gap | Gap (*"professional"*, *"some call-to-action"*, *"quick turnaround"*) |
| **P7** | Web Design (`Freelancer.com`, 2026) | *"Premium, minimalist, responsive landing page"* with product showcase, brand story, ingredients, FAQs, contact info; no e-commerce (₹1,500–₹12,500). | Gap | Gap | Stated | Gap | Gap (*"premium"*, *"minimalist"*) |
| **P8** | Branding (`r/DesignJobs`, Oct 2026) | Logo, branding, and social media assets (*"banners, watermarks, video transitions, etc."*) for 3 businesses; 2 *"possibly"* needing website assets later (\$500–\$1,000 each). | Gap | Gap | Gap | Gap | Gap (*"etc."*, *"possibly be needing"*) |
| **P9** | Logo Design (`r/DesignJobs`, Aug 2026) | *"Clean up"* an existing concentric-circle logo for clothing embroidery and provide *"a few different variants"* (~\$50; higher if *"really good/creative"*). | Gap | Stated | Gap | Gap | Gap (*"clean up"*, *"a few"*, *"spirit"*, *"really good/creative"*) |
| **P10** | Branding (`r/DesignJobs`, Jun 2026) | Fragrance business branding: woman in yoga pose with bottle; *"simple, clean, soft spa colors"*; *"Website, jpegs for labels, etc."* (\$400; link shared after contact). | Gap | Gap\* | Gap | Gap | Gap (*"simple"*, *"clean"*, *"etc."*, *"and all that"*) |

*\*Scoring nuance note:* **P6** states the client provides a logo but omits copy and hosting ownership; **P10** notes a website link will be shared after contact but omits label dimensions and copy. **P4** and **P5** specify handoff milestones (deployment + team handoff; developer-ready Figma handoff) and are credited conservatively as **Stated** for Done Criteria, even though neither defines per-feature QA checks.