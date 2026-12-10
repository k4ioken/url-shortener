import nodemailer, { type Transporter } from "nodemailer"

export type Mail = { to: string; subject: string; text: string; html: string }

/*
 * SMTP settings (backend/.env):
 *   SMTP_HOST, SMTP_PORT (default 587), SMTP_SECURE ("true" for port 465),
 *   SMTP_USER, SMTP_PASS, MAIL_FROM (e.g. "Linkly <no-reply@example.com>")
 * Without SMTP_HOST, emails are printed to the console instead (development), and
 * outside production they are also kept in memory for the dev inbox (/dev/mail).
 */
let transporter: Transporter | null = null
let announced = false

const getTransporter = (): Transporter | null => {
  if (transporter) return transporter
  const host = process.env.SMTP_HOST
  if (!host) {
    if (!announced) {
      console.log("[mail] SMTP_HOST not set: emails will be printed to the console")
      announced = true
    }
    return null
  }
  const port = Number(process.env.SMTP_PORT || 587)
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })
  return transporter
}

export type CapturedMail = Mail & { id: number; sentAt: string }

const OUTBOX_LIMIT = 50
const outbox: CapturedMail[] = []
let nextId = 1

/** True when emails can't leave the machine and the dev inbox may show them. */
export const devMailboxEnabled = () =>
  !process.env.SMTP_HOST && process.env.NODE_ENV !== "production" && process.env.DEV_MAILBOX !== "false"

/** Newest first. */
export const capturedMail = (): readonly CapturedMail[] => outbox

const from = () => process.env.MAIL_FROM || "Linkly <no-reply@localhost>"

export const sendMail = async (mail: Mail) => {
  const t = getTransporter()
  if (!t) {
    console.log(`[mail] to=${mail.to} subject="${mail.subject}"\n${mail.text}\n`)
    if (devMailboxEnabled()) {
      outbox.unshift({ ...mail, id: nextId++, sentAt: new Date().toISOString() })
      outbox.length = Math.min(outbox.length, OUTBOX_LIMIT)
    }
    return
  }
  await t.sendMail({ from: from(), ...mail })
}

/** Fire-and-forget: never delays or fails the request that triggered the email. */
export const sendMailInBackground = (mail: Mail, label: string) => {
  sendMail(mail).catch((err) => console.error(`[mail] failed to send ${label} to ${mail.to}:`, err?.message || err))
}
