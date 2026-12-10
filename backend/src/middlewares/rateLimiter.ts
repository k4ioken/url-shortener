import { Request, Response, NextFunction } from "express"
import redis, { isRedisReady } from "../config/redis"
import getClientIp from "../utils/clientIp"

// Per-process fixed windows, used only while Redis is unavailable so limits
// (login, signup, password reset) keep working instead of failing open.
const memory = new Map<string, { count: number; resetAt: number }>()
setInterval(() => {
  const now = Date.now()
  for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k)
}, 60_000).unref()

const hitMemory = (key: string, windowSeconds: number) => {
  const now = Date.now()
  let entry = memory.get(key)
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowSeconds * 1000 }
    memory.set(key, entry)
  }
  entry.count++
  return { current: entry.count, ttl: Math.ceil((entry.resetAt - now) / 1000) }
}

const hitRedis = async (key: string, windowSeconds: number) => {
  const current = await redis.incr(key)
  if (current === 1) await redis.expire(key, windowSeconds)
  let ttl = await redis.ttl(key)
  if (ttl < 0) {
    // Key lost its expiry (e.g. the EXPIRE after INCR failed): restore it
    await redis.expire(key, windowSeconds)
    ttl = windowSeconds
  }
  return { current, ttl }
}

export const createRateLimiter = (limit: number, windowSeconds: number) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req) ?? "unknown_ip"
    const routePath = req.route ? req.route.path : req.originalUrl
    const key = `ratelimit:${routePath}:${ip}`

    let result: { current: number; ttl: number }
    try {
      result = isRedisReady() ? await hitRedis(key, windowSeconds) : hitMemory(key, windowSeconds)
    } catch {
      result = hitMemory(key, windowSeconds)
    }
    const { current, ttl } = result

    res.setHeader("X-RateLimit-Limit", limit)
    res.setHeader("X-RateLimit-Remaining", Math.max(0, limit - current))
    res.setHeader("X-RateLimit-Reset", Math.floor(Date.now() / 1000) + ttl)

    if (current > limit) {
      res.setHeader("Retry-After", ttl)
      return res.status(429).json({ message: "Too many requests, please try again later." })
    }
    next()
  }
}
