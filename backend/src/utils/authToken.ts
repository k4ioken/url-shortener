import jwt from "jsonwebtoken"
import { Response } from "express"

export const COOKIE_NAME = "auth_token"
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60

const getSecret = (): string => {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error("JWT_SECRET is not set")
  return secret
}

export const signToken = (userId: number): string =>
  jwt.sign({ sub: String(userId) }, getSecret(), { expiresIn: MAX_AGE_SECONDS })

export const verifyToken = (token: string): number | null => {
  try {
    const payload = jwt.verify(token, getSecret()) as jwt.JwtPayload
    const id = parseInt(String(payload.sub), 10)
    return Number.isNaN(id) ? null : id
  } catch {
    return null
  }
}

export const setAuthCookie = (res: Response, userId: number) => {
  res.cookie(COOKIE_NAME, signToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE_SECONDS * 1000,
    path: "/",
  })
}

export const clearAuthCookie = (res: Response) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  })
}

export const readCookie = (header: string | undefined, name: string): string | null => {
  if (!header) return null
  for (const part of header.split(";")) {
    const idx = part.indexOf("=")
    if (idx === -1) continue
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim())
      } catch {
        return null
      }
    }
  }
  return null
}
