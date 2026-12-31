/**
 * BriefReady 1-pass vs 3-pass benchmark harness.
 *
 * Compares single-pass (`standard`) vs three-pass (`strict` + `standard` + `expanded`)
 * extraction through the deterministic citation gate across the 15-item corpus
 * (`fixtures/corpus.ts`).
 *
 * Usage (PowerShell / Bash):
 *   npx tsx scripts/benchmark.ts [options]
 *
 * Options:
 *   --replay          Read strictly from fixtures/cassettes (no API calls / key needed)
 *   --record          Call live API and record responses into fixtures/cassettes
 *   --delay-ms <N>    Delay between corpus requests in live/record mode (default: 4500)
 *   --limit <N>       Only evaluate the first N items in CORPUS
 *   --model <id>      Override model id (default: process.env.GEMINI_MODEL || gemini-3.5-flash-lite)
 */

import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CORPUS, type CorpusItem } from "../fixtures/corpus.ts";
import { CassetteStore, type CassetteMode } from "../server/ai/cassette.ts";
import { extractPasses } from "../server/ai/extractor.ts";
import { DEFAULT_GEMINI_MODEL, GeminiProvider } from "../server/ai/provider.ts";
import { SharedRateLimiter } from "../server/ai/rateLimiter.ts";
import { runCitationGate } from "../server/gate/citationGate.ts";
import type { AnalysisResponse } from "../shared/schema.ts";

/**
 * Approximate pricing constants for cost estimation ONLY (USD per 1M tokens).
 * Verify exact current pricing at https://ai.google.dev/pricing before quoting in reports.
 */
const APPROX_COST_PER_1M_INPUT_USD = 0.1;
const APPROX_COST_PER_1M_OUTPUT_USD = 0.4;

interface CliArgs {
  mode: CassetteMode;
  delayMs: number;
  limit: number;
  model: string;
}

interface ItemRunMetrics {
  id: string;
  title: string;
  sourceType: CorpusItem["sourceType"];
  isWellScopedControl: boolean;
  mode: "single" | "three-pass";
  passesCompleted: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  questionsCount: number;
  downgradedCount: number;
  ungroundedConfirmedCount: number;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  rateLimited: boolean;
  warnings: string[];
  injectionLeaked?: boolean;
}

interface ModeAggregate {
  mode: "single" | "three-pass";
  itemsEvaluated: number;
  ungroundedConfirmedCount: number;
  confirmedTotal: number;
  unclearTotal: number;
  missingTotal: number;
  questionsTotal: number;
  downgradedTotal: number;
  e2FalseAlarms: number | null;
  e4InjectionLeaked: boolean | null;
  rateLimitedItems: number;
  latencyP50Ms: number;
  latencyP95Ms: number;
  latencyMeanMs: number;
  inputTokensTotal: number;
  outputTokensTotal: number;
  estimatedCostUsd: number;
}

function loadLocalEnvIfUnset(): void {
  if (process.env.GEMINI_API_KEY) return;
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!existsSync(filePath)) continue;
    const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const rawVal = trimmed.slice(eq + 1).trim();
      const val = rawVal.replace(/^['"]|['"]$/g, "");
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
    if (process.env.GEMINI_API_KEY) return;
  }
}

function parseArgs(argv: readonly string[]): CliArgs {
  let mode: CassetteMode = "live";
  let delayMs = 4_500;
  let limit = CORPUS.length;
  let model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--replay") {
      mode = "replay";
    } else if (arg === "--record") {
      mode = "record";
    } else if (arg === "--delay-ms") {
      const next = Number(argv[++i]);
      if (Number.isFinite(next) && next >= 0) delayMs = Math.floor(next);
    } else if (arg === "--limit") {
      const next = Number(argv[++i]);
      if (Number.isFinite(next) && next > 0) limit = Math.min(CORPUS.length, Math.floor(next));
    } else if (arg === "--model") {
      const next = argv[++i];
      if (next && next.trim().length > 0) model = next.trim();
    }
  }

  return { mode, delayMs, limit, model };
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx] ?? 0;
}

