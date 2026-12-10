import pool from "../config/db"
import { encodeBase62, scramble } from "../utils/base62"
import { getCachedUrl, setCachedUrl, invalidateUrls, type CachedUrl } from "../utils/cache"
import { parseUserAgent } from "../utils/userAgent"
import { lookupCountry } from "../utils/geo"

const insertUrl = (originalUrl: string, shortCode: string, userId: number, expiresAt: Date | null) =>
  pool.query(
    `
    INSERT INTO urls (original_url, short_code, user_id, expires_at)
    VALUES ($1, $2, $3, $4::timestamp)
    RETURNING *
    `,
    [originalUrl, shortCode, userId, expiresAt ? toPgTs(expiresAt) : null]
  )

export const createShortUrlService = async (
  userId: number,
  originalUrl: string,
  customAlias?: string,
  expiresAt: Date | null = null
  ) => {
  let shortCode: string

  // If user provided custom alias
  if (customAlias) {
    try {
      const result = await insertUrl(originalUrl, customAlias, userId, expiresAt)
      return result.rows[0]
    } catch (error: any) {
      if (error.code === '23505') { // PostgreSQL unique violation error code
        throw new Error("Alias already in use")
      }
      throw error;
    }
  }

  // Fetch next ID from sequence, scramble it, and encode to Base62
  // Retry on the (rare) collision with an existing custom alias
  for (let attempt = 0; attempt < 5; attempt++) {
    const seqResult = await pool.query("SELECT nextval('url_shortcode_seq')")
    const nextId = parseInt(seqResult.rows[0].nextval, 10)
    shortCode = encodeBase62(scramble(nextId))

    try {
      const result = await insertUrl(originalUrl, shortCode, userId, expiresAt)
      return result.rows[0]
    } catch (error: any) {
      if (error.code === '23505') continue
      throw error
    }
  }
  throw new Error("Could not generate a unique short code")
}

/**
 * Redirect lookup: Redis cache first, Postgres on a miss or while Redis is down.
 * Only live links are cached. Throws GONE (deleted), DISABLED or EXPIRED.
 */
export const getOriginalUrlService = async (shortCode: string): Promise<CachedUrl | null> => {
  const cached = await getCachedUrl(shortCode)

  if (cached && (cached.expires_at === null || cached.expires_at > Date.now())) {
    console.log("CACHE HIT");
    return cached
  }

  const result = await pool.query(
    `SELECT id, original_url, is_active, is_enabled, expires_at AT TIME ZONE 'UTC' AS expires_at
     FROM urls WHERE short_code = $1`,
    [shortCode]
  )
  if (result.rows.length === 0) {
    return null
  }

  const url = result.rows[0]
  if (!url.is_active) throw new Error("GONE")
  if (!url.is_enabled) throw new Error("DISABLED")
  const expiresAt = url.expires_at ? new Date(url.expires_at).getTime() : null
  if (expiresAt !== null && expiresAt <= Date.now()) throw new Error("EXPIRED")

  const entry: CachedUrl = { id: url.id, original_url: url.original_url, expires_at: expiresAt }
  await setCachedUrl(shortCode, entry)
  return entry
}

export const logClickService = async (
  urlId: number,
  ip: string | undefined,
  userAgent: string | undefined,
  referrer: string | undefined
) => {
  await pool.query(
    `
    INSERT INTO clicks (url_id, ip_address, user_agent, referrer)
    VALUES ($1, $2, $3, $4)
    `,
    [urlId, ip || null, userAgent || null, referrer || null]
  )
}

export type AnalyticsRange = "24h" | "7d" | "30d" | "90d" | "all"
export const ANALYTICS_RANGES: AnalyticsRange[] = ["24h", "7d", "30d", "90d", "all"]

const HOUR = 3600_000
const DAY = 24 * HOUR

// "YYYY-MM-DD HH:MM:SS" in UTC, matching how clicked_at is stored (UTC wall-clock, no zone)
const toPgTs = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ")

