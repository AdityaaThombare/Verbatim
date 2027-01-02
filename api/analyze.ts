import { createHash } from "node:crypto";
import { AnalysisResponseSchema, AnalyzeRequestSchema } from "../shared/schema.ts";
import { runCitationGate } from "../server/gate/citationGate.ts";
import { runDeterministicFallback } from "../server/gate/fallback.ts";
import { CassetteStore } from "../server/ai/cassette.ts";
import { extractPasses } from "../server/ai/extractor.ts";
import { DEFAULT_GEMINI_MODEL, GeminiProvider, parseGeminiApiKeys } from "../server/ai/provider.ts";
import { KeyedRateLimiter, SharedRateLimiter } from "../server/ai/rateLimiter.ts";

/**
 * Vercel Serverless handler (`maxDuration: 30`) and Vite dev middleware target.
 *
 * Security & reliability invariants:
 * - POST only (405 otherwise)
 * - Strict Zod validation (400 on invalid/empty/>4000 chars)
 * - Best-effort per-IP sliding-window limit (12 req/min/IP -> 429 + Retry-After)
 * - Never logs raw client request text or API keys
 * - Falls back cleanly to deterministic offline review (HTTP 200) when
 *   GEMINI_API_KEY is missing or all AI passes fail / hit rate limits
 */

export interface AnalyzeRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string | undefined } | undefined;
}

export interface AnalyzeResponseLike {
  setHeader(name: string, value: string | string[]): void;
  status(code: number): AnalyzeResponseLike;
  json(payload: unknown): void;
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_PER_IP = 12;

const ipLimiter = new KeyedRateLimiter({
  rpm: RATE_LIMIT_MAX_PER_IP,
  windowMs: RATE_LIMIT_WINDOW_MS,
  minSpacingMs: 0,
  maxKeys: 512,
});

// Allows the 3 parallel lenses to launch concurrently while keeping total RPM bounded.
const providerLimiter = new SharedRateLimiter({
  rpm: 30,
  windowMs: RATE_LIMIT_WINDOW_MS,
  minSpacingMs: 0,
});

const cassetteStore = new CassetteStore({ mode: "live" });

/** Computes the first 16 lowercase hex chars of the SHA-256 digest of `text`. */
export function hashTextNode(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

function getClientIp(req: AnalyzeRequestLike): string {
  const forwarded = req.headers?.["x-forwarded-for"];
  const rawForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (typeof rawForwarded === "string" && rawForwarded.trim().length > 0) {
    const first = rawForwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const remote = req.socket?.remoteAddress?.trim();
  return remote && remote.length > 0 ? remote : "unknown";
}

function parseRawBody(body: unknown): { ok: true; value: unknown } | { ok: false } {
  if (typeof body === "string") {
    try {
      return { ok: true, value: JSON.parse(body) };
    } catch {
      return { ok: false };
    }
  }
  return { ok: true, value: body };
}

function attachHashAndValidate(
  payload: ReturnType<typeof runDeterministicFallback>,
  inputHash: string,
) {
  return AnalysisResponseSchema.parse({
    ...payload,
    meta: {
      ...payload.meta,
      input_hash: inputHash,
    },
  });
}

export default async function handler(
  req: AnalyzeRequestLike,
  res: AnalyzeResponseLike,
): Promise<void> {
  res.setHeader("Cache-Control", "no-store");

  if ((req.method ?? "GET").toUpperCase() !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed. Use POST." });
    return;
  }

  const clientIp = getClientIp(req);
  if (!ipLimiter.tryAcquire(clientIp)) {
    const retryAfterSec = Math.max(1, Math.ceil(ipLimiter.getRetryAfterMs(clientIp) / 1000));
    res.setHeader("Retry-After", String(retryAfterSec));
    res.status(429).json({
      error: "Too many review requests from this address. Please wait a moment and retry.",
    });
    return;
  }

  const parsedBody = parseRawBody(req.body);
  if (!parsedBody.ok) {
    res.status(400).json({ error: "Invalid JSON body." });
    return;
  }

  const validated = AnalyzeRequestSchema.safeParse(parsedBody.value);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0]?.message ?? "Invalid request payload.";
    res.status(400).json({ error: firstIssue });
    return;
  }

  const text = validated.data.text;
  const domain = validated.data.domain ?? "general";
  const inputHash = hashTextNode(text);
  const startedAt = Date.now();
  const configuredModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const apiKeys = parseGeminiApiKeys();

  if (apiKeys.length === 0) {
    const fallback = runDeterministicFallback(
      text,
      ["GEMINI_API_KEY is not configured — showing offline deterministic review."],
      Date.now() - startedAt,
      "deterministic-fallback",
      domain,
    );
    res.status(200).json(attachHashAndValidate(fallback, inputHash));
    return;
  }

  try {
    const provider = new GeminiProvider({
      apiKeys,
      model: configuredModel,
      fallbackModels: undefined, // Reads GEMINI_FALLBACK_MODELS or DEFAULT_GEMINI_FALLBACK_MODELS
      rateLimiter: providerLimiter,
      cassette: cassetteStore,
    });

    const extracted = await extractPasses(text, {
      provider,
      mode: "three-pass",
      totalDeadlineMs: 22_000,
      perPassTimeoutMs: 7_000,
    });

    const latencyMs = Math.max(Date.now() - startedAt, extracted.latencyMs);

    if (extracted.passes.length === 0) {
      const fallback = runDeterministicFallback(
        text,
        [
          ...extracted.warnings,
          "AI passes unavailable or rate-limited — showing offline deterministic review.",
        ],
        latencyMs,
        extracted.model,
        domain,
      );
      res.status(200).json(attachHashAndValidate(fallback, inputHash));
      return;
    }

    const response = runCitationGate(text, extracted.passes, {
      model: extracted.model,
      latency_ms: latencyMs,
      input_tokens: extracted.inputTokens,
      output_tokens: extracted.outputTokens,
      input_hash: inputHash,
      warnings: extracted.warnings,
      passes_completed: extracted.passes.length,
      domain,
    });

    res.status(200).json(AnalysisResponseSchema.parse(response));
  } catch {
    const fallback = runDeterministicFallback(
      text,
      ["AI passes unavailable or rate-limited — showing offline deterministic review."],
      Date.now() - startedAt,
      configuredModel,
      domain,
    );
    res.status(200).json(attachHashAndValidate(fallback, inputHash));
  }
}
