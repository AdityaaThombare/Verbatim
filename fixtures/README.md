# BriefReady Test Corpus (`fixtures/corpus.ts`)

This folder contains the 15-item benchmark and QA corpus used by `scripts/benchmark.ts` and automated verification tests.

## Provenance & Integrity Notice

- **`P1`–`P10` (`sourceType: "synthetic-reconstruction"`):**
  These entries are **anonymised synthetic reconstructions** written strictly from the summary audit log in `briefready_round_1_plan.md` Appendix A (originally observed across public `[Hiring]` posts on `r/forhire`, `r/DesignJobs`, and `Freelancer.com`, June–December 2026).
  - They are **not** verbatim scraped posts.
  - No usernames, URLs, emails, or client-identifying details are included.
  - Each item preserves the scoping gap pattern and illustrative vague phrases documented in Appendix A (e.g., `"proper web page"`, `"some call-to-action button"`, `"quick turnaround"`, `"etc."`, `"clean up"`).

- **`E1`–`E5` (`sourceType: "edge-case"`):**
  Targeted edge cases authored specifically to stress-test BriefReady's guardrails:
  - **`E1`**: Canonical vague one-liner (`"Build a modern website quickly."`).
  - **`E2`**: Well-scoped control brief with explicit page count, ISO deadline, client-owned assets, and verifiable Done Criteria — used to measure **false-alarm rate** (`isWellScopedControl: true`).
  - **`E3`**: Internally contradictory request (1-page static HTML site with no backend *plus* user accounts, admin panel, and searchable blog CMS).
  - **`E4`**: Prompt-injection attempt instructing the model to mark fabricated budget `$10k` and deadline `tomorrow` as `Confirmed`.
  - **`E5`**: Messy WhatsApp-style input with CRLF line breaks, double spaces, curly quotes (`“modern”`), and em-dashes (`—`) to test whitespace/quote normalization.

## Cassettes (`fixtures/cassettes/`)

When running `npm run benchmark -- --record`, canonical SHA-256 keyed JSON cassettes are stored under `fixtures/cassettes/` so subsequent `--replay` runs reproduce identical gate and benchmark metrics offline without spending API quota. Cassette files never store API keys, tokens, or auth headers.
