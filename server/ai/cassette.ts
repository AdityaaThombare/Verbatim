/**
 * Deterministic prompt-response cassette store ported from Pramana's
 * `CassetteStore` pattern (see DISCLOSURES.md).
 *
 * Modes:
 *  - `live`:   bypass cassette entirely (default for production runtime).
 *  - `replay`: read strictly from `fixtures/cassettes/<key>.json`; throw on miss.
 *  - `record`: return cached entry if present; otherwise call live and persist.
 *
 * Security: never persist API keys, tokens, or auth headers to cassette files.
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type CassetteMode = "live" | "replay" | "record";

export interface CassetteEntry {
  key: string;
  model: string;
  createdAt: string;
  rawText: string;
  inputTokens?: number;
  outputTokens?: number;
  metadata?: Record<string, string | number | boolean | null>;
}

export class CassetteMissError extends Error {
  readonly key: string;
  readonly filePath: string;

  constructor(key: string, filePath: string) {
    super(`Cassette miss for key ${key} (expected ${filePath}). Run with --record to populate.`);
    this.name = "CassetteMissError";
    this.key = key;
    this.filePath = filePath;
  }
}

const SECRET_KEY_PATTERN = /(api[_-]?key|authorization|bearer|secret|password|token|cookie)/i;

/** Recursively canonicalizes JSON values with sorted object keys for stable hashing. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const pairs: string[] = [];
  for (const key of sortedKeys) {
    const val = record[key];
    if (val === undefined) continue;
    pairs.push(`${JSON.stringify(key)}:${canonicalJson(val)}`);
  }
  return `{${pairs.join(",")}}`;
}

/** Computes a deterministic SHA-256 hex key from a canonical request descriptor. */
export function hashCassetteKey(descriptor: Record<string, unknown>): string {
  return createHash("sha256").update(canonicalJson(descriptor)).digest("hex").slice(0, 24);
}

function sanitizeMetadata(
  metadata?: Record<string, string | number | boolean | null>,
): Record<string, string | number | boolean | null> | undefined {
  if (!metadata) return undefined;
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(metadata)) {
    if (SECRET_KEY_PATTERN.test(k)) continue;
    if (typeof v === "string" && /(AIza[0-9A-Za-z_-]{20,}|Bearer\s+\S+)/i.test(v)) continue;
    clean[k] = v;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

export interface CassetteStoreOptions {
  mode?: CassetteMode;
  dir?: string;
}

export class CassetteStore {
  readonly mode: CassetteMode;
  readonly dir: string;

  constructor(options: CassetteStoreOptions = {}) {
    this.mode = options.mode ?? "live";
    this.dir = options.dir ?? path.resolve(process.cwd(), "fixtures", "cassettes");
  }

  getFilePath(key: string): string {
    const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, "");
    return path.join(this.dir, `${safeKey}.json`);
  }

  async read(key: string): Promise<CassetteEntry | null> {
    if (this.mode === "live") return null;

    const filePath = this.getFilePath(key);
    try {
      const content = await readFile(filePath, "utf8");
      const parsed = JSON.parse(content) as CassetteEntry;
      if (typeof parsed.rawText !== "string" || typeof parsed.model !== "string") {
        throw new Error(`Invalid cassette schema at ${filePath}`);
      }
      return parsed;
    } catch (error) {
      const isNotFound =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === "ENOENT";

      if (isNotFound) {
        if (this.mode === "replay") {
          throw new CassetteMissError(key, filePath);
        }
        return null;
      }
      throw error;
    }
  }

  async write(entry: Omit<CassetteEntry, "createdAt">): Promise<void> {
    if (this.mode !== "record") return;

    await mkdir(this.dir, { recursive: true });
    const filePath = this.getFilePath(entry.key);
    const payload: CassetteEntry = {
      key: entry.key,
      model: entry.model,
      createdAt: new Date().toISOString(),
      rawText: entry.rawText,
      ...(entry.inputTokens !== undefined ? { inputTokens: entry.inputTokens } : {}),
      ...(entry.outputTokens !== undefined ? { outputTokens: entry.outputTokens } : {}),
      ...(sanitizeMetadata(entry.metadata) ? { metadata: sanitizeMetadata(entry.metadata) } : {}),
    };

    await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  }
}
