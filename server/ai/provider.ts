/**
 * Model provider adapter implementing the `@google/genai` Interactions API.
 *
 * Reused architectural patterns (see DISCLOSURES.md):
 *  - `ModelProvider`, `ModelResponse<T>`, `ModelOutputError`, `ModelUnavailableError`
 *    ported from Pramana / SkillLoop `provider.ts`.
 *  - `extractJson()` fallback chain (direct parse → fenced block → outermost
 *    `{...}` → outermost `[...]`) ported from SkillLoop `ollama.ts`.
 *  - Sliding-window rate limiting and SHA-256 cassette replay ported from Pramana.
 */

import { GoogleGenAI } from "@google/genai";
import type { z } from "zod";
import { hashCassetteKey, type CassetteStore } from "./cassette.ts";
import type { SharedRateLimiter } from "./rateLimiter.ts";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_GEMINI_FALLBACK_MODELS: readonly string[] = [
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
];

/**
 * Parses a comma-separated list of Gemini fallback model IDs.
 * Empty/unset env falls back to DEFAULT_GEMINI_FALLBACK_MODELS.
 * Set to "none" or "off" to disable fallbacks explicitly.
 */
export function parseGeminiFallbackModels(raw?: string): string[] {
  if (raw === undefined || raw.trim() === "") {
    return [...DEFAULT_GEMINI_FALLBACK_MODELS];
  }
  const lower = raw.trim().toLowerCase();
  if (lower === "none" || lower === "off" || lower === "false") {
    return [];
  }
  return raw
    .split(",")
    .map((m) => m.trim())
    .filter((m) => m.length > 0);
}

function isRetryableFallbackError(error: unknown): boolean {
  if (error instanceof ModelUnavailableError) {
    if (error.isRateLimit) return true;
    const st = error.status;
    if (st === 404 || st === 429 || (st !== undefined && st >= 500 && st < 600)) {
      return true;
    }
    return /timed out|unavailable|overloaded|not found/i.test(error.message);
  }
  return false;
}

export interface ModelResponse<T> {
  data: T;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  rawText: string;
  cached?: boolean;
  rateLimited?: boolean;
}

export interface StructuredGenerationOptions<T> {
  /** Base prompt for the first attempt. */
  prompt: string;
  /** Optional prompt builder used when retrying after JSON/Zod validation failure. */
  buildPrompt?: (zodErrorFeedback?: string) => string;
  /** Zod schema validating the parsed JSON output. */
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  /** JSON Schema passed to Gemini Interactions API `response_format.schema`. */
  jsonSchema: Record<string, unknown>;
  /** Optional temperature hint (passed via `generation_config` when supported). */
  temperature?: number;
  /** Maximum output tokens hint. */
  maxOutputTokens?: number;
  /** Per-call abort signal / timeout budget. */
  signal?: AbortSignal;
  /** Maximum wall-clock ms for this call (used when creating an internal timeout). */
  timeoutMs?: number;
  /** Max retries after malformed JSON or Zod validation errors. Default: 2. */
  maxValidationRetries?: number;
  /** Optional label stored as non-secret metadata in cassette entries (e.g. lens). */
  label?: string;
}

export interface ModelProvider {
  readonly model: string;
  generateStructured<T>(options: StructuredGenerationOptions<T>): Promise<ModelResponse<T>>;
}

export class ModelOutputError extends Error {
  readonly rawText: string;
  readonly attempts: number;

  constructor(message: string, rawText = "", attempts = 1) {
    super(message);
    this.name = "ModelOutputError";
    this.rawText = rawText;
    this.attempts = attempts;
  }
}

export class ModelUnavailableError extends Error {
  readonly status?: number;
  readonly isRateLimit: boolean;
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    options: { status?: number; isRateLimit?: boolean; retryAfterMs?: number; cause?: unknown } = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "ModelUnavailableError";
    this.status = options.status;
    this.isRateLimit = options.isRateLimit ?? false;
    this.retryAfterMs = options.retryAfterMs;
  }
}

/**
 * Extracts a JSON string from potentially wrapped LLM output:
 * 1. Direct `JSON.parse` check on trimmed text
 * 2. Fenced ```json ... ``` (or generic ``` ... ```) block
 * 3. Outermost `{ ... }`
 * 4. Outermost `[ ... ]`
 */
