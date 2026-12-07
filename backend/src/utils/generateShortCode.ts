import crypto from "crypto"

const generateShortCode = (length: number = 6): string => {
  const characters =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

  let shortCode = ""

  for (let i = 0; i < length; i++) {
    const randomIndex = crypto.randomInt(0, characters.length)
    shortCode += characters[randomIndex]
  }

  return shortCode
}

export default generateShortCode