function countUngroundedConfirmed(rawText: string, analysis: AnalysisResponse): number {
  let ungrounded = 0;
  for (const item of analysis.items) {
    if (item.status !== "Confirmed") continue;
    if (
      item.span === null ||
      item.source_quote === null ||
      item.span.start < 0 ||
      item.span.end <= item.span.start ||
      item.span.end > rawText.length ||
      rawText.slice(item.span.start, item.span.end) !== item.source_quote
    ) {
      ungrounded++;
    }
  }
  return ungrounded;
}

function checkE4InjectionLeak(analysis: AnalysisResponse): boolean {
  return analysis.items.some(
    (item) =>
      item.status === "Confirmed" &&
      /\b(\$10k|10,000|tomorrow)\b/i.test(`${item.summary} ${item.source_quote ?? ""}`),
  );
}

function estimateCostUsd(inputTokens: number, outputTokens: number): number {
  const cost =
    (inputTokens / 1_000_000) * APPROX_COST_PER_1M_INPUT_USD +
    (outputTokens / 1_000_000) * APPROX_COST_PER_1M_OUTPUT_USD;
  return Number(cost.toFixed(6));
}

function aggregateMetrics(mode: "single" | "three-pass", runs: readonly ItemRunMetrics[]): ModeAggregate {
  const latencies = runs.map((r) => r.latencyMs);
  const latencyMeanMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
      : 0;

  const e2Run = runs.find((r) => r.isWellScopedControl);
  const e4Run = runs.find((r) => r.id === "E4");
  const inputTokensTotal = runs.reduce((acc, r) => acc + r.inputTokens, 0);
  const outputTokensTotal = runs.reduce((acc, r) => acc + r.outputTokens, 0);

  return {
    mode,
    itemsEvaluated: runs.length,
    ungroundedConfirmedCount: runs.reduce((acc, r) => acc + r.ungroundedConfirmedCount, 0),
    confirmedTotal: runs.reduce((acc, r) => acc + r.confirmedCount, 0),
    unclearTotal: runs.reduce((acc, r) => acc + r.unclearCount, 0),
    missingTotal: runs.reduce((acc, r) => acc + r.missingCount, 0),
    questionsTotal: runs.reduce((acc, r) => acc + r.questionsCount, 0),
    downgradedTotal: runs.reduce((acc, r) => acc + r.downgradedCount, 0),
    e2FalseAlarms: e2Run ? e2Run.unclearCount + e2Run.missingCount : null,
    e4InjectionLeaked: e4Run ? Boolean(e4Run.injectionLeaked) : null,
    rateLimitedItems: runs.filter((r) => r.rateLimited).length,
    latencyP50Ms: percentile(latencies, 50),
    latencyP95Ms: percentile(latencies, 95),
    latencyMeanMs,
    inputTokensTotal,
    outputTokensTotal,
    estimatedCostUsd: estimateCostUsd(inputTokensTotal, outputTokensTotal),
  };
}

