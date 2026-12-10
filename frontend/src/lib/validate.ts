// Matches the backend limit in url.controller.ts
export const MAX_URL_LENGTH = 2048;

/** Client-side check for a destination URL: an error message, or null when it's fine. */
export function destinationError(value: string): string | null {
  if (!value) return "Please enter a URL";
  if (value.length > MAX_URL_LENGTH) return `That URL is too long (max ${MAX_URL_LENGTH.toLocaleString()} characters)`;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error();
  } catch {
    return "Enter a full URL starting with http:// or https://";
  }
  return null;
}
