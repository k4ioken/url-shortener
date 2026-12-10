import Redis, { RedisOptions } from "ioredis"

/*
 * Redis is optional. Configure it with REDIS_URL (e.g. rediss://default:pass@host:6379
 * for a hosted provider; rediss:// turns on TLS) or REDIS_HOST/REDIS_PORT. Locally it
 * defaults to 127.0.0.1:6379; in production it is off unless configured, and
 * REDIS_DISABLED=true turns it off anywhere. Without it: no cache, in-memory rate
 * limits, clicks written straight to Postgres.
 */
const url = process.env.REDIS_URL
export const redisEnabled =
  process.env.REDIS_DISABLED !== "true" &&
  (!!url || !!process.env.REDIS_HOST || process.env.NODE_ENV !== "production")

const base: RedisOptions = {
  connectTimeout: 2000,
  // Keep reconnecting in the background, backing off to one attempt every 5s
  retryStrategy: (attempt) => Math.min(attempt * 500, 5000),
  // When disabled, the clients are created but never connect
  lazyConnect: !redisEnabled,
}

const createClient = (options: RedisOptions) =>
  url
    ? new Redis(url, { ...base, ...options })
    : new Redis({
        ...base,
        host: process.env.REDIS_HOST || "127.0.0.1",
        port: Number(process.env.REDIS_PORT || 6379),
        ...options,
      })

/**
 * Cache + rate limiting. Fails fast while Redis is unreachable (no offline queue),
 * so callers fall back to Postgres / in-memory limits instead of hanging.
 */
const redis = createClient({
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
})

/** BullMQ needs its own connection with maxRetriesPerRequest: null. */
export const queueConnection = createClient({
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
})

export const isRedisReady = () => redisEnabled && redis.status === "ready"
export const isQueueReady = () => redisEnabled && queueConnection.status === "ready"

if (!redisEnabled) {
  console.log("Redis not configured: cache off, in-memory rate limits, direct click logging.")
}

// Log state changes once instead of an error on every reconnect attempt
let down = false
const onError = (err: Error) => {
  if (down) return
  down = true
  console.warn(`Redis unavailable (${err.message}). Falling back: cache off, in-memory rate limits, direct click logging.`)
}
redis.on("error", onError)
queueConnection.on("error", () => {}) // reported through the main connection
redis.on("ready", () => {
  if (down) console.log("Redis reconnected")
  down = false
})

export default redis