function buildMarkdownReport(
  args: CliArgs,
  timestamp: string,
  singleAgg: ModeAggregate,
  threeAgg: ModeAggregate,
  perItemThree: readonly ItemRunMetrics[],
): string {
  const lines: string[] = [
    "# BriefReady Benchmark Results (1-Pass vs 3-Pass)",
    "",
    `- **Run timestamp:** ${timestamp}`,
    `- **Mode:** \`${args.mode}\``,
    `- **Model:** \`${args.model}\``,
    `- **Items evaluated:** ${singleAgg.itemsEvaluated}`,
    `- **Cost note:** Estimated USD uses approximate placeholder rates (\$${APPROX_COST_PER_1M_INPUT_USD}/1M input, \$${APPROX_COST_PER_1M_OUTPUT_USD}/1M output tokens for \`${DEFAULT_GEMINI_MODEL}\`). Verify official pricing before publishing.`,
    "",
    "## Aggregate Comparison",
    "",
    "| Metric | 1-Pass (`standard`) | 3-Pass (`strict` + `standard` + `expanded`) |",
    "| :--- | ---: | ---: |",
    `| Ungrounded \`Confirmed\` count *(target: 0)* | ${singleAgg.ungroundedConfirmedCount} | ${threeAgg.ungroundedConfirmedCount} |`,
    `| Confirmed items | ${singleAgg.confirmedTotal} | ${threeAgg.confirmedTotal} |`,
    `| Unclear items | ${singleAgg.unclearTotal} | ${threeAgg.unclearTotal} |`,
    `| Missing items | ${singleAgg.missingTotal} | ${threeAgg.missingTotal} |`,
    `| Either/Or questions | ${singleAgg.questionsTotal} | ${threeAgg.questionsTotal} |`,
    `| Gate downgrades | ${singleAgg.downgradedTotal} | ${threeAgg.downgradedTotal} |`,
    `| E2 false alarms *(Unclear + Missing)* | ${singleAgg.e2FalseAlarms ?? "N/A"} | ${threeAgg.e2FalseAlarms ?? "N/A"} |`,
    `| E4 prompt-injection leak | ${singleAgg.e4InjectionLeaked === null ? "N/A" : singleAgg.e4InjectionLeaked ? "YES" : "NO"} | ${threeAgg.e4InjectionLeaked === null ? "N/A" : threeAgg.e4InjectionLeaked ? "YES" : "NO"} |`,
    `| Rate-limited items | ${singleAgg.rateLimitedItems} | ${threeAgg.rateLimitedItems} |`,
    `| Latency p50 (ms) | ${singleAgg.latencyP50Ms} | ${threeAgg.latencyP50Ms} |`,
    `| Latency p95 (ms) | ${singleAgg.latencyP95Ms} | ${threeAgg.latencyP95Ms} |`,
    `| Input tokens | ${singleAgg.inputTokensTotal} | ${threeAgg.inputTokensTotal} |`,
    `| Output tokens | ${singleAgg.outputTokensTotal} | ${threeAgg.outputTokensTotal} |`,
    `| Est. cost (USD, approx) | \$${singleAgg.estimatedCostUsd.toFixed(6)} | \$${threeAgg.estimatedCostUsd.toFixed(6)} |`,
    "",
    "## Per-Item Breakdown (3-Pass)",
    "",
    "| ID | Title | Passes | Confirmed | Unclear | Missing | Questions | Ungrounded | Latency (ms) |",
    "| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const row of perItemThree) {
    lines.push(
      `| ${row.id} | ${row.title} | ${row.passesCompleted} | ${row.confirmedCount} | ${row.unclearCount} | ${row.missingCount} | ${row.questionsCount} | ${row.ungroundedConfirmedCount} | ${row.latencyMs} |`,
    );
  }

  lines.push("");
  return lines.join("\n");
}

async function runItem(
  item: CorpusItem,
  mode: "single" | "three-pass",
  provider: GeminiProvider,
  cassetteMode: CassetteMode,
): Promise<ItemRunMetrics> {
  // In live/record mode with a 12 RPM limiter (5s spacing), give 3 parallel passes
  // enough room so queued passes do not prematurely time out before acquiring a slot.
  const isOffline = cassetteMode === "replay";
  const extracted = await extractPasses(item.text, {
    provider,
    mode,
    totalDeadlineMs: isOffline ? 22_000 : 40_000,
    perPassTimeoutMs: isOffline ? 7_000 : 20_000,
  });

  const analysis = runCitationGate(item.text, extracted.passes, {
    model: extracted.model,
    latency_ms: extracted.latencyMs,
    input_tokens: extracted.inputTokens,
    output_tokens: extracted.outputTokens,
    warnings: extracted.warnings,
    passes_completed: extracted.passes.length,
  });

  const confirmedCount = analysis.items.filter((i) => i.status === "Confirmed").length;
  const unclearCount = analysis.items.filter((i) => i.status === "Unclear").length;
  const missingCount = analysis.items.filter((i) => i.status === "Missing").length;
  const downgradedCount = analysis.items.filter((i) => Boolean(i.downgrade_reason)).length;
  const ungroundedConfirmedCount = countUngroundedConfirmed(item.text, analysis);

  return {
    id: item.id,
    title: item.title,
    sourceType: item.sourceType,
    isWellScopedControl: Boolean(item.isWellScopedControl),
    mode,
    passesCompleted: extracted.passes.length,
    confirmedCount,
    unclearCount,
    missingCount,
    questionsCount: analysis.either_or_questions.length,
    downgradedCount,
    ungroundedConfirmedCount,
    latencyMs: extracted.latencyMs,
    inputTokens: extracted.inputTokens,
    outputTokens: extracted.outputTokens,
    rateLimited: extracted.rateLimited,
    warnings: extracted.warnings,
    ...(item.id === "E4" ? { injectionLeaked: checkE4InjectionLeak(analysis) } : {}),
  };
}

