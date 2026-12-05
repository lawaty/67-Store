import { describe, expect, it } from "vitest"
import { recordRange, recordSample, rollup, windowStart, type WindowPoint } from "./window"

describe("windowStart", () => {
  it("floors epoch ms to UTC 6h boundaries", () => {
    const d = new Date("2026-11-12T07:45:30.123Z")
    expect(windowStart(d, 21600).toISOString()).toBe("2026-11-12T06:00:00.000Z")
    const d2 = new Date("2026-11-12T05:59:59.999Z")
    expect(windowStart(d2, 21600).toISOString()).toBe("2026-11-12T00:00:00.000Z")
    const d3 = new Date("2026-11-12T18:00:00.000Z")
    expect(windowStart(d3, 21600).toISOString()).toBe("2026-11-12T18:00:00.000Z")
  })

  it("rejects invalid sizes", () => {
    expect(() => windowStart(new Date(), 0)).toThrow(RangeError)
    expect(() => windowStart(new Date(), -60)).toThrow(RangeError)
    expect(() => windowStart(new Date(), 1.5)).toThrow(RangeError)
  })
})

describe("recordSample", () => {
  it("first sample sets min/max/avg/current and counts", () => {
    const s = recordSample(null, 5000)
    expect(s).toEqual({
      minValue: 5000,
      maxValue: 5000,
      avgValue: 5000,
      currentValue: 5000,
      sampleCount: 1,
      sampleWeight: 1,
    })
  })

  it("later samples update min/max/current, weighted avg, and counts", () => {
    const first = recordSample(null, 1000)
    const second = recordSample(first, 3000)
    expect(second.minValue).toBe(1000)
    expect(second.maxValue).toBe(3000)
    expect(second.currentValue).toBe(3000)
    expect(second.sampleCount).toBe(2)
    expect(second.sampleWeight).toBe(2)
    expect(second.avgValue).toBe(2000)

    const third = recordSample(second, 500)
    expect(third.minValue).toBe(500)
    expect(third.maxValue).toBe(3000)
    expect(third.currentValue).toBe(500)
    expect(third.sampleCount).toBe(3)
    expect(third.sampleWeight).toBe(3)
    expect(third.avgValue).toBe(1500) // (2000*2 + 500)/3 = 1500
  })

  it("supports weighted averages", () => {
    const first = recordSample(null, 1000, 1)
    const second = recordSample(first, 4000, 3)
    expect(second.sampleWeight).toBe(4)
    expect(second.sampleCount).toBe(2)
    expect(second.avgValue).toBe(3250) // (1000*1 + 4000*3)/4 = 3250
  })

  it("rejects invalid inputs", () => {
    expect(() => recordSample(null, -1)).toThrow(RangeError)
    expect(() => recordSample(null, 1.2)).toThrow(RangeError)
    expect(() => recordSample(null, 100, 0)).toThrow(RangeError)
    expect(() => recordSample(null, 100, -2)).toThrow(RangeError)
  })
})

describe("recordRange", () => {
  it("first range sets min/max/avg/current and count/weight", () => {
    const s = recordRange(null, { minValue: 100, maxValue: 400, avgValue: 250, currentValue: 300, weight: 5 })
    expect(s).toEqual({
      minValue: 100,
      maxValue: 400,
      avgValue: 250,
      currentValue: 300,
      sampleCount: 1,
      sampleWeight: 5,
    })
  })

  it("merges ranges: min/max, current, count/weight, weighted avg", () => {
    const first = recordRange(null, { minValue: 100, maxValue: 300, avgValue: 200, currentValue: 250, weight: 2 })
    const second = recordRange(first, { minValue: 50, maxValue: 500, avgValue: 400, currentValue: 450, weight: 4 })
    expect(second.minValue).toBe(50)
    expect(second.maxValue).toBe(500)
    expect(second.currentValue).toBe(450)
    expect(second.sampleCount).toBe(2)
    expect(second.sampleWeight).toBe(6)
    // (200*2 + 400*4) / 6 = 2000/6 = 333.333 -> 333
    expect(second.avgValue).toBe(333)
  })

  it("rejects min > max and invalid weights/values", () => {
    expect(() => recordRange(null, { minValue: 5, maxValue: 4, avgValue: 4, currentValue: 4, weight: 1 })).toThrow(RangeError)
    expect(() => recordRange(null, { minValue: 1, maxValue: 4, avgValue: 2, currentValue: 3, weight: 0 })).toThrow(RangeError)
    expect(() => recordRange(null, { minValue: 1, maxValue: 4, avgValue: 2, currentValue: 3, weight: -1 })).toThrow(RangeError)
    expect(() => recordRange(null, { minValue: -1, maxValue: 4, avgValue: 2, currentValue: 3, weight: 1 })).toThrow(RangeError)
    expect(() => recordRange(null, { minValue: 1, maxValue: 4, avgValue: 2.5, currentValue: 3, weight: 1 })).toThrow(RangeError)
  })
})