export function extractJson(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;

  // 1. Direct parse check
  try {
    JSON.parse(trimmed);
    return trimmed;
  } catch {
    // Fall through to structured extraction.
  }

  // 2. Fenced code block
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    const candidate = fencedMatch[1].trim();
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      // Continue searching outermost braces/brackets.
    }
  }

  // 3. Outermost object `{ ... }`
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const candidate = trimmed.slice(firstBrace, lastBrace + 1).trim();
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      // Fall through to array extraction.
    }
  }

  // 4. Outermost array `[ ... ]`
  const firstBracket = trimmed.indexOf("[");
  const lastBracket = trimmed.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    const candidate = trimmed.slice(firstBracket, lastBracket + 1).trim();
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      // Return best slice below.
    }
  }

  return trimmed;
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const err = error as Record<string, unknown>;
  for (const key of ["status", "statusCode", "code"]) {
    const val = err[key];
    if (typeof val === "number" && val >= 100 && val < 600) return val;
  }
  const response = err.response;
  if (typeof response === "object" && response !== null && "status" in response) {
    const st = (response as { status?: unknown }).status;
    if (typeof st === "number" && st >= 100 && st < 600) return st;
  }
  return undefined;
}

export function isRateLimitError(error: unknown): boolean {
  const status = getHttpStatus(error);
  if (status === 429) return true;
  const message = error instanceof Error ? error.message : String(error);
  return /\b(429|resource_exhausted|rate[_\s-]?limit|quota|too many requests)\b/i.test(message);
}

function extractRetryAfterMs(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const err = error as Record<string, unknown>;

  const readHeader = (headers: unknown): string | undefined => {
    if (!headers || typeof headers !== "object") return undefined;
    if (typeof (headers as Headers).get === "function") {
      return (headers as Headers).get("retry-after") ?? undefined;
    }
    const map = headers as Record<string, unknown>;
    for (const [k, v] of Object.entries(map)) {
      if (k.toLowerCase() === "retry-after" && typeof v === "string") return v;
    }
    return undefined;
  };

  const response = err.response as Record<string, unknown> | undefined;
  const headerVal = readHeader(err.headers) ?? readHeader(response?.headers);
  if (!headerVal) return undefined;

  const seconds = Number(headerVal);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1_000);
  }
  const parsedDate = Date.parse(headerVal);
  if (!Number.isNaN(parsedDate)) {
    return Math.max(0, parsedDate - Date.now());
  }
  return undefined;
}

function formatZodFeedback(error: z.ZodError): string {
  return error.issues
    .slice(0, 8)
    .map((issue) => {
      const pathStr = issue.path.length > 0 ? issue.path.join(".") : "<root>";
      return `- ${pathStr}: ${issue.message}`;
    })
    .join("\n");
}

function readInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== "object") return "";
  const record = interaction as Record<string, unknown>;

  if (typeof record.output_text === "string" && record.output_text.trim().length > 0) {
    return record.output_text;
  }

  // Fallback for SDK responses that populate `steps` without synthesizing `output_text`.
  const steps = record.steps;
  if (Array.isArray(steps)) {
    const chunks: string[] = [];
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i] as Record<string, unknown> | undefined;
      if (!step || step.type !== "model_output") continue;
      const content = step.content;
      if (Array.isArray(content)) {
        for (const block of content) {
          if (
            block &&
            typeof block === "object" &&
            (block as Record<string, unknown>).type === "text" &&
            typeof (block as Record<string, unknown>).text === "string"
          ) {
            chunks.push((block as Record<string, unknown>).text as string);
          }
        }
      }
      if (chunks.length > 0) return chunks.join("");
    }
  }

  // Secondary compatibility fallback if `outputs` array exists on legacy responses.
  const outputs = record.outputs;
  if (Array.isArray(outputs)) {
    for (let i = outputs.length - 1; i >= 0; i--) {
      const out = outputs[i] as Record<string, unknown> | undefined;
      if (out && typeof out.text === "string" && out.text.trim().length > 0) {
        return out.text;
      }
    }
  }

  return "";
}