const getOwnedUrl = async (shortCode: string, userId: number) => {
  const result = await pool.query(
    `SELECT id, short_code, original_url, is_enabled,
            created_at AT TIME ZONE 'UTC' AS created_at, expires_at AT TIME ZONE 'UTC' AS expires_at
     FROM urls WHERE short_code = $1 AND user_id = $2 AND is_active = true`,
    [shortCode, userId]
  )
  if (result.rows.length === 0) throw new Error("NOT_FOUND")
  return result.rows[0] as {
    id: number
    short_code: string
    original_url: string
    is_enabled: boolean
    created_at: Date
    expires_at: Date | null
  }
}

const hostOf = (referrer: string | null): string => {
  if (!referrer) return "Direct / unknown"
  try {
    return new URL(referrer).hostname.replace(/^www\./, "") || "Direct / unknown"
  } catch {
    return "Direct / unknown"
  }
}

type Counted = { name: string; count: number }

const tally = (map: Map<string, number>, limit = 8): Counted[] => {
  const sorted = [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
  if (sorted.length <= limit) return sorted
  const rest = sorted.slice(limit - 1).reduce((n, r) => n + r.count, 0)
  return [...sorted.slice(0, limit - 1), { name: "Other", count: rest }]
}

const bump = (map: Map<string, number>, key: string, by: number) => map.set(key, (map.get(key) ?? 0) + by)

type Window = { range: AnalyticsRange; bucket: "hour" | "day"; unitMs: number; buckets: number; start: Date; now: Date }

// Window start, aligned to the bucket size so the first bucket is never partial.
// "all" starts at the earliest creation date, capped at a year.
const analyticsWindow = (range: AnalyticsRange, createdAt: Date): Window => {
  const now = new Date()
  const bucket: "hour" | "day" = range === "24h" ? "hour" : "day"
  const unitMs = bucket === "hour" ? HOUR : DAY
  const floored = new Date(Math.floor(now.getTime() / unitMs) * unitMs)

  let buckets: number
  if (range === "24h") buckets = 24
  else if (range === "7d") buckets = 7
  else if (range === "30d") buckets = 30
  else if (range === "90d") buckets = 90
  else {
    const created = Math.floor(new Date(createdAt).getTime() / DAY) * DAY
    const earliest = Math.max(created, floored.getTime() - 364 * DAY)
    buckets = Math.max(1, Math.round((floored.getTime() - earliest) / DAY) + 1)
  }

  const start = new Date(floored.getTime() - (buckets - 1) * unitMs)
  return { range, bucket, unitMs, buckets, start, now }
}

// Aggregates clicks for one or more links over a window
const buildAnalytics = async (urlIds: number[], w: Window) => {
  const startTs = toPgTs(w.start)
  // Previous window of equal length, for the "vs previous period" comparison
  const prevStartTs = toPgTs(new Date(w.start.getTime() - w.buckets * w.unitMs))

  const [series, refs, uas, ips, prev, totals] = await Promise.all([
    pool.query(
      `
      WITH s AS (
        SELECT generate_series($2::timestamp, date_trunc($3, $4::timestamp), $5::interval) AS b
      )
      SELECT s.b AT TIME ZONE 'UTC' AS t, COUNT(c.id)::int AS clicks
      FROM s
      LEFT JOIN clicks c
        ON c.url_id = ANY($1::int[]) AND c.clicked_at >= $2::timestamp AND date_trunc($3, c.clicked_at) = s.b
      GROUP BY s.b ORDER BY s.b
      `,
      [urlIds, startTs, w.bucket, toPgTs(w.now), `1 ${w.bucket}`]
    ),
    pool.query(
      "SELECT referrer, COUNT(*)::int AS n FROM clicks WHERE url_id = ANY($1::int[]) AND clicked_at >= $2::timestamp GROUP BY referrer",
      [urlIds, startTs]
    ),
    pool.query(
      "SELECT user_agent, COUNT(*)::int AS n FROM clicks WHERE url_id = ANY($1::int[]) AND clicked_at >= $2::timestamp GROUP BY user_agent",
      [urlIds, startTs]
    ),
    pool.query(
      "SELECT ip_address, COUNT(*)::int AS n FROM clicks WHERE url_id = ANY($1::int[]) AND clicked_at >= $2::timestamp GROUP BY ip_address",
      [urlIds, startTs]
    ),
    w.range === "all"
      ? Promise.resolve(null)
      : pool.query(
          "SELECT COUNT(*)::int AS n FROM clicks WHERE url_id = ANY($1::int[]) AND clicked_at >= $2::timestamp AND clicked_at < $3::timestamp",
          [urlIds, prevStartTs, startTs]
        ),
    pool.query(
      `SELECT COUNT(*)::int AS total, MAX(clicked_at) AT TIME ZONE 'UTC' AS last_click FROM clicks WHERE url_id = ANY($1::int[])`,
      [urlIds]
    ),
  ])

  const timeseries = series.rows.map((r) => ({ t: r.t as Date, clicks: r.clicks as number }))
  const rangeClicks = timeseries.reduce((n, p) => n + p.clicks, 0)

  const referrers = new Map<string, number>()
  for (const r of refs.rows) bump(referrers, hostOf(r.referrer), r.n)

  const browsers = new Map<string, number>()
  const systems = new Map<string, number>()
  const devices = new Map<string, number>()
  for (const r of uas.rows) {
    const p = parseUserAgent(r.user_agent)
    bump(browsers, p.browser, r.n)
    bump(systems, p.os, r.n)
    bump(devices, p.device, r.n)
  }

  const countries = new Map<string, { code: string; name: string; count: number }>()
  let unknownCountry = 0
  let uniqueVisitors = 0
  for (const r of ips.rows) {
    if (r.ip_address) uniqueVisitors++
    const c = lookupCountry(r.ip_address)
    if (!c) {
      unknownCountry += r.n
      continue
    }
    const cur = countries.get(c.code) ?? { ...c, count: 0 }
    cur.count += r.n
    countries.set(c.code, cur)
  }

  return {
    range: w.range,
    bucket: w.bucket,
    totalClicks: totals.rows[0].total as number,
    lastClick: totals.rows[0].last_click as Date | null,
    rangeClicks,
    previousClicks: prev ? (prev.rows[0].n as number) : null,
    uniqueVisitors,
    timeseries,
    referrers: tally(referrers),
    browsers: tally(browsers),
    systems: tally(systems),
    devices: tally(devices),
    countries: [...countries.values()].sort((a, b) => b.count - a.count),
    unknownCountry,
  }
}

export const getAnalyticsByShortCodeService = async (
  shortCode: string,
  userId: number,
  range: AnalyticsRange = "7d"
) => {
  const url = await getOwnedUrl(shortCode, userId)
  const stats = await buildAnalytics([url.id], analyticsWindow(range, url.created_at))
  return {
    shortCode: url.short_code,
    originalUrl: url.original_url,
    createdAt: url.created_at,
    enabled: url.is_enabled,
    expiresAt: url.expires_at,
    ...stats,
  }
}

/** Account-wide analytics across all of the user's (non-deleted) links. */
export const getAccountAnalyticsService = async (userId: number, range: AnalyticsRange = "7d") => {
  const links = await pool.query(
    `SELECT id, short_code, original_url, created_at AT TIME ZONE 'UTC' AS created_at
     FROM urls WHERE user_id = $1 AND is_active = true`,
    [userId]
  )
  const ids: number[] = links.rows.map((r) => r.id)
  const earliest = links.rows.reduce<Date>(
    (min, r) => (new Date(r.created_at) < min ? new Date(r.created_at) : min),
    new Date()
  )
  const w = analyticsWindow(range, earliest)

  const [stats, top] = await Promise.all([
    buildAnalytics(ids, w),
    pool.query(
      `SELECT url_id, COUNT(*)::int AS n FROM clicks
       WHERE url_id = ANY($1::int[]) AND clicked_at >= $2::timestamp
       GROUP BY url_id ORDER BY n DESC LIMIT 8`,
      [ids, toPgTs(w.start)]
    ),
  ])

  const byId = new Map(links.rows.map((r) => [r.id as number, r]))
  return {
    linkCount: ids.length,
    topLinks: top.rows.map((r) => ({
      shortCode: byId.get(r.url_id)!.short_code as string,
      originalUrl: byId.get(r.url_id)!.original_url as string,
      count: r.n as number,
    })),
    ...stats,
  }
}

const mapClick = (row: any) => {
  const ua = parseUserAgent(row.user_agent)
  const country = lookupCountry(row.ip_address)
  return {
    id: row.id as number,
    clickedAt: row.clicked_at as Date,
    ip: (row.ip_address as string | null) ?? null,
    country,
    browser: ua.browser,
    os: ua.os,
    device: ua.device,
    referrer: row.referrer ? hostOf(row.referrer) : null,
  }
}

const CLICK_COLUMNS = `id, clicked_at AT TIME ZONE 'UTC' AS clicked_at, ip_address, user_agent, referrer`

export const getClickLogService = async (shortCode: string, userId: number, page: number, pageSize: number) => {
  const url = await getOwnedUrl(shortCode, userId)
  const [rows, count] = await Promise.all([
    pool.query(
      `SELECT ${CLICK_COLUMNS} FROM clicks WHERE url_id = $1 ORDER BY clicked_at DESC, id DESC LIMIT $2 OFFSET $3`,
      [url.id, pageSize, (page - 1) * pageSize]
    ),
    pool.query("SELECT COUNT(*)::int AS n FROM clicks WHERE url_id = $1", [url.id]),
  ])
  return {
    page,
    pageSize,
    total: count.rows[0].n as number,
    clicks: rows.rows.map(mapClick),
  }
}

const CSV_MAX_ROWS = 50_000

// Spreadsheet apps execute cells starting with = + - @, so neutralise those.
const csvCell = (value: unknown): string => {
  let s = value == null ? "" : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export const exportClicksCsvService = async (shortCode: string, userId: number) => {
  const url = await getOwnedUrl(shortCode, userId)
  const rows = await pool.query(
    `SELECT ${CLICK_COLUMNS} FROM clicks WHERE url_id = $1 ORDER BY clicked_at DESC, id DESC LIMIT ${CSV_MAX_ROWS}`,
    [url.id]
  )
  const lines = [["clicked_at_utc", "ip", "country", "browser", "os", "device", "referrer"].join(",")]
  for (const row of rows.rows) {
    const c = mapClick(row)
    lines.push(
      [
        new Date(c.clickedAt).toISOString(),
        c.ip,
        c.country?.name ?? "",
        c.browser,
        c.os,
        c.device,
        row.referrer ?? "",
      ].map(csvCell).join(",")
    )
  }
  return { filename: `${url.short_code}-clicks.csv`, csv: lines.join("\r\n") + "\r\n" }
}

export const LINK_STATUSES = ["all", "active", "disabled", "expired"] as const
export const LINK_SORTS = ["newest", "oldest", "clicks", "recent", "alias"] as const
export type LinkStatus = (typeof LINK_STATUSES)[number]
export type LinkSort = (typeof LINK_SORTS)[number]

const NOW_UTC = "(now() AT TIME ZONE 'UTC')"

// A disabled link reads as "disabled" even if it has also expired
const STATUS_SQL: Record<LinkStatus, string> = {
  all: "TRUE",
  active: `u.is_enabled AND (u.expires_at IS NULL OR u.expires_at > ${NOW_UTC})`,
  disabled: "NOT u.is_enabled",
  expired: `u.is_enabled AND u.expires_at <= ${NOW_UTC}`,
}

// ORDER BY uses the output columns of LINK_SELECT; id breaks ties so paging is stable
const SORT_SQL: Record<LinkSort, string> = {
  newest: "created_at DESC, id DESC",
  oldest: "created_at ASC, id ASC",
  clicks: "click_count DESC, id DESC",
  recent: "last_click DESC NULLS LAST, id DESC",
  alias: "short_code ASC, id ASC",
}

const LINK_SELECT = `
  SELECT u.id, u.short_code, u.original_url, u.is_enabled,
         u.created_at AT TIME ZONE 'UTC' AS created_at,
         u.expires_at AT TIME ZONE 'UTC' AS expires_at,
         COALESCE(u.expires_at <= ${NOW_UTC}, false) AS expired,
         COALESCE(c.n, 0)::int AS click_count,
         c.last_click AT TIME ZONE 'UTC' AS last_click
  FROM urls u
  LEFT JOIN LATERAL (
    SELECT COUNT(*) AS n, MAX(clicked_at) AS last_click FROM clicks WHERE url_id = u.id
  ) c ON true`

const mapLink = (row: any) => ({
  id: row.id as number,
  shortCode: row.short_code as string,
  originalUrl: row.original_url as string,
  createdAt: row.created_at as Date,
  expiresAt: (row.expires_at as Date | null) ?? null,
  enabled: row.is_enabled as boolean,
  status: (!row.is_enabled ? "disabled" : row.expired ? "expired" : "active") as Exclude<LinkStatus, "all">,
  clickCount: row.click_count as number,
  lastClick: (row.last_click as Date | null) ?? null,
})

export type ListParams = { q: string; status: LinkStatus; sort: LinkSort; page: number; pageSize: number }

export const getAllUrlsService = async (userId: number, params: ListParams) => {
  const { q, status, sort, page, pageSize } = params
  // Escape LIKE wildcards so a search for "50%" means the literal text
  const pattern = q ? `%${q.replace(/[\\%_]/g, "\\$&")}%` : null
  const search = "($2::text IS NULL OR u.short_code ILIKE $2 OR u.original_url ILIKE $2)"

  const [rows, summary] = await Promise.all([
    pool.query(
      `${LINK_SELECT}
       WHERE u.user_id = $1 AND u.is_active = true AND ${search} AND ${STATUS_SQL[status]}
       ORDER BY ${SORT_SQL[sort]}
       LIMIT $3 OFFSET $4`,
      [userId, pattern, pageSize, (page - 1) * pageSize]
    ),
    pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE ${search} AND ${STATUS_SQL[status]})::int AS matched,
         COUNT(*)::int AS links,
         COUNT(*) FILTER (WHERE ${STATUS_SQL.active})::int AS active,
         COUNT(*) FILTER (WHERE ${STATUS_SQL.disabled})::int AS disabled,
         COUNT(*) FILTER (WHERE ${STATUS_SQL.expired})::int AS expired,
         (SELECT COUNT(*) FROM clicks c JOIN urls x ON x.id = c.url_id
          WHERE x.user_id = $1 AND x.is_active = true)::int AS clicks
       FROM urls u
       WHERE u.user_id = $1 AND u.is_active = true`,
      [userId, pattern]
    ),
  ])

  const sm = summary.rows[0]
  return {
    items: rows.rows.map(mapLink),
    page,
    pageSize,
    total: sm.matched as number,
    summary: {
      links: sm.links as number,
      clicks: sm.clicks as number,
      active: sm.active as number,
      disabled: sm.disabled as number,
      expired: sm.expired as number,
    },
  }
}

export type LinkPatch = { originalUrl?: string; enabled?: boolean; expiresAt?: Date | null }

export const updateUrlService = async (id: number, userId: number, patch: LinkPatch) => {
  const values: unknown[] = [id, userId]
  const sets: string[] = []
  if (patch.originalUrl !== undefined) sets.push(`original_url = $${values.push(patch.originalUrl)}`)
  if (patch.enabled !== undefined) sets.push(`is_enabled = $${values.push(patch.enabled)}`)
  if (patch.expiresAt !== undefined) {
    sets.push(`expires_at = $${values.push(patch.expiresAt ? toPgTs(patch.expiresAt) : null)}::timestamp`)
  }
  if (!sets.length) throw new Error("NOTHING_TO_UPDATE")

  const result = await pool.query(
    `UPDATE urls SET ${sets.join(", ")}
     WHERE id = $1 AND user_id = $2 AND is_active = true
     RETURNING short_code`,
    values
  )
  if (result.rows.length === 0) throw new Error("NOT_FOUND")

  // The cached redirect may now be wrong (destination, on/off, expiry)
  await invalidateUrls([result.rows[0].short_code])

  const row = await pool.query(`${LINK_SELECT} WHERE u.id = $1`, [id])
  return mapLink(row.rows[0])
}

export const deleteUrlService = async (id: number, userId: number) => {
  const result = await pool.query(
    `
    UPDATE urls
    SET is_active = false
    WHERE id = $1 AND user_id = $2 AND is_active = true
    RETURNING *
    `,
    [id, userId]
  )

  if (result.rows.length === 0) {
    throw new Error("NOT_FOUND")
  }
  
  // Invalidate the cached redirect (retried after reconnect if Redis is down)
  await invalidateUrls([result.rows[0].short_code])

  return result.rows[0]
}