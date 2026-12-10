#!/usr/bin/env node
/*
 * Seeds realistic demo links + click analytics for an existing account.
 *
 *   npm run seed:demo -- <email>           create the demo links and their clicks
 *   npm run seed:demo -- <email> --reset   remove the demo links (and their clicks)
 *
 * Demo links use aliases like `demo-repo`; if one is taken by another account a
 * numeric suffix is added (`demo-repo-2`). --reset only removes links owned by
 * that account whose alias matches one of the demo slugs below.
 *
 * Timestamps are written as UTC wall-clock strings, matching how the app stores
 * `timestamp without time zone` columns.
 */
const path = require("path")
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true })
const { Pool } = require("pg")
const geoip = require("geoip-country")

const HOUR = 3600 * 1000
const DAY = 24 * HOUR
const CLICK_DAYS = 90

// ---------------------------------------------------------------------------
// Deterministic-enough randomness helpers
// ---------------------------------------------------------------------------
const rand = Math.random
const randInt = (min, max) => min + Math.floor(rand() * (max - min + 1))
const pick = (arr) => arr[Math.floor(rand() * arr.length)]

// Weighted picker over [{ value, weight }] or [[value, weight]] lists.
const weighted = (entries) => {
  const items = entries.map((e) => (Array.isArray(e) ? { value: e[0], weight: e[1] } : e))
  const total = items.reduce((n, i) => n + i.weight, 0)
  return () => {
    let r = rand() * total
    for (const i of items) {
      r -= i.weight
      if (r <= 0) return i.value
    }
    return items[items.length - 1].value
  }
}

// Approximate standard normal (Irwin–Hall), used for noise.
const gauss = () => {
  let s = 0
  for (let i = 0; i < 6; i++) s += rand()
  return s - 3
}

const toPgTs = (d) => d.toISOString().replace("T", " ").replace("Z", "")

// ---------------------------------------------------------------------------
// Audience model
// ---------------------------------------------------------------------------
// [country code, weight, UTC offset in hours, mobile share]
const COUNTRIES = [
  ["US", 30, -5, 0.5],
  ["IN", 13, 5.5, 0.72],
  ["GB", 8, 0, 0.5],
  ["DE", 7, 1, 0.42],
  ["BR", 5, -3, 0.68],
  ["CA", 5, -5, 0.5],
  ["FR", 4, 1, 0.45],
  ["JP", 3.5, 9, 0.55],
  ["AU", 3, 10, 0.52],
  ["NL", 2.5, 1, 0.42],
  ["ES", 2, 1, 0.55],
  ["MX", 2, -6, 0.68],
  ["SG", 1.5, 8, 0.55],
  ["KR", 1.5, 9, 0.6],
  ["SE", 1.2, 1, 0.45],
  ["PL", 1.2, 1, 0.5],
  ["ID", 1.5, 7, 0.78],
  ["NG", 1, 1, 0.82],
  ["ZA", 1, 2, 0.65],
  ["IT", 1.5, 1, 0.55],
]
const COUNTRY = Object.fromEntries(COUNTRIES.map(([code, , offset, mobile]) => [code, { offset, mobile }]))
const pickCountry = weighted(COUNTRIES.map(([code, weight]) => [code, weight]))

const UA = {
  desktop: [
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", 30],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36", 10],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0", 10],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0", 5],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", 14],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", 10],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0", 3],
    ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", 4],
    ["Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", 3],
    ["Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", 1],
  ],
  mobile: [
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", 26],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1", 8],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1", 5],
    ["Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", 34],
    ["Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36", 9],
    ["Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0", 2],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.0.0", 1],
  ],
  tablet: [
    ["Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", 3],
    ["Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", 1],
  ],
  bot: [
    ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", 3],
    ["Twitterbot/1.0", 2],
    ["Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)", 2],
    ["facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", 2],
    ["LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)", 1],
    ["Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)", 1],
  ],
}
const pickUA = Object.fromEntries(Object.entries(UA).map(([k, list]) => [k, weighted(list)]))

