import { Request, Response, NextFunction } from "express"
import { COOKIE_NAME, readCookie, verifyToken } from "../utils/authToken"

// On success, the authenticated user's id is available as res.locals.userId
export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const token = readCookie(req.headers.cookie, COOKIE_NAME)
  const userId = token ? verifyToken(token) : null

  if (!userId) {
    return res.status(401).json({ message: "Authentication required" })
  }

  res.locals.userId = userId
  next()
}