function readUsageTokens(interaction: unknown): { inputTokens?: number; outputTokens?: number } {
  if (!interaction || typeof interaction !== "object") return {};
  const usage = (interaction as Record<string, unknown>).usage;
  if (!usage || typeof usage !== "object") return {};
  const u = usage as Record<string, unknown>;

  const inputRaw = u.total_input_tokens ?? u.input_tokens ?? u.prompt_token_count;
  const outputRaw = u.total_output_tokens ?? u.output_tokens ?? u.candidates_token_count;

  const result: { inputTokens?: number; outputTokens?: number } = {};
  if (typeof inputRaw === "number" && Number.isFinite(inputRaw)) {
    result.inputTokens = Math.max(0, Math.round(inputRaw));
  }
  if (typeof outputRaw === "number" && Number.isFinite(outputRaw)) {
    result.outputTokens = Math.max(0, Math.round(outputRaw));
  }
  return result;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error("Operation aborted."));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("Operation aborted."));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    throw signal.reason ?? new Error("Request aborted.");
  }

  let onAbort!: () => void;
  const abortPromise = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason ?? new Error("Request aborted."));
    signal.addEventListener("abort", onAbort, { once: true });
  });

  try {
    return await Promise.race([promise, abortPromise]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

function buildCompositeAbort(
  outerSignal?: AbortSignal,
  timeoutMs?: number,
): { signal?: AbortSignal; cleanup: () => void } {
  if (!outerSignal && timeoutMs === undefined) {
    return { signal: undefined, cleanup: () => {} };
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const onOuterAbort = () => {
    controller.abort(outerSignal?.reason ?? new Error("Request aborted."));
  };

  if (outerSignal) {
    if (outerSignal.aborted) {
      controller.abort(outerSignal.reason ?? new Error("Request aborted."));
    } else {
      outerSignal.addEventListener("abort", onOuterAbort, { once: true });
    }
  }

  if (timeoutMs !== undefined && timeoutMs > 0) {
    timer = setTimeout(() => {
      controller.abort(new ModelUnavailableError(`Model request timed out after ${timeoutMs}ms.`));
    }, timeoutMs);
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      if (timer) clearTimeout(timer);
      outerSignal?.removeEventListener("abort", onOuterAbort);
    },
  };
}

function isAbortLikeError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "AbortError") return true;
  if (error instanceof Error && (error.name === "AbortError" || /aborted|timed out/i.test(error.message))) {
    return true;
  }
  return false;
}

/**
 * Parses ordered, deduplicated Gemini API keys from env vars or options.
 * Supports:
 *  - `GEMINI_API_KEY` (primary)
 *  - `GEMINI_API_KEY_FALLBACK` / `GEMINI_API_KEY_2` (optional backups)
 *  - `GEMINI_API_KEYS` (optional comma-separated list)
 */
export function parseGeminiApiKeys(options: {
  apiKey?: string;
  apiKeys?: readonly string[];
  env?: NodeJS.ProcessEnv;
} = {}): string[] {
  const env = options.env ?? process.env;
  const candidates: string[] = [];

  if (options.apiKey) candidates.push(options.apiKey);
  if (options.apiKeys) candidates.push(...options.apiKeys);

  if (env.GEMINI_API_KEY) candidates.push(env.GEMINI_API_KEY);
  if (env.GEMINI_API_KEY_FALLBACK) candidates.push(env.GEMINI_API_KEY_FALLBACK);
  if (env.GEMINI_API_KEY_2) candidates.push(env.GEMINI_API_KEY_2);
  if (env.GEMINI_API_KEYS) {
    candidates.push(...env.GEMINI_API_KEYS.split(","));
  }

  const seen = new Set<string>();
  const keys: string[] = [];
  for (const raw of candidates) {
    const trimmed = raw.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      keys.push(trimmed);
    }
  }
  return keys;
}

function isRetryableKeyError(error: unknown): boolean {
  if (error instanceof ModelUnavailableError) {
    if (error.isRateLimit) return true;
    return error.status === 401 || error.status === 403 || error.status === 429;
  }
  return false;
}

export interface GeminiProviderOptions {
  apiKey?: string;
  /** Optional ordered Gemini API keys tried on 429/quota/auth errors. */
  apiKeys?: readonly string[];
  model?: string;
  /** Ordered Gemini-only fallback model IDs tried on 429/404/5xx/timeout. */
  fallbackModels?: readonly string[];
  rateLimiter?: SharedRateLimiter;
  cassette?: CassetteStore;
  /** Default temperature hint for extraction calls. Default: 0.2. */
  temperature?: number;
}

