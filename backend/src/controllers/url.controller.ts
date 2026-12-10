import { Request, Response } from "express"
import {
  createShortUrlService,
  getAllUrlsService,
  getAnalyticsByShortCodeService,
  getClickLogService,
  exportClicksCsvService,
  ANALYTICS_RANGES,
  AnalyticsRange,
  getOriginalUrlService,
  deleteUrlService,
  updateUrlService,
  getAccountAnalyticsService,
  LINK_STATUSES,
  LINK_SORTS,
  type LinkStatus,
  type LinkSort,
  type LinkPatch,
} from "../services/url.service"
import parseExpiresAt from "../utils/parseExpiresAt"
import isValidUrl from "../utils/isValidUrl"
import isValidAlias from "../utils/isValidAlias"
import { recordClick } from "../queues/click.queue"
import getClientIp from "../utils/clientIp"

// Browsers and most proxies handle ~8k, but 2048 is the de facto safe limit for links
export const MAX_URL_LENGTH = 2048

// Shared by create and edit: returns an error message, or null when the URL is fine
const destinationError = (originalUrl: unknown): string | null => {
  if (!originalUrl) return "originalUrl is required"
  if (typeof originalUrl !== "string") return "originalUrl must be a string"
  if (originalUrl.length > MAX_URL_LENGTH) return `URL is too long (max ${MAX_URL_LENGTH} characters)`
  if (!isValidUrl(originalUrl)) return "Please provide a valid URL including http:// or https://"
  return null
}

export const createShortUrl = async (req: Request, res: Response) => {
  try {
    const { originalUrl, customAlias } = req.body ?? {}
    const expiry = parseExpiresAt(req.body?.expiresAt)
    if (!expiry.ok) {
      return res.status(400).json({ message: expiry.message })
    }

    const urlError = destinationError(originalUrl)
    if (urlError) {
      return res.status(400).json({ message: urlError })
    }

    // Validate alias if provided
    if (customAlias && (typeof customAlias !== "string" || !isValidAlias(customAlias))) {
      return res.status(400).json({
        message:
          "Alias must be 3-20 characters and can contain letters, numbers, _ and -"
      })
    }

    const newUrl = await createShortUrlService(res.locals.userId, originalUrl, customAlias, expiry.value ?? null)
    const baseUrl = (process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, "")
    return res.status(201).json({
      message: "Short URL created successfully",
      shortUrl: `${baseUrl}/${newUrl.short_code}`,
      shortCode: newUrl.short_code,
      data: newUrl
    })
  } catch (error: any) {
    if (error.message === "Alias already in use") {
      return res.status(409).json({
        message: error.message
      })
    }

    console.error("Error creating short URL:", error)
    return res.status(500).json({
      message: "Internal server error"
    })
  }
}

// Browsers hitting a dead short link get a friendly page; API clients keep the JSON error.
type Unavailable = "notfound" | "gone" | "disabled" | "expired"
const UNAVAILABLE: Record<Unavailable, { status: number; message: string }> = {
  notfound: { status: 404, message: "Short URL not found" },
  gone: { status: 410, message: "Short URL is gone" },
  disabled: { status: 403, message: "Short URL is disabled" },
  expired: { status: 410, message: "Short URL has expired" },
}

const sendUnavailable = (req: Request, res: Response, reason: Unavailable) => {
  const { status, message } = UNAVAILABLE[reason]
  if (req.accepts(["json", "html"]) === "html") {
    const frontend = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "")
    return res.redirect(`${frontend}/link-unavailable?reason=${reason}`)
  }
  return res.status(status).json({ message })
}

export const redirectToOriginalUrl = async (
  req: Request<{ shortCode: string }>,
  res: Response
) => {
  try {
    const { shortCode } = req.params

    const url = await getOriginalUrlService(shortCode)

    if (!url) {
      return sendUnavailable(req, res, "notfound")
    }
    

    // Log click without blocking (or failing) the redirect
    recordClick({
      urlId: url.id,
      ip: getClientIp(req),
      userAgent: req.headers["user-agent"] || null,
      referrer: req.headers["referer"] || null,
    })

    return res.redirect(url.original_url)
  } catch (error: any) {
    if (error.message === "GONE") return sendUnavailable(req, res, "gone")
    if (error.message === "DISABLED") return sendUnavailable(req, res, "disabled")
    if (error.message === "EXPIRED") return sendUnavailable(req, res, "expired")

    console.error("Error redirecting URL:", error)
    return res.status(500).json({
      message: "Internal server error"
    })
  }
}

