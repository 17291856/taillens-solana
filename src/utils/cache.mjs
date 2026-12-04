/**
 * In-memory TTL cache with in-flight promise deduplication and stale-on-rate-limit fallback.
 * Strictly caches real upstream responses; never generates synthetic data.
 */
export class TtlCache {
  constructor({ maxEntries = 500, now = () => Date.now() } = {}) {
    this.maxEntries = maxEntries;
    this.now = now;
    this.store = new Map();
    this.inFlight = new Map();
    this.hits = 0;
    this.misses = 0;
    this.staleServes = 0;
  }

  _evictIfNeeded() {
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  async getOrFetch(key, ttlMs, fetcher) {
    const current = this.now();
    const existing = this.store.get(key);
    if (existing && current < existing.expiresAt) {
      this.hits += 1;
      return {
        value: existing.value,
        cached: true,
        stale: false,
        fetchedAt: existing.fetchedAt,
      };
    }

    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    this.misses += 1;
    const promise = (async () => {
      try {
        const value = await fetcher();
        const fetchedAt = new Date(this.now()).toISOString();
        this._evictIfNeeded();
        this.store.set(key, {
          value,
          fetchedAt,
          expiresAt: this.now() + ttlMs,
        });
        return {
          value,
          cached: false,
          stale: false,
          fetchedAt,
        };
      } catch (err) {
        if (existing && (err?.status === 429 || err?.isTransient)) {
          this.staleServes += 1;
          return {
            value: existing.value,
            cached: true,
            stale: true,
            fetchedAt: existing.fetchedAt,
          };
        }
        throw err;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  stats() {
    return {
      entries: this.store.size,
      inFlight: this.inFlight.size,
      hits: this.hits,
      misses: this.misses,
      staleServes: this.staleServes,
    };
  }
}
