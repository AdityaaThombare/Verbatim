/**
 * Sliding-window rate limiter ported from Pramana's `SharedRateLimiter` pattern
 * (see DISCLOSURES.md). Safe for concurrent callers within a single Node event
 * loop via promise-chain serialization (mutex) and non-blocking `tryAcquire()`
 * for serverless per-IP route limiting.
 */

export interface SharedRateLimiterOptions {
  /** Maximum requests allowed per rolling 60-second window. Default: 12. */
  rpm?: number;
  /** Window duration in milliseconds. Default: 60_000. */
  windowMs?: number;
  /** Minimum spacing between consecutive requests. Default: ceil(windowMs / rpm). */
  minSpacingMs?: number;
  /** Optional clock override for deterministic unit tests. */
  now?: () => number;
}

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_RPM = 12;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error("Rate limit wait aborted."));
      return;
    }

    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("Rate limit wait aborted."));
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export class SharedRateLimiter {
  readonly rpm: number;
  readonly windowMs: number;
  readonly minSpacingMs: number;

  private readonly now: () => number;
  private readonly timestamps: number[] = [];
  private lastGrantedAt = 0;
  private queue: Promise<void> = Promise.resolve();

  constructor(options: SharedRateLimiterOptions = {}) {
    this.rpm = Math.max(1, Math.floor(options.rpm ?? DEFAULT_RPM));
    this.windowMs = Math.max(1_000, Math.floor(options.windowMs ?? DEFAULT_WINDOW_MS));
    this.minSpacingMs = Math.max(
      0,
      Math.floor(options.minSpacingMs ?? Math.ceil(this.windowMs / this.rpm)),
    );
    this.now = options.now ?? (() => Date.now());
  }

  /** Drops timestamps that have fallen outside the rolling window. */
  private prune(currentMs: number): void {
    const cutoff = currentMs - this.windowMs;
    while (this.timestamps.length > 0) {
      const oldest = this.timestamps[0];
      if (oldest === undefined || oldest > cutoff) break;
      this.timestamps.shift();
    }
  }

  /** Returns milliseconds until the next slot becomes available without mutating state. */
  peekWaitMs(atMs?: number): number {
    const currentMs = atMs ?? this.now();
    this.prune(currentMs);

    let spacingWait = 0;
    if (this.lastGrantedAt > 0 && this.minSpacingMs > 0) {
      spacingWait = Math.max(0, this.lastGrantedAt + this.minSpacingMs - currentMs);
    }

    let windowWait = 0;
    if (this.timestamps.length >= this.rpm) {
      const oldest = this.timestamps[0];
      if (oldest !== undefined) {
        windowWait = Math.max(0, oldest + this.windowMs - currentMs);
      }
    }

    return Math.max(spacingWait, windowWait);
  }

  /**
   * Non-blocking check suitable for HTTP per-IP limiting.
   * Returns `true` and consumes a slot if allowed; returns `false` otherwise.
   */
  tryAcquire(atMs?: number): boolean {
    const currentMs = atMs ?? this.now();
    const waitMs = this.peekWaitMs(currentMs);
    if (waitMs > 0) return false;
    this.timestamps.push(currentMs);
    this.lastGrantedAt = currentMs;
    return true;
  }

  /** Seconds/ms hint suitable for Retry-After responses when `tryAcquire()` fails. */
  getRetryAfterMs(atMs?: number): number {
    return this.peekWaitMs(atMs);
  }

  /**
   * Async mutex-serialized acquire that waits until both the sliding window
   * and minimum spacing permit a request.
   */
  async acquire(signal?: AbortSignal): Promise<void> {
    let release!: () => void;
    const prev = this.queue;
    this.queue = new Promise<void>((resolve) => {
      release = resolve;
    });

    await prev;
    try {
      while (true) {
        if (signal?.aborted) {
          throw signal.reason ?? new Error("Rate limit wait aborted.");
        }
        const currentMs = this.now();
        const waitMs = this.peekWaitMs(currentMs);
        if (waitMs <= 0) {
          this.timestamps.push(currentMs);
          this.lastGrantedAt = currentMs;
          return;
        }
        await sleep(waitMs, signal);
      }
    } finally {
      release();
    }
  }
}

export interface KeyedRateLimiterOptions extends SharedRateLimiterOptions {
  /** Idle key eviction ceiling in memory (serverless warm instances). Default: 500. */
  maxKeys?: number;
}

/**
 * Convenience per-IP wrapper built on top of `SharedRateLimiter`.
 * Keeps memory bounded by evicting stale keys when `maxKeys` is exceeded.
 */
export class KeyedRateLimiter {
  private readonly options: SharedRateLimiterOptions;
  private readonly maxKeys: number;
  private readonly now: () => number;
  private readonly buckets = new Map<string, { limiter: SharedRateLimiter; lastSeen: number }>();

  constructor(options: KeyedRateLimiterOptions = {}) {
    this.options = options;
    this.maxKeys = Math.max(16, Math.floor(options.maxKeys ?? 500));
    this.now = options.now ?? (() => Date.now());
  }

  private getBucket(key: string): SharedRateLimiter {
    const normalized = key.trim() || "unknown";
    const currentMs = this.now();
    const existing = this.buckets.get(normalized);
    if (existing) {
      existing.lastSeen = currentMs;
      return existing.limiter;
    }

    if (this.buckets.size >= this.maxKeys) {
      const windowMs = this.options.windowMs ?? DEFAULT_WINDOW_MS;
      for (const [k, entry] of this.buckets) {
        if (currentMs - entry.lastSeen > windowMs) {
          this.buckets.delete(k);
        }
      }
      if (this.buckets.size >= this.maxKeys) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) {
          this.buckets.delete(oldestKey);
        }
      }
    }

    const limiter = new SharedRateLimiter({ ...this.options, now: this.now });
    this.buckets.set(normalized, { limiter, lastSeen: currentMs });
    return limiter;
  }

  tryAcquire(key: string): boolean {
    return this.getBucket(key).tryAcquire();
  }

  getRetryAfterMs(key: string): number {
    return this.getBucket(key).getRetryAfterMs();
  }
}