const REFERRERS = {
  direct: null,
  google: "https://www.google.com/",
  twitter: "https://t.co/",
  linkedin: "https://www.linkedin.com/",
  reddit: "https://www.reddit.com/",
  hn: "https://news.ycombinator.com/",
  facebook: "https://www.facebook.com/",
  instagram: "https://l.instagram.com/",
  github: "https://github.com/",
}
const T_CO_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
const referrerUrl = (key) => {
  if (key === "twitter") return "https://t.co/" + Array.from({ length: 10 }, () => pick(T_CO_CHARS)).join("")
  if (key === "reddit") return "https://www.reddit.com/r/" + pick(["webdev", "programming", "javascript", "reactjs", "SideProject"]) + "/"
  return REFERRERS[key]
}

// Local-time hour-of-day activity (0..23): quiet night, morning ramp, lunch and evening peaks.
const HOUR_WEIGHTS = [
  1.2, 0.7, 0.45, 0.35, 0.35, 0.5, 1.0, 2.0, 3.4, 4.6, 5.2, 5.4,
  5.6, 5.3, 5.2, 5.1, 4.9, 4.6, 4.4, 4.8, 5.0, 4.4, 3.2, 2.0,
]
const pickLocalHour = weighted(HOUR_WEIGHTS.map((w, h) => [h, w]))

// ---------------------------------------------------------------------------
// Demo links
// ---------------------------------------------------------------------------
// weekend: multiplier for Sat/Sun traffic. growth: end/start traffic ratio.
// spikes: daysAgo, size (multiple of the baseline day), referrer key that drives it.
const DEMO_LINKS = [
  {
    slug: "repo",
    url: "https://github.com/vercel/next.js",
    createdDaysAgo: 122,
    clicks: 2600,
    weekend: 0.55,
    growth: 1.8,
    mobile: 0.6,
    referrers: { direct: 22, google: 14, github: 18, twitter: 14, hn: 10, reddit: 9, linkedin: 8, facebook: 2 },
    spikes: [
      { daysAgo: 41, size: 9, source: "hn" },
      { daysAgo: 9, size: 4, source: "reddit" },
    ],
  },
  {
    slug: "docs",
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
    createdDaysAgo: 120,
    clicks: 1900,
    weekend: 0.45,
    growth: 1.3,
    mobile: 0.55,
    referrers: { google: 42, direct: 24, github: 10, reddit: 7, twitter: 6, linkedin: 6, hn: 3, facebook: 2 },
    spikes: [],
  },
  {
    slug: "winter-sale",
    url: "https://www.patagonia.com/shop/web-specials",
    createdDaysAgo: 118,
    clicks: 1400,
    weekend: 1.45,
    growth: 2.4,
    mobile: 1.35,
    referrers: { instagram: 34, facebook: 24, direct: 20, google: 12, twitter: 5, reddit: 3, linkedin: 2 },
    spikes: [
      { daysAgo: 24, size: 4, source: "facebook" },
      { daysAgo: 1, size: 6, source: "instagram" },
    ],
  },
  {
    slug: "talk",
    url: "https://www.youtube.com/@ChromeforDevelopers/videos",
    createdDaysAgo: 115,
    clicks: 950,
    weekend: 1.1,
    growth: 1.15,
    mobile: 1.15,
    referrers: { direct: 26, twitter: 20, linkedin: 16, reddit: 12, google: 10, facebook: 8, hn: 4, instagram: 4 },
    spikes: [{ daysAgo: 63, size: 7, source: "linkedin" }],
  },
  {
    slug: "newsletter",
    url: "https://bytes.dev/archives",
    createdDaysAgo: 110,
    clicks: 520,
    weekend: 0.7,
    growth: 1.6,
    mobile: 1.0,
    referrers: { direct: 34, twitter: 24, linkedin: 20, google: 10, reddit: 6, hn: 3, github: 3 },
    spikes: [],
  },
]
const DEMO_SLUGS = DEMO_LINKS.map((l) => l.slug)
// Matches demo-<slug> and demo-<slug>-<n> (suffix added when an alias is taken)
const DEMO_ALIAS_RE = new RegExp(`^demo-(${DEMO_SLUGS.join("|")})(-[0-9]+)?$`)

