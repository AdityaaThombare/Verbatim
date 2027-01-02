/**
 * Pure JS/TS deterministic hashing & ID helpers.
 * Intentionally free of any Node builtins (`node:crypto`) so browser bundles
 * importing `fallback.ts` or `quoteMatcher.ts` behave identically to Node.
 *
 * Inspired by Custodian `core/ids.py`.
 */

const FNV_OFFSET_32 = 0x811c9dc5;
const FNV_PRIME_32 = 0x01000193;

/** Computes an unsigned 32-bit FNV-1a hash of a UTF-16/UTF-8 string. */
export function fnv1a32(input: string): number {
  let hash = FNV_OFFSET_32;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME_32);
  }
  return hash >>> 0;
}

/** Computes an unsigned 32-bit DJB2 hash (used alongside FNV-1a for lower collision rate). */
export function djb2_32(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0;
  }
  return hash >>> 0;
}

/**
 * Returns a deterministic lowercase hex digest combining FNV-1a and DJB2.
 * Defaults to 8 hex chars; supports 1..16 hex chars.
 */
export function shortHash(input: string, length = 8): string {
  const safeLen = Math.max(1, Math.min(16, Math.trunc(length)));
  const partA = fnv1a32(input).toString(16).padStart(8, "0");
  const partB = djb2_32(input).toString(16).padStart(8, "0");
  return (partA + partB).slice(0, safeLen);
}

/** Builds a stable, deterministic, URL-safe ID from a prefix and arbitrary seed. */
export function makeStableId(prefix: string, seed: string, hashLength = 8): string {
  const cleanPrefix = prefix.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "_") || "id";
  return `${cleanPrefix}_${shortHash(seed, hashLength)}`;
}
