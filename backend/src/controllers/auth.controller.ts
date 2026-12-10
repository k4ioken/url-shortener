import { Request, Response } from "express"
import {
  registerUserService,
  loginUserService,
  googleLoginService,
  getUserByIdService,
  updateProfileService,
  changePasswordService,
  deleteUserService,
  createPasswordResetService,
  resetPasswordService,
  createVerificationService,
  verifyEmailService,
  getUserEmailService,
} from "../services/auth.service"
import { sendMailInBackground } from "../config/mailer"
import { frontendUrl, verificationEmail, passwordResetEmail, passwordChangedEmail } from "../utils/emails"
import { invalidateUrls } from "../utils/cache"
import { setAuthCookie, clearAuthCookie, readCookie, verifyToken, COOKIE_NAME } from "../utils/authToken"

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const normalizeEmail = (value: unknown): string | null => {
  if (typeof value !== "string") return null
  const email = value.trim().toLowerCase()
  return email.length <= 254 && EMAIL_REGEX.test(email) ? email : null
}

// Best effort: the account exists either way, and the user can resend from the app
const sendVerification = async (userId: number) => {
  try {
    const { token, email } = await createVerificationService(userId)
    sendMailInBackground(verificationEmail(email, `${frontendUrl()}/verify-email?token=${token}`), "verification")
  } catch (error: any) {
    if (error.message !== "TOO_SOON" && error.message !== "ALREADY_VERIFIED") {
      console.error("Error creating verification token:", error)
    }
  }
}

