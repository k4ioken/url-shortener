import redis, { isRedisReady } from "../config/redis"

export type CachedUrl = { id: number; original_url: string }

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
    return raw ? (JSON.parse(raw) as CachedUrl) : null
  } catch {
    return null
  }
}

export const setCachedUrl = async (shortCode: string, value: CachedUrl) => {
  if (!isRedisReady() || pendingInvalidation.has(shortCode)) return
  try {
    await redis.set(key(shortCode), JSON.stringify(value), "EX", TTL_SECONDS)
  } catch {
    // cache is best effort
  }
}

/** Drops cached redirects. Never throws; retries after a reconnect if Redis is down. */
export const invalidateUrls = async (shortCodes: string[]) => {
  if (!shortCodes.length) return
  try {
    if (!isRedisReady()) throw new Error("Redis not ready")
    await redis.del(...shortCodes.map(key))
  } catch {
    shortCodes.forEach((c) => pendingInvalidation.add(c))
  }
}
