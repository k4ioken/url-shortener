import pool from "../config/db"
import { encodeBase62, scramble } from "../utils/base62"
import { getCachedUrl, setCachedUrl, invalidateUrls } from "../utils/cache"
import { parseUserAgent } from "../utils/userAgent"
import { lookupCountry } from "../utils/geo"

export const createShortUrlService = async (
  userId: number,
  originalUrl: string,
  customAlias?: string
  ) => {
  let shortCode: string

  // If user provided custom alias
  if (customAlias) {
    try {
      const result = await pool.query(
        `
        INSERT INTO urls (original_url, short_code, user_id)
        VALUES ($1, $2, $3)
        RETURNING *
        `,
        [originalUrl, customAlias, userId]
      )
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
      const result = await pool.query(
        `
        INSERT INTO urls (original_url, short_code, user_id)
        VALUES ($1, $2, $3)
        RETURNING *
        `,
        [originalUrl, shortCode, userId]
      )
      return result.rows[0]
    } catch (error: any) {
      if (error.code === '23505') continue
      throw error
    }
  }
  throw new Error("Could not generate a unique short code")
}

// Redirect lookup: Redis cache first, Postgres on a miss or while Redis is down
export const getOriginalUrlService = async (shortCode: string) => {
  const cached = await getCachedUrl(shortCode)

  if (cached) {
    console.log("CACHE HIT");
    return cached
  }

  const result = await pool.query(
    "SELECT * FROM urls WHERE short_code = $1",
    [shortCode]
  )
  if(result.rows.length==0){
    return null
  }
  
  const url=result.rows[0]

  if (!url.is_active) {
    throw new Error("GONE")
  }

  await setCachedUrl(shortCode, { id: url.id, original_url: url.original_url })

  return url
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
    `SELECT id, short_code, original_url, created_at AT TIME ZONE 'UTC' AS created_at
     FROM urls WHERE short_code = $1 AND user_id = $2 AND is_active = true`,
    [shortCode, userId]
  )
  if (result.rows.length === 0) throw new Error("NOT_FOUND")
  return result.rows[0] as { id: number; short_code: string; original_url: string; created_at: Date }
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

export const getAnalyticsByShortCodeService = async (
  shortCode: string,
  userId: number,
  range: AnalyticsRange = "7d"
) => {
  const url = await getOwnedUrl(shortCode, userId)
  const now = new Date()

  // Window start, aligned to the bucket size so the first bucket is never partial
  const bucket: "hour" | "day" = range === "24h" ? "hour" : "day"
  const unitMs = bucket === "hour" ? HOUR : DAY
  const floored = new Date(Math.floor(now.getTime() / unitMs) * unitMs)

  let buckets: number
  if (range === "24h") buckets = 24
  else if (range === "7d") buckets = 7
  else if (range === "30d") buckets = 30
  else if (range === "90d") buckets = 90
  else {
    const created = Math.floor(new Date(url.created_at).getTime() / DAY) * DAY
    const earliest = Math.max(created, floored.getTime() - 364 * DAY)
    buckets = Math.max(1, Math.round((floored.getTime() - earliest) / DAY) + 1)
  }

  const start = new Date(floored.getTime() - (buckets - 1) * unitMs)
  const startTs = toPgTs(start)
  // Previous window of equal length, for the "vs previous period" comparison
  const prevStartTs = toPgTs(new Date(start.getTime() - buckets * unitMs))

  const [series, refs, uas, ips, prev, totals] = await Promise.all([
    pool.query(
      `
      WITH s AS (
        SELECT generate_series($2::timestamp, date_trunc($3, $4::timestamp), $5::interval) AS b
      )
      SELECT s.b AT TIME ZONE 'UTC' AS t, COUNT(c.id)::int AS clicks
      FROM s
      LEFT JOIN clicks c
        ON c.url_id = $1 AND c.clicked_at >= $2::timestamp AND date_trunc($3, c.clicked_at) = s.b
      GROUP BY s.b ORDER BY s.b
      `,
      [url.id, startTs, bucket, toPgTs(now), `1 ${bucket}`]
    ),
    pool.query(
      "SELECT referrer, COUNT(*)::int AS n FROM clicks WHERE url_id = $1 AND clicked_at >= $2::timestamp GROUP BY referrer",
      [url.id, startTs]
    ),
    pool.query(
      "SELECT user_agent, COUNT(*)::int AS n FROM clicks WHERE url_id = $1 AND clicked_at >= $2::timestamp GROUP BY user_agent",
      [url.id, startTs]
    ),
    pool.query(
      "SELECT ip_address, COUNT(*)::int AS n FROM clicks WHERE url_id = $1 AND clicked_at >= $2::timestamp GROUP BY ip_address",
      [url.id, startTs]
    ),
    range === "all"
      ? Promise.resolve(null)
      : pool.query(
          "SELECT COUNT(*)::int AS n FROM clicks WHERE url_id = $1 AND clicked_at >= $2::timestamp AND clicked_at < $3::timestamp",
          [url.id, prevStartTs, startTs]
        ),
    pool.query(
      `SELECT COUNT(*)::int AS total, MAX(clicked_at) AT TIME ZONE 'UTC' AS last_click FROM clicks WHERE url_id = $1`,
      [url.id]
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
    shortCode: url.short_code,
    originalUrl: url.original_url,
    createdAt: url.created_at,
    range,
    bucket,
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

export const getAllUrlsService = async (userId: number) => {
  const result = await pool.query(
    `
    SELECT 
      u.id,
      u.short_code,
      u.original_url,
      u.created_at,
      COUNT(c.id) AS click_count
    FROM urls u
    LEFT JOIN clicks c ON u.id = c.url_id
    WHERE u.is_active = true AND u.user_id = $1
    GROUP BY u.id
    ORDER BY u.created_at DESC
    `,
    [userId]
  )

  return result.rows.map((row) => ({
    id: row.id,
    shortCode: row.short_code,
    originalUrl: row.original_url,
    createdAt: row.created_at,
    clickCount: parseInt(row.click_count, 10)
  }))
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