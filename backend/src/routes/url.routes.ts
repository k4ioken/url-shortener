import { Router } from "express"
import {
  createShortUrl,
  redirectToOriginalUrl,
  getAnalyticsByShortCode,
  getClickLog,
  exportClicksCsv,
  getAllUrls,
  updateUrl,
  getAccountAnalytics,
  deleteUrl
} from "../controllers/url.controller"
import { createRateLimiter } from "../middlewares/rateLimiter"
import { requireAuth } from "../middlewares/requireAuth"
import { requireVerified } from "../middlewares/requireVerified"

const router = Router()

// Apply specific rate limits per route
router.post("/shorten", requireAuth, createRateLimiter(10, 60), requireVerified, createShortUrl)
router.get("/analytics", requireAuth, createRateLimiter(30, 60), getAccountAnalytics)
router.get("/analytics/:shortCode", requireAuth, createRateLimiter(30, 60), getAnalyticsByShortCode)
router.get("/analytics/:shortCode/clicks", requireAuth, createRateLimiter(60, 60), getClickLog)
router.get("/analytics/:shortCode/export.csv", requireAuth, createRateLimiter(10, 60), exportClicksCsv)
router.get("/urls", requireAuth, createRateLimiter(60, 60), getAllUrls)
router.patch("/urls/:id", requireAuth, createRateLimiter(30, 60), requireVerified, updateUrl)
router.delete("/urls/:id", requireAuth, createRateLimiter(30, 60), deleteUrl)
router.get("/:shortCode", createRateLimiter(60, 60), redirectToOriginalUrl)

export default router