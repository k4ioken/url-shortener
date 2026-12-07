import geoip from "geoip-country"

export type Country = { code: string; name: string }

// Resolves an IP to a country offline. Private/loopback/invalid IPs return null.
export const lookupCountry = (ip: string | null | undefined): Country | null => {
  if (!ip) return null
  try {
    const clean = ip.replace(/^::ffff:/i, "").trim()
    const hit = geoip.lookup(clean)
    return hit ? { code: hit.country, name: hit.name } : null
  } catch {
    return null
  }
}
