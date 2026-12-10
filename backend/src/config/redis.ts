import Redis, { RedisOptions } from "ioredis"

const base: RedisOptions = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: Number(process.env.REDIS_PORT || 6379),
  connectTimeout: 2000,
  // Keep reconnecting in the background, backing off to one attempt every 5s
  retryStrategy: (attempt) => Math.min(attempt * 500, 5000),
}

/**
 * Cache + rate limiting. Fails fast while Redis is unreachable (no offline queue),
 * so callers fall back to Postgres / in-memory limits instead of hanging.
 */
const redis = new Redis({
  ...base,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
})

/** BullMQ needs its own connection with maxRetriesPerRequest: null. */
export const queueConnection = new Redis({
  ...base,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
})

export const isRedisReady = () => redis.status === "ready"
export const isQueueReady = () => queueConnection.status === "ready"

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