// ---------------------------------------------------------------------------
// IP pool: real public IPv4s that geoip-country resolves to the wanted country
// ---------------------------------------------------------------------------
const isReserved = (a, b) =>
  a === 0 || a === 10 || a === 127 || a >= 224 ||
  (a === 100 && b >= 64 && b <= 127) ||
  (a === 169 && b === 254) ||
  (a === 172 && b >= 16 && b <= 31) ||
  (a === 192 && b === 168) ||
  (a === 198 && (b === 18 || b === 19))

const buildIpPools = (needed) => {
  const pools = Object.fromEntries(Object.keys(needed).map((c) => [c, []]))
  const seen = new Set()
  let remaining = Object.values(needed).reduce((n, v) => n + v, 0)
  const maxTries = 20_000_000
  for (let i = 0; i < maxTries && remaining > 0; i++) {
    const a = randInt(1, 223)
    const b = randInt(0, 255)
    if (isReserved(a, b)) continue
    const ip = `${a}.${b}.${randInt(0, 255)}.${randInt(1, 254)}`
    const hit = geoip.lookup(ip)
    if (!hit) continue
    const pool = pools[hit.country]
    if (!pool || pool.length >= needed[hit.country] || seen.has(ip)) continue
    seen.add(ip)
    pool.push(ip)
    remaining--
  }
  return pools
}

// ---------------------------------------------------------------------------
// Click generation
// ---------------------------------------------------------------------------
const makeVisitors = (link, count, ipPools, ipCursor) => {
  const visitors = []
  for (let i = 0; i < count; i++) {
    let country = pickCountry()
    if (!ipPools[country].length) country = "US"
    const pool = ipPools[country]
    // If a country's pool ran short, reuse one of its IPs (just another repeat visitor)
    const ip = ipCursor[country] < pool.length ? pool[ipCursor[country]++] : pick(pool)
    const mobileShare = Math.min(0.92, COUNTRY[country].mobile * link.mobile)
    const r = rand()
    const kind = r < 0.04 ? "tablet" : r < 0.04 + mobileShare ? "mobile" : "desktop"
    visitors.push({ ip, country, ua: pickUA[kind]() })
  }
  return visitors
}

