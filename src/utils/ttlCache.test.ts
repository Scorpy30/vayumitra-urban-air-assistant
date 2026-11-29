import { describe, expect, it, vi } from 'vitest';
import { TtlCache } from './ttlCache';

describe('TtlCache', () => {
  it('returns cached values within TTL and expires them afterwards', () => {
    vi.useFakeTimers();
    const cache = new TtlCache<number>(1000);
    cache.set('delhi', 320);

    expect(cache.get('delhi')).toBe(320);
    vi.advanceTimersByTime(1001);
    expect(cache.get('delhi')).toBeUndefined();

    cache.set('mumbai', 150);
    cache.clear();
    expect(cache.get('mumbai')).toBeUndefined();
    vi.useRealTimers();
  });
});

