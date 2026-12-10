const MIN_LEAD_MS = 60_000 // at least a minute out, so it doesn't expire before the user sees it
const MAX_AHEAD_MS = 5 * 365 * 24 * 3600_000

/**
 * Validates an expiresAt request value: an ISO-8601 string with a timezone (Z or ±hh:mm),
 * or null for "never". Returns undefined when the field was not sent.
 */
const parseExpiresAt = (value: unknown): { ok: true; value: Date | null | undefined } | { ok: false; message: string } => {
  if (value === undefined) return { ok: true, value: undefined }
  if (value === null || value === "") return { ok: true, value: null }
  if (typeof value !== "string" || !/(Z|[+-]\d{2}:?\d{2})$/i.test(value.trim())) {
    return { ok: false, message: "expiresAt must be an ISO date with a timezone, or null" }
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return { ok: false, message: "expiresAt is not a valid date" }
  const ahead = date.getTime() - Date.now()
  if (ahead < MIN_LEAD_MS) return { ok: false, message: "Expiry must be in the future" }
  if (ahead > MAX_AHEAD_MS) return { ok: false, message: "Expiry can be at most 5 years ahead" }
  return { ok: true, value: date }
}

export default parseExpiresAt
