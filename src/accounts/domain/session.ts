/**
 * Signs and verifies account session tokens with HMAC-SHA256.
 * A valid token decodes to account/client ids and is rejected when expired or tampered.
 */
import { base64urlDecode, base64urlEncode, hmacSign, hmacVerify } from "@/shared/signed-value"

export type Session = { readonly accountId: string; readonly clientId: string; readonly expiresAt: number }

export function signSession(session: Session, secret: string): string {
  if (!secret) {
    throw new Error("AUTH_SECRET is required")
  }
  const payload = base64urlEncode(JSON.stringify(session))
  const sig = hmacSign(payload, secret)
  return `${payload}.${sig}`
}

export function verifySession(token: string, secret: string, now?: number): Session | null {
  if (!secret) {
    throw new Error("AUTH_SECRET is required")
  }
  const parts = token.split(".")
  if (parts.length !== 2) return null
  const [payloadB64, sigB64] = parts
  if (!payloadB64 || !sigB64) return null

  if (!hmacVerify(payloadB64, sigB64, secret)) return null

  const payloadBuf = base64urlDecode(payloadB64)
  if (!payloadBuf) return null

  let session: Session
  try {
    session = JSON.parse(payloadBuf.toString("utf8")) as Session
  } catch {
    return null
  }
  if (
    !session ||
    typeof session.accountId !== "string" ||
    typeof session.clientId !== "string" ||
    typeof session.expiresAt !== "number"
  ) {
    return null
  }

  const current = now ?? Date.now()
  if (session.expiresAt <= current) return null

  return session
}