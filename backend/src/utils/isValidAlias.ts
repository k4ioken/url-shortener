const isValidAlias = (alias: string): boolean => {
  const regex = /^[a-zA-Z0-9_-]{3,20}$/
  // Reserved: would be shadowed by (or shadow) API routes
  const reserved = ["shorten", "urls", "analytics", "auth", "api", "health"]
  return regex.test(alias) && !reserved.includes(alias.toLowerCase())
}

export default isValidAlias