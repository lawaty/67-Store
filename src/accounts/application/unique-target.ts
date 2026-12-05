/**
 * Returns the joined target of a Prisma P2002 unique-constraint error, or null
 * when the error is not a unique violation. Target may be an array or a string.
 */
export function uniqueTarget(error: unknown): string | null {
  const candidate = error as { code?: unknown; meta?: { target?: unknown } }
  if (candidate?.code !== "P2002") return null
  const target = candidate.meta?.target
  if (Array.isArray(target)) return target.join(",")
  if (typeof target === "string") return target
  return ""
}
