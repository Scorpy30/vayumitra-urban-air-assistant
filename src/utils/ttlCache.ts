interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Generic in-memory Time-To-Live (TTL) cache to minimize redundant upstream API requests.
 */
export class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly ttlMs: number;

  constructor(ttlMs: number) {
    this.ttlMs = ttlMs;
  }

  /**
   * Returns a cached entry if present and unexpired; otherwise undefined.
   */
  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  /**
   * Stores a value under `key` with the configured TTL.
   */
  set(key: string, value: T): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  /**
   * Clears all cached entries.
   */
  clear(): void {
    this.store.clear();
  }
}

