import { Request, Response, NextFunction } from "express"
import redis from "../config/redis"

export const createRateLimiter = (limit: number, windowSeconds: number) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0] || req.ip || "unknown_ip"
      // Use route path as prefix, stripping out dynamic params for broader limits if needed, 
      // but for simplicity we'll just use the route definition if we can, or originalUrl as fallback.
      const routePath = req.route ? req.route.path : req.originalUrl;
      const key = `ratelimit:${routePath}:${ip}`

      const current = await redis.incr(key)
      
      if (current === 1) {
        await redis.expire(key, windowSeconds)
      }

      const ttl = await redis.ttl(key)
      
      res.setHeader("X-RateLimit-Limit", limit)
      res.setHeader("X-RateLimit-Remaining", Math.max(0, limit - current))
      res.setHeader("X-RateLimit-Reset", Math.floor(Date.now() / 1000) + ttl)

      if (current > limit) {
        res.setHeader("Retry-After", ttl)
        return res.status(429).json({
          message: "Too many requests, please try again later."
        })
      }

      next()
    } catch (error) {
      console.error("Rate limiter error:", error)
      next() // Bypass rate limiting on Redis failure to avoid bringing down the app
    }
  }
}
