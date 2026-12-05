export type WindowStats = {
  readonly minValue: number
  readonly maxValue: number
  readonly avgValue: number
  readonly currentValue: number
  readonly sampleCount: number
  readonly sampleWeight: number
}

export type WindowRange = {
  readonly minValue: number
  readonly maxValue: number
  readonly avgValue: number
  readonly currentValue: number
  readonly weight: number
}

function assertWindowSeconds(windowSeconds: number): void {
  if (!Number.isSafeInteger(windowSeconds) || windowSeconds <= 0) {
    throw new RangeError("windowSeconds must be a positive safe integer")
  }
}

function assertNonNegativeSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer`)
  }
}

function assertPositiveWeight(weight: number): void {
  if (!Number.isSafeInteger(weight) || weight <= 0) {
    throw new RangeError("weight must be a positive safe integer")
  }
}

export function windowStart(at: Date, windowSeconds: number): Date {
  assertWindowSeconds(windowSeconds)
  const ms = at.getTime()
  const windowMs = windowSeconds * 1000
  return new Date(Math.floor(ms / windowMs) * windowMs)
}

export function recordSample(
  previous: WindowStats | null,
  value: number,
  weight = 1,
): WindowStats {
  assertNonNegativeSafeInteger(value, "value")
  assertPositiveWeight(weight)

  if (previous === null) {
    return {
      minValue: value,
      maxValue: value,
      avgValue: value,
      currentValue: value,
      sampleCount: 1,
      sampleWeight: weight,
    }
  }

  assertNonNegativeSafeInteger(previous.minValue, "previous.minValue")
  assertNonNegativeSafeInteger(previous.maxValue, "previous.maxValue")
  assertNonNegativeSafeInteger(previous.avgValue, "previous.avgValue")
  assertNonNegativeSafeInteger(previous.currentValue, "previous.currentValue")
  assertNonNegativeSafeInteger(previous.sampleCount, "previous.sampleCount")
  assertNonNegativeSafeInteger(previous.sampleWeight, "previous.sampleWeight")

  const totalWeight = previous.sampleWeight + weight
  const avgValue =
    totalWeight === 0
      ? value
      : Math.round(
          (previous.avgValue * previous.sampleWeight + value * weight) /
            totalWeight,
        )

  return {
    minValue: Math.min(previous.minValue, value),
    maxValue: Math.max(previous.maxValue, value),
    avgValue,
    currentValue: value,
    sampleCount: previous.sampleCount + 1,
    sampleWeight: previous.sampleWeight + weight,
  }
}

export function recordRange(
  previous: WindowStats | null,
  range: WindowRange,
): WindowStats {
  assertNonNegativeSafeInteger(range.minValue, "minValue")
  assertNonNegativeSafeInteger(range.maxValue, "maxValue")
  assertNonNegativeSafeInteger(range.avgValue, "avgValue")
  assertNonNegativeSafeInteger(range.currentValue, "currentValue")
  assertPositiveWeight(range.weight)
  if (range.minValue > range.maxValue) {
    throw new RangeError("minValue must be <= maxValue")
  }

  if (previous === null) {
    return {
      minValue: range.minValue,
      maxValue: range.maxValue,
      avgValue: range.avgValue,
      currentValue: range.currentValue,
      sampleCount: 1,
      sampleWeight: range.weight,
    }
  }

  assertNonNegativeSafeInteger(previous.minValue, "previous.minValue")
  assertNonNegativeSafeInteger(previous.maxValue, "previous.maxValue")
  assertNonNegativeSafeInteger(previous.avgValue, "previous.avgValue")
  assertNonNegativeSafeInteger(previous.currentValue, "previous.currentValue")
  assertNonNegativeSafeInteger(previous.sampleCount, "previous.sampleCount")
  assertNonNegativeSafeInteger(previous.sampleWeight, "previous.sampleWeight")

  const totalWeight = previous.sampleWeight + range.weight
  const avgValue = Math.round(
    (previous.avgValue * previous.sampleWeight + range.avgValue * range.weight) /
      totalWeight,
  )

  return {
    minValue: Math.min(previous.minValue, range.minValue),
    maxValue: Math.max(previous.maxValue, range.maxValue),
    avgValue,
    currentValue: range.currentValue,
    sampleCount: previous.sampleCount + 1,
    sampleWeight: totalWeight,
  }
}

export type WindowPoint = {
  readonly windowStart: Date
  readonly windowSeconds: number
  readonly stats: WindowStats
  readonly updatedAt: Date
}

export function rollup(
  windows: readonly WindowPoint[],
  targetSeconds: number,
): WindowPoint[] {
  assertWindowSeconds(targetSeconds)

  const buckets = new Map<number, WindowPoint[]>()
  const passthrough: WindowPoint[] = []

  for (const w of windows) {
    assertWindowSeconds(w.windowSeconds)
    if (w.windowSeconds === targetSeconds) {
      passthrough.push(w)
      continue
    }
    const bucketStart = windowStart(w.windowStart, targetSeconds).getTime()
    const arr = buckets.get(bucketStart)
    if (arr) arr.push(w)
    else buckets.set(bucketStart, [w])
  }

  const rolled: WindowPoint[] = []
  for (const [bucketMs, points] of buckets.entries()) {
    const sorted = [...points].sort(
      (a, b) => a.windowStart.getTime() - b.windowStart.getTime(),
    )
    let minValue = sorted[0]!.stats.minValue
    let maxValue = sorted[0]!.stats.maxValue
    let sampleCount = 0
    let sampleWeight = 0
    let weightedSum = 0
    let updatedAtMs = sorted[0]!.updatedAt.getTime()
    for (const p of sorted) {
      if (p.stats.minValue < minValue) minValue = p.stats.minValue
      if (p.stats.maxValue > maxValue) maxValue = p.stats.maxValue
      sampleCount += p.stats.sampleCount
      sampleWeight += p.stats.sampleWeight
      weightedSum += p.stats.avgValue * p.stats.sampleWeight
      const t = p.updatedAt.getTime()
      if (t > updatedAtMs) updatedAtMs = t
    }
    const latest = sorted[sorted.length - 1]!
    const avgValue = sampleWeight === 0 ? latest.stats.avgValue : Math.round(weightedSum / sampleWeight)
    rolled.push({
      windowStart: new Date(bucketMs),
      windowSeconds: targetSeconds,
      stats: {
        minValue,
        maxValue,
        avgValue,
        currentValue: latest.stats.currentValue,
        sampleCount,
        sampleWeight,
      },
      updatedAt: new Date(updatedAtMs),
    })
  }

  return [...passthrough, ...rolled].sort(
    (a, b) => a.windowStart.getTime() - b.windowStart.getTime(),
  )
}