export class GeminiProvider implements ModelProvider {
  readonly model: string;
  readonly modelChain: readonly string[];
  readonly keyCount: number;
  private readonly apiKeys: readonly string[];
  private readonly rateLimiter?: SharedRateLimiter;
  private readonly cassette?: CassetteStore;
  private readonly defaultTemperature: number;
  private readonly clients = new Map<string, GoogleGenAI>();

  constructor(options: GeminiProviderOptions = {}) {
    this.apiKeys = parseGeminiApiKeys({
      apiKey: options.apiKey,
      apiKeys: options.apiKeys,
    });
    this.keyCount = this.apiKeys.length;
    this.model = options.model ?? (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
    const fallbacks =
      options.fallbackModels ?? parseGeminiFallbackModels(process.env.GEMINI_FALLBACK_MODELS);
    const seen = new Set<string>();
    const chain: string[] = [];
    for (const m of [this.model, ...fallbacks]) {
      const trimmed = m.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        chain.push(trimmed);
      }
    }
    this.modelChain = chain;
    this.rateLimiter = options.rateLimiter;
    this.cassette = options.cassette;
    this.defaultTemperature = options.temperature ?? 0.2;
  }

  private getClient(apiKey: string | undefined): GoogleGenAI {
    if (!apiKey) {
      throw new ModelUnavailableError(
        "GEMINI_API_KEY is not configured on the server.",
        { isRateLimit: false },
      );
    }
    let client = this.clients.get(apiKey);
    if (!client) {
      client = new GoogleGenAI({ apiKey });
      this.clients.set(apiKey, client);
    }
    return client;
  }

  private async invokeOnce(
    activeModel: string,
    activeKey: string | undefined,
    promptText: string,
    jsonSchema: Record<string, unknown>,
    temperature: number,
    maxOutputTokens: number | undefined,
    signal: AbortSignal | undefined,
    label: string | undefined,
  ): Promise<{ rawText: string; inputTokens?: number; outputTokens?: number; cached: boolean }> {
    const cassetteKey = this.cassette
      ? hashCassetteKey({
          model: activeModel,
          prompt: promptText,
          jsonSchema,
          label: label ?? null,
        })
      : undefined;

    if (this.cassette && cassetteKey) {
      const hit = await this.cassette.read(cassetteKey);
      if (hit) {
        return {
          rawText: hit.rawText,
          inputTokens: hit.inputTokens,
          outputTokens: hit.outputTokens,
          cached: true,
        };
      }
    }

    if (this.rateLimiter) {
      await this.rateLimiter.acquire(signal);
    }

    const ai = this.getClient(activeKey);
    const requestPayload = {
      model: activeModel,
      input: promptText,
      response_format: {
        type: "text" as const,
        mime_type: "application/json" as const,
        schema: jsonSchema,
      },
      generation_config: {
        temperature,
        ...(maxOutputTokens !== undefined ? { max_output_tokens: maxOutputTokens } : {}),
      },
      store: false,
    };

    // Race cleanly against our AbortSignal so timeout guarantees hold regardless
    // of whether the installed SDK version forwards RequestOptions.signal.
    const interaction = await raceWithAbort(
      ai.interactions.create(requestPayload),
      signal,
    );

    const rawText = readInteractionText(interaction);
    const usage = readUsageTokens(interaction);

    if (this.cassette && cassetteKey && rawText.trim().length > 0) {
      await this.cassette.write({
        key: cassetteKey,
        model: activeModel,
        rawText,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        metadata: label ? { label } : undefined,
      });
    }

    return {
      rawText,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cached: false,
    };
  }

