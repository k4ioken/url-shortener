import express from "express"
import cors from "cors"
import helmet from "helmet"
import urlRoutes from "./routes/url.routes"
import authRoutes from "./routes/auth.routes"
import devRoutes from "./routes/dev.routes"
import pool from "./config/db"
import redis, { redisEnabled } from "./config/redis"

const app = express()

// Which proxies may set X-Forwarded-For. The default trusts only loopback (the Next.js
// proxy on the same machine), so a client hitting the API directly can't spoof its IP.
// Configure for other setups, e.g. TRUST_PROXY=uniquelocal when Next runs in another
// container on a Docker network, or TRUST_PROXY=1 (hop count) behind a load balancer.
const parseTrustProxy = (value: string | undefined): boolean | number | string => {
  if (!value) return "loopback"
  if (value === "true") return true
  if (value === "false") return false
  return /^\d+$/.test(value) ? Number(value) : value
}
app.set("trust proxy", parseTrustProxy(process.env.TRUST_PROXY))

const corsOptions = {
  origin: process.env.CORS_ORIGIN || "http://localhost:3000",
  credentials: true,
}

app.use(helmet())
app.use(cors(corsOptions))
app.use(express.json({ limit: "10kb" }))

app.get("/", (req, res) => {
  res.send("URL Shortener API is running")
})

const withTimeout = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))])

const check = async (fn: () => Promise<unknown>) => {
  const started = Date.now()
  try {
    await withTimeout(fn(), 2000)
    return { status: "up" as const, latencyMs: Date.now() - started }
  } catch {
    return { status: "down" as const }
  }
}

// 200 "ok" when everything is up (or Redis isn't configured), 200 "degraded" when
// only Redis is down (the app keeps working without it), 503 "down" when Postgres is
// unreachable.
app.get("/health", async (req, res) => {
  const [database, cache] = await Promise.all([
    check(() => pool.query("SELECT 1")),
    redisEnabled ? check(() => redis.ping()) : Promise.resolve({ status: "disabled" as const }),
  ])
  const status = database.status === "down" ? "down" : cache.status === "down" ? "degraded" : "ok"
  res
    .status(status === "down" ? 503 : 200)
    .set("Cache-Control", "no-store")
    .json({ status, uptimeSeconds: Math.round(process.uptime()), checks: { database, redis: cache } })
})

app.use("/auth", authRoutes)
app.use("/dev", devRoutes)
app.use("/", urlRoutes)

export default app
