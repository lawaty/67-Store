/**
 * Calendar boundaries in a chosen business time zone. Money aggregates use a
 * local month boundary so an order placed near midnight lands in the month the
 * operator expects.
 */

function timeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
  const parts = dtf.formatToParts(new Date(utcMs))
  const read = (type: string): number => {
    const part = parts.find((p) => p.type === type)
    return part === undefined ? 0 : Number(part.value)
  }
  const asUtc = Date.UTC(
    read("year"),
    read("month") - 1,
    read("day"),
    read("hour") % 24,
    read("minute"),
    read("second"),
  )
  return asUtc - utcMs
}

/** First instant of the month containing `now`, in `timeZone`, as a UTC Date. */
export function startOfMonthInTimeZone(now: Date, timeZone: string): Date {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new RangeError("now must be a valid Date")
  }
  const monthLabel = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).format(now)
  const [year, month] = monthLabel.split("-").map(Number)
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(month)) {
    throw new RangeError("could not resolve the month")
  }
  const wallClockUtc = Date.UTC(year, month - 1, 1, 0, 0, 0)
  let instant = wallClockUtc - timeZoneOffsetMs(wallClockUtc, timeZone)
  // Re-read the offset at the candidate instant to settle DST transitions.
  instant = wallClockUtc - timeZoneOffsetMs(instant, timeZone)
  return new Date(instant)
}
