import { Router, type Request, type Response, type NextFunction } from "express"
import { capturedMail, devMailboxEnabled } from "../config/mailer"

const router = Router()

// Uses the raw socket address, not req.ip, so X-Forwarded-For can't fake a local caller.
// The Next.js dev server proxies /api from the same machine, so local browsers pass.
const isLoopback = (address: string | undefined) =>
  address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1"

// The dev inbox shows password-reset and confirmation links, so it only exists when no
// SMTP server is configured, outside production, and for requests from this machine.
const devOnly = (req: Request, res: Response, next: NextFunction) => {
  if (!devMailboxEnabled() || !isLoopback(req.socket.remoteAddress)) {
    return res.status(404).json({ message: "Not found" })
  }
  res.set("Cache-Control", "no-store")
  next()
}

router.get("/mail", devOnly, (req, res) => {
  res.json({ data: capturedMail() })
})

export default router
