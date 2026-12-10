import type { Mail } from "../config/mailer"

export const frontendUrl = () => (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "")

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

// Email clients ignore stylesheets and web fonts, so this is table layout with inline styles
// in the app's palette (ink background, purple accent).
const layout = (opts: { heading: string; intro: string; button?: { label: string; url: string }; outro: string }) => {
  const button = opts.button
    ? `<tr><td style="padding:8px 0 24px">
         <a href="${escapeHtml(opts.button.url)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#8967A4;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none">${escapeHtml(opts.button.label)}</a>
       </td></tr>
       <tr><td style="padding:0 0 20px;font-size:12px;line-height:1.6;color:#98A59D">
         Or paste this link into your browser:<br>
         <a href="${escapeHtml(opts.button.url)}" style="color:#94A9BF;word-break:break-all">${escapeHtml(opts.button.url)}</a>
       </td></tr>`
    : ""
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#0A0A0A">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0A;padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#111313;border:1px solid #2a2c2c;border-radius:14px;padding:28px;font-family:Helvetica,Arial,sans-serif;color:#F5F5F5">
        <tr><td style="padding:0 0 20px;font-family:Georgia,serif;font-size:18px;letter-spacing:2px">&#9679; LINKLY</td></tr>
        <tr><td style="padding:0 0 12px;font-family:Georgia,serif;font-size:26px;line-height:1.2">${escapeHtml(opts.heading)}</td></tr>
        <tr><td style="padding:0 0 20px;font-size:14px;line-height:1.6;color:#c9d0cc">${escapeHtml(opts.intro)}</td></tr>
        ${button}
        <tr><td style="font-size:12px;line-height:1.6;color:#6b716c">${escapeHtml(opts.outro)}</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`
}

export const verificationEmail = (to: string, url: string): Mail => ({
  to,
  subject: "Confirm your email for Linkly",
  text: `Confirm your email to start creating short links:\n\n${url}\n\nThis link expires in 24 hours. If you didn't create a Linkly account, you can ignore this email.`,
  html: layout({
    heading: "Confirm your email",
    intro: "Thanks for signing up. Confirm this address to start creating short links.",
    button: { label: "Confirm email", url },
    outro: "This link expires in 24 hours. If you didn't create a Linkly account, you can ignore this email.",
  }),
})

export const passwordResetEmail = (to: string, url: string): Mail => ({
  to,
  subject: "Reset your Linkly password",
  text: `Someone asked to reset the password for this account. Choose a new one here:\n\n${url}\n\nThis link expires in 1 hour. If it wasn't you, ignore this email: your password stays the same.`,
  html: layout({
    heading: "Reset your password",
    intro: "Someone asked to reset the password for this account. Use the button below to choose a new one.",
    button: { label: "Choose a new password", url },
    outro: "This link expires in 1 hour. If it wasn't you, ignore this email: your password stays the same.",
  }),
})

export const passwordChangedEmail = (to: string): Mail => {
  const url = `${frontendUrl()}/forgot-password`
  return {
    to,
    subject: "Your Linkly password was changed",
    text: `The password for your Linkly account was just changed.\n\nIf this wasn't you, reset it right away: ${url}`,
    html: layout({
      heading: "Your password was changed",
      intro: "The password for your Linkly account was just changed. If that was you, there's nothing else to do.",
      button: { label: "Wasn't me: reset password", url },
      outro: "You're receiving this because it's a security-related change to your account.",
    }),
  }
}
