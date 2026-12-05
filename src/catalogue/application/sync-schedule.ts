export function isCatalogueSyncDue(
  lastSampledAt: string | null,
  now: Date,
  intervalSeconds: number,
): boolean {
  if (lastSampledAt === null) {
    return true
  }
  const last = Date.parse(lastSampledAt)
  if (Number.isNaN(last)) {
    return true
  }
  return now.getTime() - last >= intervalSeconds * 1000
}
