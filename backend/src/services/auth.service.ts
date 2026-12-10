import bcrypt from "bcrypt"
import crypto from "crypto"
import { OAuth2Client } from "google-auth-library"
import pool from "../config/db"

const BCRYPT_ROUNDS = 12
const googleClient = new OAuth2Client()

export type PublicUser = {
  id: number
  email: string
  name: string | null
  emailVerified: boolean
  hasPassword?: boolean
}

// Columns every query returning a user selects, so toPublic always has what it needs
const USER_COLS = "id, email, name, (email_verified_at IS NOT NULL) AS email_verified"

const toPublic = (row: any): PublicUser => ({
  id: row.id,
  email: row.email,
  name: row.name,
  emailVerified: row.email_verified === true,
})

export const registerUserService = async (
  email: string,
  password: string,
  name?: string
): Promise<PublicUser> => {
  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  try {
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, name)
       VALUES ($1, $2, $3)
       RETURNING ${USER_COLS}`,
      [email, hash, name || null]
    )
    return toPublic(result.rows[0])
  } catch (error: any) {
    if (error.code === "23505") throw new Error("EMAIL_IN_USE")
    throw error
  }
}

// A real bcrypt hash of a random string, compared against when the account
// doesn't exist so response time doesn't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", BCRYPT_ROUNDS)

export const loginUserService = async (
  email: string,
  password: string
): Promise<PublicUser> => {
  const result = await pool.query(
    `SELECT ${USER_COLS}, password_hash FROM users WHERE email = $1`,
    [email]
  )
  const row = result.rows[0]
  const ok = await bcrypt.compare(password, row?.password_hash || DUMMY_HASH)

  if (!row || !row.password_hash || !ok) throw new Error("INVALID_CREDENTIALS")
  return toPublic(row)
}

export const googleLoginService = async (idToken: string): Promise<PublicUser> => {
  const clientId = process.env.GOOGLE_CLIENT_ID
  if (!clientId) throw new Error("GOOGLE_NOT_CONFIGURED")

  const ticket = await googleClient.verifyIdToken({ idToken, audience: clientId })
  const payload = ticket.getPayload()

  if (!payload || !payload.sub || !payload.email || !payload.email_verified) {
    throw new Error("INVALID_GOOGLE_TOKEN")
  }

  const email = payload.email.toLowerCase()

  // Existing Google account, or an email account to link (email is verified by Google)
  const existing = await pool.query(
    `UPDATE users SET google_id = COALESCE(google_id, $1), name = COALESCE(name, $3),
            email_verified_at = COALESCE(email_verified_at, NOW())
     WHERE google_id = $1 OR email = $2
     RETURNING ${USER_COLS}`,
    [payload.sub, email, payload.name || null]
  )
  if (existing.rows.length > 0) return toPublic(existing.rows[0])

  const created = await pool.query(
    `INSERT INTO users (email, google_id, name, email_verified_at)
     VALUES ($1, $2, $3, NOW())
     RETURNING ${USER_COLS}`,
    [email, payload.sub, payload.name || null]
  )
  return toPublic(created.rows[0])
}

export const getUserByIdService = async (id: number): Promise<PublicUser | null> => {
  const result = await pool.query(
    `SELECT ${USER_COLS}, (password_hash IS NOT NULL) AS has_password FROM users WHERE id = $1`,
    [id]
  )
  const row = result.rows[0]
  return row ? { ...toPublic(row), hasPassword: row.has_password } : null
}

export const updateProfileService = async (id: number, name: string | null): Promise<PublicUser> => {
  const result = await pool.query(
    `UPDATE users SET name = $2 WHERE id = $1 RETURNING ${USER_COLS}, (password_hash IS NOT NULL) AS has_password`,
    [id, name]
  )
  const row = result.rows[0]
  return { ...toPublic(row), hasPassword: row.has_password }
}

// currentPassword is required only if the account already has a password
// (Google-only accounts can set one without it).
export const changePasswordService = async (
  id: number,
  currentPassword: string | undefined,
  newPassword: string
) => {
  const result = await pool.query("SELECT password_hash FROM users WHERE id = $1", [id])
  const hash: string | null = result.rows[0]?.password_hash ?? null

  if (hash) {
    if (!currentPassword || !(await bcrypt.compare(currentPassword, hash))) {
      throw new Error("INVALID_CREDENTIALS")
    }
  }
  const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)
  await pool.query("UPDATE users SET password_hash = $2 WHERE id = $1", [id, newHash])
}

// Deletes the account; the user's links and their clicks go with it (ON DELETE CASCADE).
// Returns the short codes so cached redirects can be purged.
export const deleteUserService = async (id: number, password: string | undefined): Promise<string[]> => {
  const result = await pool.query("SELECT password_hash FROM users WHERE id = $1", [id])
  if (result.rows.length === 0) throw new Error("NOT_FOUND")

  const hash: string | null = result.rows[0].password_hash
  if (hash && (!password || !(await bcrypt.compare(password, hash)))) {
    throw new Error("INVALID_CREDENTIALS")
  }

  // Delete links explicitly (clicks cascade from urls) instead of relying on the
  // urls.user_id foreign key, which may be ON DELETE SET NULL in older databases.
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const deleted = await client.query("DELETE FROM urls WHERE user_id = $1 RETURNING short_code", [id])
    await client.query("DELETE FROM users WHERE id = $1", [id])
    await client.query("COMMIT")
    return deleted.rows.map((r) => r.short_code)
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
  }
}

const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex")

// Returns a raw reset token if the email exists, otherwise null.
// Callers must respond identically either way so emails can't be enumerated.
export const createPasswordResetService = async (email: string): Promise<string | null> => {
  const token = crypto.randomBytes(32).toString("hex")
  const result = await pool.query(
    `UPDATE users SET reset_token_hash = $2, reset_expires = NOW() + INTERVAL '1 hour'
     WHERE email = $1 RETURNING id`,
    [email, hashToken(token)]
  )
  return result.rows.length > 0 ? token : null
}

export const resetPasswordService = async (token: string, newPassword: string): Promise<PublicUser> => {
  const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)
  const result = await pool.query(
    `UPDATE users
     SET password_hash = $2, reset_token_hash = NULL, reset_expires = NULL,
         email_verified_at = COALESCE(email_verified_at, NOW())
     WHERE reset_token_hash = $1 AND reset_expires > NOW()
     RETURNING ${USER_COLS}`,
    [hashToken(token), newHash]
  )
  if (result.rows.length === 0) throw new Error("INVALID_TOKEN")
  return toPublic(result.rows[0])
}

// ---------- email verification ----------

const VERIFY_COOLDOWN_SECONDS = 60

/**
 * Issues a fresh 24h verification token for an unverified account. Throws ALREADY_VERIFIED,
 * or TOO_SOON (with retryAfter seconds) if a link was sent less than a minute ago.
 */
export const createVerificationService = async (userId: number): Promise<{ token: string; email: string }> => {
  const token = crypto.randomBytes(32).toString("hex")
  const result = await pool.query(
    `UPDATE users
     SET verify_token_hash = $2, verify_expires = NOW() + INTERVAL '24 hours', verify_sent_at = NOW()
     WHERE id = $1 AND email_verified_at IS NULL
       AND (verify_sent_at IS NULL OR verify_sent_at < NOW() - make_interval(secs => $3))
     RETURNING email`,
    [userId, hashToken(token), VERIFY_COOLDOWN_SECONDS]
  )
  if (result.rows.length > 0) return { token, email: result.rows[0].email }

  const why = await pool.query(
    `SELECT email_verified_at IS NOT NULL AS verified,
            GREATEST(0, CEIL(EXTRACT(EPOCH FROM (verify_sent_at + make_interval(secs => $2) - NOW()))))::int AS wait
     FROM users WHERE id = $1`,
    [userId, VERIFY_COOLDOWN_SECONDS]
  )
  const row = why.rows[0]
  if (!row) throw new Error("NOT_FOUND")
  if (row.verified) throw new Error("ALREADY_VERIFIED")
  throw Object.assign(new Error("TOO_SOON"), { retryAfter: Math.max(1, row.wait ?? VERIFY_COOLDOWN_SECONDS) })
}

/**
 * Marks the account verified. Idempotent while the token is valid (the token is kept
 * until it expires or is replaced), so a repeated request doesn't turn into an error.
 */
export const verifyEmailService = async (token: string): Promise<PublicUser> => {
  const result = await pool.query(
    `UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW())
     WHERE verify_token_hash = $1 AND verify_expires > NOW()
     RETURNING ${USER_COLS}`,
    [hashToken(token)]
  )
  if (result.rows.length === 0) throw new Error("INVALID_TOKEN")
  return toPublic(result.rows[0])
}

export const isEmailVerifiedService = async (userId: number): Promise<boolean> => {
  const result = await pool.query("SELECT email_verified_at IS NOT NULL AS verified FROM users WHERE id = $1", [userId])
  return result.rows[0]?.verified === true
}

export const getUserEmailService = async (userId: number): Promise<string | null> => {
  const result = await pool.query("SELECT email FROM users WHERE id = $1", [userId])
  return result.rows[0]?.email ?? null
}
