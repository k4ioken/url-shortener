import { Router } from "express"
import {
  register, login, googleLogin, me, logout,
  updateProfile, changePassword, deleteAccount, forgotPassword, resetPassword,
  verifyEmail, resendVerification,
} from "../controllers/auth.controller"
import { requireAuth } from "../middlewares/requireAuth"
import { createRateLimiter } from "../middlewares/rateLimiter"

const router = Router()

router.post("/register", createRateLimiter(5, 60), register)
router.post("/login", createRateLimiter(10, 60), login)
router.post("/google", createRateLimiter(10, 60), googleLogin)
router.get("/me", me)
router.patch("/me", requireAuth, createRateLimiter(20, 60), updateProfile)
router.delete("/me", requireAuth, createRateLimiter(5, 60), deleteAccount)
router.post("/change-password", requireAuth, createRateLimiter(5, 60), changePassword)
router.post("/forgot-password", createRateLimiter(5, 60), forgotPassword)
router.post("/reset-password", createRateLimiter(10, 60), resetPassword)
router.post("/verify-email", createRateLimiter(10, 60), verifyEmail)
router.post("/resend-verification", requireAuth, createRateLimiter(5, 600), resendVerification)
router.post("/logout", logout)

export default router