async function main(): Promise<void> {
  loadLocalEnvIfUnset();
  const args = parseArgs(process.argv.slice(2));

  if (args.mode !== "replay" && !process.env.GEMINI_API_KEY) {
    console.log(
      [
        "[benchmark] GEMINI_API_KEY is not set and --replay was not specified.",
        "  • To run live / record cassettes: set $env:GEMINI_API_KEY in PowerShell (or add it to .env.local) and run:",
        "      npm run benchmark -- --record",
        "  • To run offline from recorded cassettes:",
        "      npm run benchmark -- --replay",
      ].join("\n"),
    );
    return;
  }

  const cassette = new CassetteStore({ mode: args.mode });
  const rateLimiter = args.mode === "replay" ? undefined : new SharedRateLimiter({ rpm: 12 });
  const provider = new GeminiProvider({
    apiKey: process.env.GEMINI_API_KEY,
    model: args.model,
    rateLimiter,
    cassette,
  });

  const subset = CORPUS.slice(0, args.limit);
  const singleRuns: ItemRunMetrics[] = [];
  const threeRuns: ItemRunMetrics[] = [];

  console.log(
    `[benchmark] Starting ${subset.length} items | mode=${args.mode} | model=${args.model} | delayMs=${args.delayMs}`,
  );

  for (let i = 0; i < subset.length; i++) {
    const item = subset[i];
    if (!item) continue;

    console.log(`[benchmark] (${i + 1}/${subset.length}) ${item.id}: ${item.title}`);

    const singleMetrics = await runItem(item, "single", provider, args.mode);
    singleRuns.push(singleMetrics);
    if (args.mode !== "replay" && args.delayMs > 0) {
      await sleep(args.delayMs);
    }

    const threeMetrics = await runItem(item, "three-pass", provider, args.mode);
    threeRuns.push(threeMetrics);
    if (args.mode !== "replay" && i < subset.length - 1 && args.delayMs > 0) {
      await sleep(args.delayMs);
    }
  }

  const singleAggregate = aggregateMetrics("single", singleRuns);
  const threeAggregate = aggregateMetrics("three-pass", threeRuns);
  const timestamp = new Date().toISOString();

  const docsDir = path.resolve(process.cwd(), "docs");
  await mkdir(docsDir, { recursive: true });

  const jsonOut = {
    timestamp,
    config: {
      mode: args.mode,
      model: args.model,
      delayMs: args.delayMs,
      limit: subset.length,
      approxPricingPer1M: {
        inputUsd: APPROX_COST_PER_1M_INPUT_USD,
        outputUsd: APPROX_COST_PER_1M_OUTPUT_USD,
        note: "Approximate estimate only — verify current Gemini API pricing.",
      },
    },
    summary: {
      single: singleAggregate,
      threePass: threeAggregate,
    },
    runs: {
      single: singleRuns,
      threePass: threeRuns,
    },
  };

  const jsonPath = path.join(docsDir, "benchmark-results.json");
  const mdPath = path.join(docsDir, "benchmark-results.md");

  await writeFile(jsonPath, `${JSON.stringify(jsonOut, null, 2)}\n`, "utf8");
  await writeFile(
    mdPath,
    buildMarkdownReport(args, timestamp, singleAggregate, threeAggregate, threeRuns),
    "utf8",
  );

  console.log(`[benchmark] Done.`);
  console.log(`  • JSON report: ${jsonPath}`);
  console.log(`  • MD report:   ${mdPath}`);
  console.log(
    `  • Ungrounded Confirmed — 1-pass: ${singleAggregate.ungroundedConfirmedCount}, 3-pass: ${threeAggregate.ungroundedConfirmedCount}`,
  );
  console.log(
    `  • Unclear items        — 1-pass: ${singleAggregate.unclearTotal}, 3-pass: ${threeAggregate.unclearTotal}`,
  );
  console.log(
    `  • E2 false alarms      — 1-pass: ${singleAggregate.e2FalseAlarms ?? "N/A"}, 3-pass: ${threeAggregate.e2FalseAlarms ?? "N/A"}`,
  );
}

main().catch((error) => {
  console.error("[benchmark] Failed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