export const register = async (req: Request, res: Response) => {
  try {
    const email = normalizeEmail(req.body?.email)
    const { password, name } = req.body ?? {}

    if (!email) {
      return res.status(400).json({ message: "Please provide a valid email" })
    }
    // bcrypt only uses the first 72 bytes
    if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: "Password must be 8-72 characters" })
    }
    if (name !== undefined && (typeof name !== "string" || name.length > 100)) {
      return res.status(400).json({ message: "Invalid name" })
    }

    const user = await registerUserService(email, password, name?.trim())
    setAuthCookie(res, user.id)
    await sendVerification(user.id)
    return res.status(201).json({ message: "Account created", user })
  } catch (error: any) {
    if (error.message === "EMAIL_IN_USE") {
      return res.status(409).json({ message: "An account with this email already exists" })
    }
    console.error("Error registering user:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const login = async (req: Request, res: Response) => {
  try {
    const email = normalizeEmail(req.body?.email)
    const password = req.body?.password

    if (!email || typeof password !== "string") {
      return res.status(400).json({ message: "Email and password are required" })
    }

    const user = await loginUserService(email, password)
    setAuthCookie(res, user.id)
    return res.status(200).json({ message: "Logged in", user })
  } catch (error: any) {
    if (error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({ message: "Invalid email or password" })
    }
    console.error("Error logging in:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const googleLogin = async (req: Request, res: Response) => {
  try {
    const idToken = req.body?.idToken
    if (typeof idToken !== "string" || !idToken) {
      return res.status(400).json({ message: "idToken is required" })
    }

    const user = await googleLoginService(idToken)
    setAuthCookie(res, user.id)
    return res.status(200).json({ message: "Logged in", user })
  } catch (error: any) {
    if (error.message === "GOOGLE_NOT_CONFIGURED") {
      return res.status(501).json({ message: "Google sign-in is not configured" })
    }
    // verifyIdToken throws for invalid/expired/wrong-audience tokens
    console.error("Google login failed:", error?.message || error)
    return res.status(401).json({ message: "Google authentication failed" })
  }
}

export const me = async (req: Request, res: Response) => {
  try {
    const token = readCookie(req.headers.cookie, COOKIE_NAME)
    const userId = token ? verifyToken(token) : null
    const user = userId ? await getUserByIdService(userId) : null

    if (!user) {
      return res.status(401).json({ message: "Not authenticated" })
    }
    return res.status(200).json({ user })
  } catch (error) {
    console.error("Error fetching current user:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const logout = (_req: Request, res: Response) => {
  clearAuthCookie(res)
  return res.status(200).json({ message: "Logged out" })
}


const validNewPassword = (pw: unknown): pw is string =>
  typeof pw === "string" && pw.length >= 8 && Buffer.byteLength(pw) <= 72

export const updateProfile = async (req: Request, res: Response) => {
  try {
    const { name } = req.body ?? {}
    if (name !== null && name !== undefined && (typeof name !== "string" || name.length > 100)) {
      return res.status(400).json({ message: "Invalid name" })
    }
    const user = await updateProfileService(res.locals.userId, name?.trim() || null)
    return res.status(200).json({ message: "Profile updated", user })
  } catch (error) {
    console.error("Error updating profile:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const changePassword = async (req: Request, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body ?? {}
    if (!validNewPassword(newPassword)) {
      return res.status(400).json({ message: "New password must be 8-72 characters" })
    }
    await changePasswordService(res.locals.userId, currentPassword, newPassword)
    const email = await getUserEmailService(res.locals.userId)
    if (email) sendMailInBackground(passwordChangedEmail(email), "password-changed notice")
    return res.status(200).json({ message: "Password updated" })
  } catch (error: any) {
    if (error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({ message: "Current password is incorrect" })
    }
    console.error("Error changing password:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const deleteAccount = async (req: Request, res: Response) => {
  try {
    const codes = await deleteUserService(res.locals.userId, req.body?.password)
    // Purge cached redirects so deleted links stop working immediately
    await invalidateUrls(codes)
    clearAuthCookie(res)
    return res.status(200).json({ message: "Account deleted" })
  } catch (error: any) {
    if (error.message === "INVALID_CREDENTIALS") {
      return res.status(401).json({ message: "Password is incorrect" })
    }
    if (error.message === "NOT_FOUND") {
      clearAuthCookie(res)
      return res.status(404).json({ message: "Account not found" })
    }
    console.error("Error deleting account:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const email = normalizeEmail(req.body?.email)
    if (!email) {
      return res.status(400).json({ message: "Please provide a valid email" })
    }

    const token = await createPasswordResetService(email)
    if (token) {
      // Sent in the background so the response time is the same whether or not the account exists
      sendMailInBackground(passwordResetEmail(email, `${frontendUrl()}/reset-password?token=${token}`), "password reset")
    }

    // Same response whether or not the account exists
    return res.status(200).json({ message: "If that email has an account, a reset link has been sent" })
  } catch (error) {
    console.error("Error creating password reset:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body ?? {}
    if (typeof token !== "string" || !token) {
      return res.status(400).json({ message: "Reset token is required" })
    }
    if (!validNewPassword(password)) {
      return res.status(400).json({ message: "Password must be 8-72 characters" })
    }
    const user = await resetPasswordService(token, password)
    setAuthCookie(res, user.id)
    sendMailInBackground(passwordChangedEmail(user.email), "password-changed notice")
    return res.status(200).json({ message: "Password updated", user })
  } catch (error: any) {
    if (error.message === "INVALID_TOKEN") {
      return res.status(400).json({ message: "This reset link is invalid or has expired" })
    }
    console.error("Error resetting password:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const verifyEmail = async (req: Request, res: Response) => {
  try {
    const token = req.body?.token
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({ message: "This verification link is invalid or has expired" })
    }
    const user = await verifyEmailService(token)
    return res.status(200).json({ message: "Email confirmed", user })
  } catch (error: any) {
    if (error.message === "INVALID_TOKEN") {
      return res.status(400).json({ message: "This verification link is invalid or has expired" })
    }
    console.error("Error verifying email:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const resendVerification = async (_req: Request, res: Response) => {
  try {
    const { token, email } = await createVerificationService(res.locals.userId)
    sendMailInBackground(verificationEmail(email, `${frontendUrl()}/verify-email?token=${token}`), "verification")
    return res.status(200).json({ message: `We sent a new link to ${email}` })
  } catch (error: any) {
    if (error.message === "ALREADY_VERIFIED") {
      return res.status(409).json({ message: "Your email is already confirmed" })
    }
    if (error.message === "TOO_SOON") {
      res.setHeader("Retry-After", error.retryAfter)
      return res.status(429).json({ message: `Please wait ${error.retryAfter}s before requesting another link`, retryAfter: error.retryAfter })
    }
    if (error.message === "NOT_FOUND") {
      return res.status(404).json({ message: "Account not found" })
    }
    console.error("Error resending verification:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}
