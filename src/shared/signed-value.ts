/**
 * HMAC-SHA256 signed value helpers shared by session and cart cookies.
 * Payloads are base64url-encoded and verified with timing-safe comparison.
 */
import { createHmac, timingSafeEqual } from "node:crypto"

export function base64urlEncode(input: string | Buffer): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

export function base64urlDecode(str: string): Buffer | null {
  try {
    const padded = str.replace(/-/g, "+").replace(/_/g, "/")
    const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4))
    return Buffer.from(padded + pad, "base64")
  } catch {
    return null
  }
}

export function hmacSign(payloadB64: string, secret: string): string {
  return base64urlEncode(createHmac("sha256", secret).update(payloadB64).digest())
}

export function hmacVerify(payloadB64: string, sigB64: string, secret: string): boolean {
  const sigBuf = base64urlDecode(sigB64)
  if (!sigBuf) return false
  const expected = createHmac("sha256", secret).update(payloadB64).digest()
  if (sigBuf.length !== expected.length) return false
  try {
    return timingSafeEqual(sigBuf, expected)
  } catch {
    return false
  }
}
