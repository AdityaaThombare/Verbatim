/**
 * Parallel 3-lens extractor (Strict / Standard / Expanded) with shared
 * wall-clock deadline and per-pass timeouts.
 */

import {
  SINGLE_PASS_JSON_SCHEMA,
  SinglePassOutputSchema,
  type Lens,
  type SinglePassOutput,
} from "../../shared/schema.ts";
import { buildLensPrompt } from "./prompts.ts";
import { ModelOutputError, ModelUnavailableError, type ModelProvider } from "./provider.ts";

export interface ExtractorOptions {
  provider: ModelProvider;
  mode?: "three-pass" | "single";
  /** Shared wall-clock deadline across all passes. Default: 22_000 ms. */
  totalDeadlineMs?: number;
  /** Individual pass timeout ceiling. Default: 7_000 ms. */
  perPassTimeoutMs?: number;
  /** Optional external abort signal (e.g. client disconnect). */
  signal?: AbortSignal;
}

export interface PassResult {
  lens: Lens;
  output: SinglePassOutput;
}

export interface ExtractorResult {
  passes: PassResult[];
  warnings: string[];
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  model: string;
  rateLimited: boolean;
}

const THREE_PASS_LENSES: readonly Lens[] = ["strict", "standard", "expanded"];
const SINGLE_PASS_LENSES: readonly Lens[] = ["standard"];

const DEFAULT_TOTAL_DEADLINE_MS = 22_000;
const DEFAULT_PER_PASS_TIMEOUT_MS = 7_000;

export async function extractPasses(
  rawText: string,
  options: ExtractorOptions,
): Promise<ExtractorResult> {
  const startedAt = Date.now();
  const mode = options.mode ?? "three-pass";
  const totalDeadlineMs = options.totalDeadlineMs ?? DEFAULT_TOTAL_DEADLINE_MS;
  const perPassTimeoutMs = options.perPassTimeoutMs ?? DEFAULT_PER_PASS_TIMEOUT_MS;
  const lenses = mode === "single" ? SINGLE_PASS_LENSES : THREE_PASS_LENSES;

  const deadlineController = new AbortController();
  const deadlineTimer = setTimeout(() => {
    deadlineController.abort(
      new ModelUnavailableError(`Extraction exceeded shared deadline of ${totalDeadlineMs}ms.`),
    );
  }, totalDeadlineMs);

  const onOuterAbort = () => {
    deadlineController.abort(options.signal?.reason ?? new Error("Extraction aborted."));
  };
  if (options.signal) {
    if (options.signal.aborted) {
      deadlineController.abort(options.signal.reason ?? new Error("Extraction aborted."));
    } else {
      options.signal.addEventListener("abort", onOuterAbort, { once: true });
    }
  }

  const passes: PassResult[] = [];
  const warnings: string[] = [];
  let inputTokens = 0;
  let outputTokens = 0;
  let rateLimited = false;

  try {
    const settled = await Promise.allSettled(
      lenses.map(async (lens) => {
        const remainingMs = Math.max(250, totalDeadlineMs - (Date.now() - startedAt));
        const passTimeoutMs = Math.min(perPassTimeoutMs, remainingMs);

        const response = await options.provider.generateStructured({
          prompt: buildLensPrompt(lens, rawText),
          buildPrompt: (zodFeedback) => buildLensPrompt(lens, rawText, zodFeedback),
          schema: SinglePassOutputSchema,
          jsonSchema: SINGLE_PASS_JSON_SCHEMA,
          signal: deadlineController.signal,
          timeoutMs: passTimeoutMs,
          maxValidationRetries: 2,
          label: lens,
        });

        return { lens, response };
      }),
    );

    for (let i = 0; i < settled.length; i++) {
      const outcome = settled[i];
      const lens = lenses[i] ?? "standard";
      if (!outcome) continue;

      if (outcome.status === "fulfilled") {
        const { response } = outcome.value;
        passes.push({ lens: outcome.value.lens, output: response.data });
        if (response.inputTokens !== undefined) inputTokens += response.inputTokens;
        if (response.outputTokens !== undefined) outputTokens += response.outputTokens;
        if (response.rateLimited) rateLimited = true;
      } else {
        const reason = outcome.reason;
        if (reason instanceof ModelUnavailableError) {
          if (reason.isRateLimit) {
            rateLimited = true;
            warnings.push(`Pass '${lens}' skipped due to rate limit (HTTP 429).`);
          } else {
            warnings.push(`Pass '${lens}' unavailable: ${reason.message}`);
          }
        } else if (reason instanceof ModelOutputError) {
          warnings.push(`Pass '${lens}' returned invalid structured output.`);
        } else {
          const message = reason instanceof Error ? reason.message : String(reason);
          warnings.push(`Pass '${lens}' failed: ${message}`);
        }
      }
    }
  } finally {
    clearTimeout(deadlineTimer);
    options.signal?.removeEventListener("abort", onOuterAbort);
  }

  return {
    passes,
    warnings,
    inputTokens,
    outputTokens,
    latencyMs: Math.max(0, Date.now() - startedAt),
    model: options.provider.model,
    rateLimited,
  };
}