describe("rollup", () => {
  it("groups 1h points into 3h buckets with correct aggregates", () => {
    const base = new Date("2026-11-12T00:00:00.000Z")
    const mk = (offsetH: number, stats: WindowPoint["stats"]): WindowPoint => ({
      windowStart: new Date(base.getTime() + offsetH * 3600_000),
      windowSeconds: 3600,
      stats,
      updatedAt: new Date(base.getTime() + offsetH * 3600_000 + 30 * 60_000),
    })
    const points: WindowPoint[] = [
      mk(0, { minValue: 100, maxValue: 200, avgValue: 150, currentValue: 180, sampleCount: 2, sampleWeight: 2 }),
      mk(1, { minValue: 120, maxValue: 400, avgValue: 300, currentValue: 350, sampleCount: 4, sampleWeight: 4 }),
      mk(2, { minValue: 90,  maxValue: 250, avgValue: 200, currentValue: 210, sampleCount: 1, sampleWeight: 2 }),
      mk(3, { minValue: 500, maxValue: 600, avgValue: 550, currentValue: 600, sampleCount: 1, sampleWeight: 1 }),
    ]
    const out = rollup(points, 10800)
    expect(out).toHaveLength(2)
    expect(out[0]!.windowStart.toISOString()).toBe("2026-11-12T00:00:00.000Z")
    expect(out[0]!.windowSeconds).toBe(10800)
    expect(out[0]!.stats.minValue).toBe(90)
    expect(out[0]!.stats.maxValue).toBe(400)
    expect(out[0]!.stats.sampleCount).toBe(7)
    expect(out[0]!.stats.sampleWeight).toBe(8)
    // weighted avg: (150*2 + 300*4 + 200*2) / 8 = (300 + 1200 + 400)/8 = 237.5 -> 238
    expect(out[0]!.stats.avgValue).toBe(238)
    expect(out[0]!.stats.currentValue).toBe(210) // latest source window (offset 2h)

    expect(out[1]!.windowStart.toISOString()).toBe("2026-11-12T03:00:00.000Z")
    expect(out[1]!.stats).toEqual({
      minValue: 500, maxValue: 600, avgValue: 550, currentValue: 600, sampleCount: 1, sampleWeight: 1,
    })
  })

  it("passes through same-size points and sorts ascending", () => {
    const a: WindowPoint = {
      windowStart: new Date("2026-11-12T06:00:00.000Z"),
      windowSeconds: 21600,
      stats: { minValue: 1, maxValue: 2, avgValue: 1, currentValue: 2, sampleCount: 1, sampleWeight: 1 },
      updatedAt: new Date("2026-11-12T06:30:00.000Z"),
    }
    const b: WindowPoint = {
      windowStart: new Date("2026-11-12T00:00:00.000Z"),
      windowSeconds: 21600,
      stats: { minValue: 3, maxValue: 4, avgValue: 3, currentValue: 4, sampleCount: 1, sampleWeight: 1 },
      updatedAt: new Date("2026-11-12T00:30:00.000Z"),
    }
    const out = rollup([a, b], 21600)
    expect(out.map(p => p.windowStart.toISOString())).toEqual([
      "2026-11-12T00:00:00.000Z",
      "2026-11-12T06:00:00.000Z",
    ])
    expect(out[0]).toEqual(b)
    expect(out[1]).toEqual(a)
  })
})
