import { Request, Response, NextFunction } from "express"
import { isEmailVerifiedService } from "../services/auth.service"

// Use after requireAuth. Creating or redirecting links needs a confirmed email,
// which keeps throwaway sign-ups from being used to spread links.
export const requireVerified = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (await isEmailVerifiedService(res.locals.userId)) return next()
    return res.status(403).json({ message: "Confirm your email to create or edit links", code: "EMAIL_NOT_VERIFIED" })
  } catch (error) {
    console.error("Error checking email verification:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}
