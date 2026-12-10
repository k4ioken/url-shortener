import { Request } from "express"

/**
 * The caller's IP as resolved by Express's `trust proxy` setting (see app.ts).
 * Never read X-Forwarded-For directly: clients can put anything in it.
 */
const getClientIp = (req: Request): string | null => {
  const ip = req.ip || req.socket.remoteAddress || ""
  return ip.replace(/^::ffff:/i, "") || null
}

export default getClientIp
