export type ParsedUA = { browser: string; os: string; device: string }

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor|headless|curl|wget|python-requests|python-urllib|axios|node-fetch|go-http|java\/|okhttp|postman|insomnia/i

// Small dependency-free user-agent classifier: good enough for dashboard breakdowns.
export const parseUserAgent = (ua: string | null | undefined): ParsedUA => {
  if (!ua) return { browser: "Unknown", os: "Unknown", device: "Unknown" }

  let browser = "Other"
  if (/edg(e|a|ios)?\//i.test(ua)) browser = "Edge"
  else if (/opr\/|opera/i.test(ua)) browser = "Opera"
  else if (/samsungbrowser/i.test(ua)) browser = "Samsung Internet"
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox"
  else if (/chrome|crios|chromium/i.test(ua)) browser = "Chrome"
  else if (/safari/i.test(ua)) browser = "Safari"
  else if (/msie|trident/i.test(ua)) browser = "Internet Explorer"
  else if (/curl/i.test(ua)) browser = "curl"

  let os = "Other"
  if (/windows/i.test(ua)) os = "Windows"
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS"
  else if (/android/i.test(ua)) os = "Android"
  else if (/cros/i.test(ua)) os = "ChromeOS"
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS"
  else if (/linux|x11/i.test(ua)) os = "Linux"

  let device = "Desktop"
  if (BOT.test(ua)) device = "Bot"
  else if (/ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) device = "Tablet"
  else if (/mobi|iphone|ipod|android/i.test(ua)) device = "Mobile"

  if (device === "Bot") browser = browser === "Other" ? "Bot / script" : browser
  return { browser, os, device }
}
