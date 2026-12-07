const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
const BASE = BigInt(ALPHABET.length)

// Mathematical constants for 6-character shortcodes
// 62^6 = 56,800,235,584 (Total combinations)
// 62^5 = 916,132,832 (Minimum value for a 6-character code)
const MIN_VALUE = 916132832n;
const DOMAIN_SIZE = 56800235584n - MIN_VALUE; // 55,884,102,752

// Coprime to DOMAIN_SIZE (factors of DOMAIN_SIZE are 2, 31, 61)
const MULTIPLIER = 12345678901n; 
const ADDEND = 30103010301n;

export const scramble = (num: number): number => {
  const n = BigInt(num);
  // Linear Congruential Generator for bijective scrambling
  const scrambled = (n * MULTIPLIER + ADDEND) % DOMAIN_SIZE;
  // Offset by MIN_VALUE to guarantee 6 characters
  return Number(scrambled + MIN_VALUE);
}

export const encodeBase62 = (num: number): string => {
  let n = BigInt(num);
  if (n === 0n) return ALPHABET[0]
  let str = ""
  while (n > 0n) {
    str = ALPHABET[Number(n % BASE)] + str
    n = n / BASE
  }
  return str
}