const generateClicks = (link, now, ipPools, ipCursor) => {
  const today = Math.floor(now.getTime() / DAY) * DAY
  const windowStart = today - (CLICK_DAYS - 1) * DAY

  // Daily weight: gentle growth × weekly rhythm × noise, plus decaying spikes.
  const days = []
  for (let d = 0; d < CLICK_DAYS; d++) {
    const dayStart = windowStart + d * DAY
    const daysAgo = CLICK_DAYS - 1 - d
    const progress = d / (CLICK_DAYS - 1)
    const dow = new Date(dayStart).getUTCDay()
    const base = (1 + (link.growth - 1) * progress) * (dow === 0 || dow === 6 ? link.weekend : 1)
    const noise = Math.max(0.55, 1 + 0.16 * gauss())
    let spike = 0
    let spikeSource = null
    for (const s of link.spikes) {
      const after = s.daysAgo - daysAgo // 0 on the spike day, then 1, 2, ...
      if (after >= 0 && after <= 5) {
        const extra = (s.size - 1) * Math.pow(0.42, after)
        if (extra > spike) spikeSource = s.source
        spike = Math.max(spike, extra)
      }
    }
    // Today only counts for the hours that have passed
    const partial = daysAgo === 0 ? (now.getTime() - dayStart) / DAY : 1
    const weight = (base * noise + spike) * partial
    days.push({ dayStart, weight, spikeShare: spike / (base * noise + spike), spikeSource })
  }
  const pickDay = weighted(days.map((d) => [d, d.weight]))
  const pickReferrer = weighted(Object.entries(link.referrers))

  // Visitors: roughly 1 in 1.7 clicks is a new person; the rest are repeat visits,
  // skewed so a handful of people click many times.
  const visitorCount = Math.round(link.clicks / 1.7)
  const visitors = makeVisitors(link, visitorCount, ipPools, ipCursor)
  const pickVisitor = () => visitors[Math.floor(visitorCount * Math.pow(rand(), 1.6))]

  const ips = []
  const uas = []
  const refs = []
  const times = []
  const bot = () => ({
    ip: ipCursor.US < ipPools.US.length ? ipPools.US[ipCursor.US++] : pick(ipPools.US),
    ua: pickUA.bot(),
  })

  let guard = 0
  while (times.length < link.clicks && guard++ < link.clicks * 20) {
    const day = pickDay()
    const isBot = rand() < 0.025
    const v = isBot ? bot() : pickVisitor()
    const offset = isBot ? 0 : COUNTRY[v.country].offset
    // Pick a local hour, convert to UTC; the result may land on a neighbouring UTC day.
    const hour = isBot ? randInt(0, 23) : pickLocalHour()
    const ts = day.dayStart + (hour - offset) * HOUR + Math.floor(rand() * HOUR)
    if (ts > now.getTime() || ts < windowStart) continue

    let ref
    if (isBot) ref = null
    else if (day.spikeSource && rand() < day.spikeShare) ref = referrerUrl(day.spikeSource)
    else ref = referrerUrl(pickReferrer())

    ips.push(v.ip)
    uas.push(v.ua)
    refs.push(ref)
    times.push(ts)
  }

  // Insert in chronological order so click ids follow time
  const order = times.map((_, i) => i).sort((a, b) => times[a] - times[b])
  return {
    ips: order.map((i) => ips[i]),
    uas: order.map((i) => uas[i]),
    refs: order.map((i) => refs[i]),
    times: order.map((i) => toPgTs(new Date(times[i]))),
  }
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------
const invalidateCache = async (codes) => {
  if (!codes.length) return
  let Redis
  try {
    Redis = require("ioredis")
  } catch {
    return
  }
  const redis = new Redis({
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT || 6379),
    lazyConnect: true,
    connectTimeout: 1500,
    maxRetriesPerRequest: 0,
    retryStrategy: () => null,
  })
  redis.on("error", () => {})
  try {
    await redis.connect()
    await redis.del(...codes.map((c) => `url:${c}`)) // same key format as src/utils/cache.ts
  } catch {
    console.log("  (Redis not reachable; skipped cache invalidation. Cached redirects expire on their own.)")
  } finally {
    redis.disconnect()
  }
}

const findDemoLinks = async (db, userId) => {
  const { rows } = await db.query(
    "SELECT id, short_code FROM urls WHERE user_id = $1 AND short_code LIKE 'demo-%' ORDER BY id",
    [userId]
  )
  return rows.filter((r) => DEMO_ALIAS_RE.test(r.short_code))
}

const reset = async (db, user) => {
  const links = await findDemoLinks(db, user.id)
  if (!links.length) {
    console.log(`No demo links found for ${user.email}.`)
    return
  }
  const ids = links.map((l) => l.id)
  const client = await db.connect()
  try {
    await client.query("BEGIN")
    const clicks = await client.query("DELETE FROM clicks WHERE url_id = ANY($1::int[])", [ids])
    await client.query("DELETE FROM urls WHERE id = ANY($1::int[]) AND user_id = $2", [ids, user.id])
    await client.query("COMMIT")
    console.log(`Removed ${links.length} demo links (${clicks.rowCount} clicks): ${links.map((l) => l.short_code).join(", ")}`)
  } catch (err) {
    await client.query("ROLLBACK")
    throw err
  } finally {
    client.release()
  }
  await invalidateCache(links.map((l) => l.short_code))
}

