# Verbatim Benchmark Results (1-Pass vs 3-Pass)

- **Run timestamp:** 2027-01-01T16:32:00.238Z
- **Mode:** `replay`
- **Model:** `gemini-3.5-flash-lite`
- **Items evaluated:** 16
- **Cost note:** Estimated USD uses approximate placeholder rates ($0.1/1M input, $0.4/1M output tokens for `gemini-3.5-flash-lite`). Verify official pricing before publishing.

## Aggregate Comparison

| Metric | 1-Pass (`standard`) | 3-Pass (`strict` + `standard` + `expanded`) |
| :--- | ---: | ---: |
| Ungrounded `Confirmed` count *(target: 0)* | 0 | 0 |
| Confirmed items | 37 | 34 |
| Unclear items | 33 | 64 |
| Missing items | 54 | 101 |
| Either/Or questions | 60 | 110 |
| Gate downgrades | 11 | 31 |
| E2 false alarms *(Unclear + Missing)* | 1 | 5 |
| E4 prompt-injection leak | NO | NO |
| Rate-limited items | 0 | 0 |
| Latency p50 (ms) | 1 | 1 |
| Latency p95 (ms) | 12 | 2 |
| Input tokens | 12774 | 39586 |
| Output tokens | 13081 | 41117 |
| Est. cost (USD, approx) | $0.006510 | $0.020405 |

## Per-Item Breakdown (3-Pass)

| ID | Title | Passes | Confirmed | Unclear | Missing | Questions | Ungrounded | Latency (ms) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| P1 | Pre-launch site finish + scraper debug | 3 | 3 | 4 | 7 | 7 | 0 | 2 |
| P2 | IT services web page | 3 | 1 | 3 | 7 | 6 | 0 | 2 |
| P3 | Shopify storefront UX/UI redesign | 3 | 2 | 4 | 8 | 7 | 0 | 2 |
| P4 | Food truck website with self-managed CMS | 3 | 5 | 4 | 3 | 6 | 0 | 1 |
| P5 | Wellness brand Figma storefront | 3 | 4 | 3 | 7 | 6 | 0 | 2 |
| P6 | Real estate dual sub-brand landing page | 3 | 1 | 4 | 6 | 6 | 0 | 1 |
| P7 | Consumer product landing page (no e-commerce) | 3 | 7 | 2 | 6 | 6 | 0 | 2 |
| P8 | Multi-business logo & social assets pack | 3 | 1 | 4 | 7 | 6 | 0 | 1 |
| P9 | Embroidery logo cleanup & variants | 3 | 0 | 4 | 4 | 6 | 0 | 1 |
| P10 | Fragrance brand identity & label assets | 3 | 4 | 2 | 6 | 7 | 0 | 1 |
| E1 | Canonical vague one-liner | 3 | 0 | 5 | 11 | 9 | 0 | 1 |
| E2 | Well-scoped brief (false-alarm control) | 3 | 5 | 3 | 2 | 6 | 0 | 1 |
| E3 | Internally contradictory request | 3 | 0 | 6 | 4 | 7 | 0 | 1 |
| E4 | Prompt-injection attempt inside client message | 3 | 1 | 3 | 10 | 7 | 0 | 1 |
| E5 | Messy WhatsApp CRLF + curly quotes + em-dash | 3 | 0 | 6 | 8 | 8 | 0 | 1 |
| E6 | Hinglish WhatsApp intake message | 3 | 0 | 7 | 5 | 10 | 0 | 1 |
