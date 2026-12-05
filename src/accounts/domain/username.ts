import { AccountError } from "./account-error"

/**
 * Normalizes a username and enforces the account username rules: 3-32 characters,
 * letters, digits and underscores only.
 */
export function normalizeUsername(raw: string): string {
  const username = raw.trim()
  if (username.length < 3 || username.length > 32) {
    throw new AccountError("invalid_username")
  }
  if (!/^[A-Za-z0-9_]+$/.test(username)) {
    throw new AccountError("invalid_username")
  }
  return username
}