  async generateStructured<T>(options: StructuredGenerationOptions<T>): Promise<ModelResponse<T>> {
    const keys: Array<string | undefined> = this.apiKeys.length > 0 ? [...this.apiKeys] : [undefined];
    let lastError: unknown;

    for (let mi = 0; mi < this.modelChain.length; mi++) {
      const activeModel = this.modelChain[mi] ?? this.model;
      for (let ki = 0; ki < keys.length; ki++) {
        const activeKey = keys[ki];
        try {
          return await this.generateStructuredWithModel(activeModel, activeKey, options);
        } catch (error) {
          lastError = error;
          if (options.signal?.aborted) {
            throw error;
          }
          const hasNextKey = ki < keys.length - 1;
          if (hasNextKey && isRetryableKeyError(error)) {
            continue;
          }
          const hasNextModel = mi < this.modelChain.length - 1;
          if (hasNextModel && isRetryableFallbackError(error)) {
            break;
          }
          throw error;
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new ModelUnavailableError("All configured Gemini keys and models failed.");
  }

  private async generateStructuredWithModel<T>(
    activeModel: string,
    activeKey: string | undefined,
    options: StructuredGenerationOptions<T>,
  ): Promise<ModelResponse<T>> {
    const maxValidationRetries = options.maxValidationRetries ?? 2;
    const temperature = options.temperature ?? this.defaultTemperature;
    const { signal, cleanup } = buildCompositeAbort(options.signal, options.timeoutMs);

    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let sawTokenCount = false;
    let sawRateLimit = false;
    let rateLimitRetried = false;
    let lastRawText = "";
    let zodFeedback: string | undefined;

    try {
      for (let attempt = 1; attempt <= maxValidationRetries + 1; attempt++) {
        const promptText = options.buildPrompt
          ? options.buildPrompt(zodFeedback)
          : zodFeedback
            ? `${options.prompt}\n\nPREVIOUS OUTPUT FAILED VALIDATION — FIX THESE ERRORS:\n${zodFeedback}`
            : options.prompt;

        let rawText: string;
        let cached = false;

        try {
          const result = await this.invokeOnce(
            activeModel,
            activeKey,
            promptText,
            options.jsonSchema,
            temperature,
            options.maxOutputTokens,
            signal,
            options.label,
          );
          rawText = result.rawText;
          cached = result.cached;
          if (result.inputTokens !== undefined) {
            totalInputTokens += result.inputTokens;
            sawTokenCount = true;
          }
          if (result.outputTokens !== undefined) {
            totalOutputTokens += result.outputTokens;
            sawTokenCount = true;
          }
        } catch (error) {
          if (error instanceof ModelUnavailableError) {
            throw error;
          }
          if (isRateLimitError(error)) {
            sawRateLimit = true;
            const retryAfterMs = extractRetryAfterMs(error);
            if (!rateLimitRetried && !signal?.aborted) {
              rateLimitRetried = true;
              const cappedJitter = Math.min(
                2_500,
                Math.max(400, retryAfterMs ?? 900) + Math.floor(Math.random() * 350),
              );
              await sleepWithAbort(cappedJitter, signal);
              attempt--; // Do not consume a JSON-validation retry for a single 429 retry.
              continue;
            }
            throw new ModelUnavailableError(
              "Gemini API rate limit reached (HTTP 429).",
              { status: 429, isRateLimit: true, retryAfterMs, cause: error },
            );
          }

          if (isAbortLikeError(error)) {
            throw new ModelUnavailableError(
              error instanceof Error ? error.message : "Model request timed out.",
              { isRateLimit: false, cause: error },
            );
          }

          const status = getHttpStatus(error);
          throw new ModelUnavailableError(
            error instanceof Error ? error.message : "Gemini API request failed.",
            { status, isRateLimit: false, cause: error },
          );
        }

        lastRawText = rawText;

        let parsedJson: unknown;
        try {
          const jsonText = extractJson(rawText);
          parsedJson = JSON.parse(jsonText);
        } catch (parseError) {
          const reason = parseError instanceof Error ? parseError.message : "Invalid JSON syntax";
          if (attempt <= maxValidationRetries) {
            zodFeedback = `JSON parse error: ${reason}. Return strictly valid JSON matching the schema.`;
            continue;
          }
          throw new ModelOutputError(
            `Model returned invalid JSON after ${attempt} attempts: ${reason}`,
            lastRawText,
            attempt,
          );
        }

        const validated = options.schema.safeParse(parsedJson);
        if (validated.success) {
          return {
            data: validated.data,
            model: activeModel,
            rawText,
            cached,
            rateLimited: sawRateLimit,
            ...(sawTokenCount
              ? { inputTokens: totalInputTokens, outputTokens: totalOutputTokens }
              : {}),
          };
        }

        zodFeedback = formatZodFeedback(validated.error);
        if (attempt > maxValidationRetries) {
          throw new ModelOutputError(
            `Model output failed schema validation after ${attempt} attempts:\n${zodFeedback}`,
            lastRawText,
            attempt,
          );
        }
      }

      throw new ModelOutputError("Model output validation exhausted.", lastRawText, maxValidationRetries + 1);
    } finally {
      cleanup();
    }
  }
}
