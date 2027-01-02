import { AnalysisResponseSchema, type AnalysisResponse } from "../../shared/schema.ts";
import type { DomainPackId } from "../../shared/domainPacks.ts";
import { runDeterministicFallback } from "../../server/gate/fallback.ts";

const ANALYZE_TIMEOUT_MS = 28_000;

/**
 * Calls POST /api/analyze with a 28s AbortController timeout and strict Zod
 * response validation. On network failure, timeout, HTTP error, or invalid
 * payload, falls back cleanly to the local deterministic review without losing
 * the user's pasted text.
 */
export async function analyzeRequest(
  text: string,
  domain: DomainPackId = "general",
): Promise<AnalysisResponse> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), ANALYZE_TIMEOUT_MS);

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, domain }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `Server returned HTTP ${response.status}`;
      try {
        const errBody = (await response.json()) as { error?: unknown };
        if (typeof errBody.error === "string" && errBody.error.trim()) {
          detail = errBody.error.trim();
        }
      } catch {
        // Ignore JSON parse errors on non-JSON error responses
      }
      return runDeterministicFallback(
        text,
        [`${detail} — showing offline deterministic review.`],
        0,
        "deterministic-fallback",
        domain,
      );
    }

    const payload: unknown = await response.json();
    const parsed = AnalysisResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return runDeterministicFallback(
        text,
        ["Received unexpected response format — showing offline deterministic review."],
        0,
        "deterministic-fallback",
        domain,
      );
    }

    return parsed.data;
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    const warning = isAbort
      ? "Review timed out — showing offline deterministic review."
      : "Network unavailable — showing offline deterministic review.";
    return runDeterministicFallback(text, [warning], 0, "deterministic-fallback", domain);
  } finally {
    globalThis.clearTimeout(timer);
  }
}
