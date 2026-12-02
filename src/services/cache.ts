import { TwoTierCache, type CacheFetchResult } from '../core/cache';
import type { StoredSession } from '../auth/session';

export const DEFAULT_USER_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes short-lived per-user cache

/**
 * Computes a collision-resistant, per-session isolated user cache namespace.
 * Guarantees two students can never read each other's cached academic data.
 */
export function computeSessionCacheKey(session: Pick<StoredSession, 'registerNumber' | 'name' | 'exp'>): string {
  return TwoTierCache.hashUserKey(
    JSON.stringify([session.registerNumber, session.name, session.exp])
  );
}

export class UserScopedCache {
  private readonly store: TwoTierCache;

  constructor(store?: TwoTierCache) {
    this.store = store ?? new TwoTierCache();
  }

  getOrFetch<T>(
    session: Pick<StoredSession, 'registerNumber' | 'name' | 'exp'>,
    sectionKey: string,
    fetcher: () => Promise<T>,
    options?: { ttlMs?: number; forceRefresh?: boolean }
  ): Promise<CacheFetchResult<T>> {
    const userHash = computeSessionCacheKey(session);
    return this.store.getOrFetch(
      userHash,
      sectionKey,
      options?.ttlMs ?? DEFAULT_USER_CACHE_TTL_MS,
      fetcher,
      { forceRefresh: options?.forceRefresh }
    );
  }

  clearSession(session: Pick<StoredSession, 'registerNumber' | 'name' | 'exp'>): void {
    this.store.clearUser(computeSessionCacheKey(session));
  }

  stats() {
    return this.store.stats();
  }
}
