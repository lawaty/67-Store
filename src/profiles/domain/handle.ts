/**
 * Handle normalization and derivation for public profile handles.
 * Pure functions, no I/O.
 */

export const RESERVED_HANDLES: ReadonlySet<string> = new Set<string>([
  "account",
  "api",
  "cart",
  "checkout",
  "contact",
  "feed",
  "help",
  "legal",
  "login",
  "logout",
  "management",
  "notifications",
  "orders",
  "privacy",
  "profile",
  "profiles",
  "receipt",
  "register",
  "search",
  "settings",
  "support",
  "terms",
  "top-up",
  "u",
  "world",
])

const HANDLE_MAX_LENGTH = 64

function stripEdgeDashes(value: string): string {
  let start = 0
  let end = value.length
  while (start < end && value[start] === "-") start++
  while (end > start && value[end - 1] === "-") end--
  return value.slice(start, end)
}

export function normalizeHandle(input: string): string {
  const nfc = input.normalize("NFC").toLowerCase()
  let out = ""
  let lastWasDash = false

  for (let i = 0; i < nfc.length; i++) {
    const ch = nfc[i]
    const code = ch.charCodeAt(0)
    const isAlphaNum =
      (code >= 97 && code <= 122) || (code >= 48 && code <= 57) // a-z0-9
    if (isAlphaNum) {
      out += ch
      lastWasDash = false
    } else if (out.length > 0 && !lastWasDash) {
      out += "-"
      lastWasDash = true
    }
    // leading non-alnum is ignored; consecutive non-alnum collapse via lastWasDash
  }

  out = stripEdgeDashes(out)
  if (out.length > HANDLE_MAX_LENGTH) {
    out = out.slice(0, HANDLE_MAX_LENGTH)
    out = stripEdgeDashes(out)
  }
  return out
}

export function isReservedHandle(handle: string): boolean {
  return RESERVED_HANDLES.has(handle)
}

function capToMax(value: string): string {
  if (value.length <= HANDLE_MAX_LENGTH) return value
  return stripEdgeDashes(value.slice(0, HANDLE_MAX_LENGTH))
}

function firstFree(base: string, isTaken: (handle: string) => boolean): string {
  const root = capToMax(base)
  if (root !== "" && !isReservedHandle(root) && !isTaken(root)) {
    return root
  }

  for (let n = 2; n < Number.MAX_SAFE_INTEGER; n++) {
    const suffix = `-${n}`
    const trimmedBase = root.slice(0, HANDLE_MAX_LENGTH - suffix.length)
    const trimmedBaseStripped = stripEdgeDashes(trimmedBase)
    const candidate = `${trimmedBaseStripped}${suffix}`
    if (!isReservedHandle(candidate) && !isTaken(candidate)) {
      return candidate
    }
  }

  return root
}

export function deriveHandle(input: {
  username: string
  fallbackSeed: string
  isTaken: (handle: string) => boolean
}): string {
  const base = normalizeHandle(input.username)

  if (base !== "" && !isReservedHandle(base)) {
    return firstFree(base, input.isTaken)
  }

  const fallbackNormalized = normalizeHandle(input.fallbackSeed)
  const fallbackBase = fallbackNormalized === "" ? "user" : `user-${fallbackNormalized}`
  return firstFree(fallbackBase, input.isTaken)
}
