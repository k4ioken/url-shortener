import redis, { isRedisReady, redisEnabled } from "../config/redis"

/** expires_at: epoch ms, or null for links that never expire. */
export type CachedUrl = { id: number; original_url: string; expires_at: number | null }

const TTL_SECONDS = 3600
const key = (shortCode: string) => `url:${shortCode}`

// Codes whose invalidation failed while Redis was down. They're never served from
// cache, and are deleted as soon as Redis reconnects.
const pendingInvalidation = new Set<string>()

const flushPending = async () => {
  if (!pendingInvalidation.size) return
  const codes = [...pendingInvalidation]
  try {
    await redis.del(...codes.map(key))
    codes.forEach((c) => pendingInvalidation.delete(c))
  } catch {
    // still down; retried on the next reconnect
  }
}
redis.on("ready", () => void flushPending())

export const getCachedUrl = async (shortCode: string): Promise<CachedUrl | null> => {
  if (!isRedisReady() || pendingInvalidation.has(shortCode)) return null
  try {
    const raw = await redis.get(key(shortCode))
    if (!raw) return null
    const entry = JSON.parse(raw) as Partial<CachedUrl>
    // Entries from before expiry support lack expires_at: treat as a miss
    if (entry.expires_at === undefined || typeof entry.id !== "number" || !entry.original_url) return null
    return entry as CachedUrl
  } catch {
    return null
  }
}

export const setCachedUrl = async (shortCode: string, value: CachedUrl) => {
  if (!isRedisReady() || pendingInvalidation.has(shortCode)) return
  // Never keep an entry past the link's expiry
  const ttl = value.expires_at === null ? TTL_SECONDS : Math.min(TTL_SECONDS, Math.floor((value.expires_at - Date.now()) / 1000))
  if (ttl <= 0) return
  try {
    await redis.set(key(shortCode), JSON.stringify(value), "EX", ttl)
  } catch {
    // cache is best effort
  }
}

/** Drops cached redirects. Never throws; retries after a reconnect if Redis is down. */
export const invalidateUrls = async (shortCodes: string[]) => {
  if (!shortCodes.length || !redisEnabled) return
  try {
    if (!isRedisReady()) throw new Error("Redis not ready")
    await redis.del(...shortCodes.map(key))
  } catch {
    shortCodes.forEach((c) => pendingInvalidation.add(c))
  }
}