const freeAlias = async (client, slug) => {
  for (let n = 1; n < 100; n++) {
    const alias = n === 1 ? `demo-${slug}` : `demo-${slug}-${n}`
    const { rowCount } = await client.query("SELECT 1 FROM urls WHERE short_code = $1", [alias])
    if (!rowCount) return alias
  }
  throw new Error(`No free alias for demo-${slug}`)
}

const seed = async (db, user) => {
  const existing = await findDemoLinks(db, user.id)
  if (existing.length) {
    console.error(
      `${user.email} already has demo links (${existing.map((l) => l.short_code).join(", ")}).\n` +
        `Run with --reset first to remove them.`
    )
    process.exitCode = 1
    return
  }

  const now = new Date()
  const totalVisitors = DEMO_LINKS.reduce((n, l) => n + Math.round(l.clicks / 1.7), 0)
  const totalBots = DEMO_LINKS.reduce((n, l) => n + Math.ceil(l.clicks * 0.05), 0)
  // Ask for ~25% more IPs per country than the expected share, plus bot IPs in the US pool.
  const totalWeight = COUNTRIES.reduce((n, c) => n + c[1], 0)
  const needed = Object.fromEntries(
    COUNTRIES.map(([code, w]) => [code, Math.ceil((totalVisitors * w * 1.25) / totalWeight) + 20])
  )
  needed.US += totalBots

  process.stdout.write("Sampling public IPs per country... ")
  const t0 = Date.now()
  const ipPools = buildIpPools(needed)
  const ipCursor = Object.fromEntries(Object.keys(ipPools).map((c) => [c, 0]))
  console.log(`${Object.values(ipPools).reduce((n, p) => n + p.length, 0)} IPs in ${((Date.now() - t0) / 1000).toFixed(1)}s`)

  const client = await db.connect()
  const created = []
  try {
    await client.query("BEGIN")
    for (const link of DEMO_LINKS) {
      const alias = await freeAlias(client, link.slug)
      const createdAt = new Date(now.getTime() - link.createdDaysAgo * DAY - randInt(0, 10 * HOUR))
      const { rows } = await client.query(
        "INSERT INTO urls (original_url, short_code, user_id, created_at) VALUES ($1, $2, $3, $4::timestamp) RETURNING id",
        [link.url, alias, user.id, toPgTs(createdAt)]
      )
      const urlId = rows[0].id
      const c = generateClicks(link, now, ipPools, ipCursor)
      await client.query(
        `INSERT INTO clicks (url_id, ip_address, user_agent, referrer, clicked_at)
         SELECT $1, ip, ua, ref, ts
         FROM unnest($2::text[], $3::text[], $4::text[], $5::timestamp[]) AS t(ip, ua, ref, ts)`,
        [urlId, c.ips, c.uas, c.refs, c.times]
      )
      created.push({ alias, clicks: c.times.length, url: link.url })
    }
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK")
    throw err
  } finally {
    client.release()
  }

  console.log(`Seeded ${created.length} demo links for ${user.email}:`)
  for (const l of created) console.log(`  ${l.alias.padEnd(20)} ${String(l.clicks).padStart(5)} clicks  -> ${l.url}`)
}

const main = async () => {
  const args = process.argv.slice(2)
  const doReset = args.includes("--reset")
  const email = args.find((a) => !a.startsWith("--"))
  if (!email) {
    console.error("Usage: npm run seed:demo -- <email> [--reset]")
    process.exit(1)
  }
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set (expected in backend/.env).")
    process.exit(1)
  }

  const db = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
  })
  try {
    const { rows } = await db.query("SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)", [email.trim()])
    if (!rows.length) {
      console.error(`No account with email ${email}. Register it in the app first.`)
      process.exitCode = 1
      return
    }
    if (doReset) await reset(db, rows[0])
    else await seed(db, rows[0])
  } finally {
    await db.end()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