export const getAnalyticsByShortCode = async (
  req: Request<{ shortCode: string }>,
  res: Response
) => {
  try {
    const { shortCode } = req.params

    const rangeParam = String(req.query.range ?? "7d") as AnalyticsRange
    if (!ANALYTICS_RANGES.includes(rangeParam)) {
      return res.status(400).json({ message: `range must be one of ${ANALYTICS_RANGES.join(", ")}` })
    }

    const analytics = await getAnalyticsByShortCodeService(shortCode, res.locals.userId, rangeParam)

    return res.status(200).json({
      message: "Analytics fetched successfully",
      shortCode,
      data: analytics
    })
  } catch (error: any) {
    if (error.message === "NOT_FOUND") {
      return res.status(404).json({
        message: "Short URL not found"
      })
    }

    console.error("Error fetching analytics:", error)
    return res.status(500).json({
      message: "Internal server error"
    })
  }
}

export const getClickLog = async (req: Request<{ shortCode: string }>, res: Response) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize ?? "20"), 10) || 20))
    const data = await getClickLogService(req.params.shortCode, res.locals.userId, page, pageSize)
    return res.status(200).json({ message: "Clicks fetched successfully", data })
  } catch (error: any) {
    if (error.message === "NOT_FOUND") {
      return res.status(404).json({ message: "Short URL not found" })
    }
    console.error("Error fetching click log:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const exportClicksCsv = async (req: Request<{ shortCode: string }>, res: Response) => {
  try {
    const { filename, csv } = await exportClicksCsvService(req.params.shortCode, res.locals.userId)
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)
    return res.status(200).send(csv)
  } catch (error: any) {
    if (error.message === "NOT_FOUND") {
      return res.status(404).json({ message: "Short URL not found" })
    }
    console.error("Error exporting clicks:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback

export const getAllUrls = async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 200) : ""
    const status = pick<LinkStatus>(req.query.status, LINK_STATUSES, "all")
    const sort = pick<LinkSort>(req.query.sort, LINK_SORTS, "newest")
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize ?? "10"), 10) || 10))

    const result = await getAllUrlsService(res.locals.userId, { q, status, sort, page, pageSize })

    return res.status(200).json({
      message: "URLs fetched successfully",
      data: result.items,
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      summary: result.summary,
    })
  } catch (error) {
    console.error("Error fetching URLs:", error)
    return res.status(500).json({
      message: "Internal server error"
    })
  }
}

export const updateUrl = async (req: Request<{ id: string }>, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) return res.status(400).json({ message: "Invalid URL id" })

    const body = req.body ?? {}
    const patch: LinkPatch = {}

    if (body.originalUrl !== undefined) {
      const urlError = destinationError(body.originalUrl)
      if (urlError) return res.status(400).json({ message: urlError })
      patch.originalUrl = body.originalUrl
    }
    if (body.enabled !== undefined) {
      if (typeof body.enabled !== "boolean") return res.status(400).json({ message: "enabled must be true or false" })
      patch.enabled = body.enabled
    }
    const expiry = parseExpiresAt(body.expiresAt)
    if (!expiry.ok) return res.status(400).json({ message: expiry.message })
    if (expiry.value !== undefined) patch.expiresAt = expiry.value

    const link = await updateUrlService(id, res.locals.userId, patch)
    return res.status(200).json({ message: "Link updated", data: link })
  } catch (error: any) {
    if (error.message === "NOTHING_TO_UPDATE") {
      return res.status(400).json({ message: "Nothing to update" })
    }
    if (error.message === "NOT_FOUND") {
      return res.status(404).json({ message: "Link not found" })
    }
    console.error("Error updating URL:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const getAccountAnalytics = async (req: Request, res: Response) => {
  try {
    const range = String(req.query.range ?? "7d") as AnalyticsRange
    if (!ANALYTICS_RANGES.includes(range)) {
      return res.status(400).json({ message: `range must be one of ${ANALYTICS_RANGES.join(", ")}` })
    }
    const data = await getAccountAnalyticsService(res.locals.userId, range)
    return res.status(200).json({ message: "Analytics fetched successfully", data })
  } catch (error) {
    console.error("Error fetching account analytics:", error)
    return res.status(500).json({ message: "Internal server error" })
  }
}

export const deleteUrl = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  try {
    const id = parseInt(req.params.id, 10)

    if (isNaN(id)) {
      return res.status(400).json({
        message: "Invalid URL id"
      })
    }

    await deleteUrlService(id, res.locals.userId)

    return res.status(200).json({
      message: "URL deleted successfully"
    })
  } catch (error: any) {
    if (error.message === "NOT_FOUND") {
      return res.status(404).json({
        message: "URL not found or already deleted"
      })
    }

    console.error("Error deleting URL:", error)
    return res.status(500).json({
      message: "Internal server error"
    })
  }
}