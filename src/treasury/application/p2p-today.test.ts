import { describe, expect, it } from "vitest"
import { SettingsRepository } from "@/shared/settings-repository"
import { P2P_SYNC_INTERVAL_SECONDS_KEY } from "./p2p-rate-settings"
import {
  P2P_RATE_TODAY_KEY,
  P2pTodayFetch,
  P2pTodaySnapshot,
  mergeP2pTodaySnapshot,
  readP2pTodaySnapshot,
  writeP2pTodaySnapshot,
} from "./p2p-today"

function makeSettings(store: Record<string, string> = {}): SettingsRepository {
  return {
    get: async (key: string) => (key in store ? store[key] : null),
    set: async (key: string, value: string) => {
      store[key] = value
    },
    delete: async (key: string) => {
      delete store[key]
    },
    all: async () => ({ ...store }),
  }
}

function fetch(overrides: Partial<P2pTodayFetch> & Pick<P2pTodayFetch, "fetchedAt">): P2pTodayFetch {
  return {
    currentEgpPerUsdtValue: 50500,
    allEligibleStats: {
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 51000,
      avgEgpPerUsdtValue: 50500,
      offerCount: 2,
      priceSumValue: 101000,
      sumSquaresValue: 5100500000, // milli^2 fixture (merge arithmetic only)
      stdDevEgpPerUsdtValue: 500,
      outlierCount: 1,
    },
    ...overrides,
  }
}

describe("p2p-today", () => {
  it("write/read round-trip", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    const snapshot: P2pTodaySnapshot = {
      day: "2024-01-01",
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 51000,
      avgEgpPerUsdtValue: 50500,
      currentEgpPerUsdtValue: 50500,
      offerCount: 2,
      priceSumValue: 101000,
      sumSquaresValue: 5100500000,
      stdDevEgpPerUsdtValue: 500,
      outlierCount: 1,
      updatedAt: "2024-01-01T10:00:00.000Z",
    }
    await writeP2pTodaySnapshot(settings, snapshot)
    expect(JSON.parse(store[P2P_RATE_TODAY_KEY])).toEqual(snapshot)
    // same day, recent (sync default 300s, age 60s < 600s)
    const result = await readP2pTodaySnapshot(settings, "2024-01-01T10:01:00.000Z")
    expect(result?.snapshot).toEqual(snapshot)
    expect(result?.stale).toBe(false)
  })

  it("same Cairo day merge: min/max/avg/stdDev/offerCount/priceSum/sumSquares/outlierCount/current/updatedAt", async () => {
    const previous: P2pTodaySnapshot = {
      day: "2024-01-01",
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 51000,
      avgEgpPerUsdtValue: 50500,
      currentEgpPerUsdtValue: 50000,
      offerCount: 2,
      priceSumValue: 101000,
      sumSquaresValue: 5100500000, // milli^2 fixture (merge arithmetic only)
      stdDevEgpPerUsdtValue: 500,
      outlierCount: 1,
      updatedAt: "2024-01-01T08:00:00.000Z",
    }
    const f = fetch({
      fetchedAt: "2024-01-01T12:00:00.000Z",
      currentEgpPerUsdtValue: 52000,
      allEligibleStats: {
        minEgpPerUsdtValue: 49000,
        maxEgpPerUsdtValue: 53000,
        avgEgpPerUsdtValue: 51000,
        offerCount: 3,
        priceSumValue: 153000,
        sumSquaresValue: 7815000000, // milli^2 fixture (merge arithmetic only)
        stdDevEgpPerUsdtValue: 1630,
        outlierCount: 2,
      },
    })
    const merged = mergeP2pTodaySnapshot(previous, f)
    expect(merged.day).toBe("2024-01-01")
    expect(merged.minEgpPerUsdtValue).toBe(49000)
    expect(merged.maxEgpPerUsdtValue).toBe(53000)
    expect(merged.offerCount).toBe(5)
    expect(merged.priceSumValue).toBe(254000)
    expect(merged.sumSquaresValue).toBe(12915500000)
    // avg = floor(254000/5 + 0.5) = 50800
    expect(merged.avgEgpPerUsdtValue).toBe(50800)
    // variance = sumSquares/n - (sum/n)^2 = 12915500000/5 - (254000/5)^2 = 2583100000 - 50800^2 = 2583100000 - 2580640000 = 2460000
    // stdDev = sqrt(2460000) ≈ 1568
    expect(merged.stdDevEgpPerUsdtValue).toBe(1568)
    expect(merged.outlierCount).toBe(3)
    expect(merged.currentEgpPerUsdtValue).toBe(52000)
    expect(merged.updatedAt).toBe("2024-01-01T12:00:00.000Z")
  })

  it("a new Cairo day resets instead of merging", async () => {
    const previous: P2pTodaySnapshot = {
      day: "2024-01-01",
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 51000,
      avgEgpPerUsdtValue: 50500,
      currentEgpPerUsdtValue: 50500,
      offerCount: 2,
      priceSumValue: 101000,
      sumSquaresValue: 5100500000,
      stdDevEgpPerUsdtValue: 500,
      outlierCount: 1,
      updatedAt: "2024-01-01T23:00:00.000Z",
    }
    // 2024-01-02 01:00:00Z is 03:00 Cairo (+2) => Cairo day 2024-01-02
    const f = fetch({
      fetchedAt: "2024-01-02T01:00:00.000Z",
      currentEgpPerUsdtValue: 520000,
      allEligibleStats: {
        minEgpPerUsdtValue: 52000,
        maxEgpPerUsdtValue: 52000,
        avgEgpPerUsdtValue: 52000,
        offerCount: 1,
        priceSumValue: 52000,
        sumSquaresValue: 2704000000,
        stdDevEgpPerUsdtValue: 0,
        outlierCount: 0,
      },
    })
    const merged = mergeP2pTodaySnapshot(previous, f)
    expect(merged).toEqual({
      day: "2024-01-02",
      minEgpPerUsdtValue: 52000,
      maxEgpPerUsdtValue: 52000,
      avgEgpPerUsdtValue: 52000,
      currentEgpPerUsdtValue: 520000,
      offerCount: 1,
      priceSumValue: 52000,
      sumSquaresValue: 2704000000,
      stdDevEgpPerUsdtValue: 0,
      outlierCount: 0,
      updatedAt: "2024-01-02T01:00:00.000Z",
    })
  })

  it("stale when the stored day differs from cairoDayKey(nowIso)", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    await writeP2pTodaySnapshot(settings, {
      day: "2024-01-01",
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 5000,
      avgEgpPerUsdtValue: 5000,
      currentEgpPerUsdtValue: 50000,
      offerCount: 1,
      priceSumValue: 5000,
      sumSquaresValue: 25000000,
      stdDevEgpPerUsdtValue: 0,
      outlierCount: 0,
      updatedAt: "2024-01-01T23:30:00.000Z",
    })
    // 2024-01-02 01:00Z = Cairo 03:00, day 2024-01-02; age is 90 min but day differs
    const result = await readP2pTodaySnapshot(settings, "2024-01-02T01:00:00.000Z")
    expect(result?.stale).toBe(true)
    expect(result?.snapshot.day).toBe("2024-01-01")
  })

  it("stale when ageMs > 2 × syncIntervalSeconds; not stale at exactly 2×", async () => {
    const base: P2pTodaySnapshot = {
      day: "2024-01-01",
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 5000,
      avgEgpPerUsdtValue: 5000,
      currentEgpPerUsdtValue: 50000,
      offerCount: 1,
      priceSumValue: 5000,
      sumSquaresValue: 25000000,
      stdDevEgpPerUsdtValue: 0,
      outlierCount: 0,
      updatedAt: "2024-01-01T10:00:00.000Z",
    }
    // sync interval 600s => 2x = 1200s
    const settings = makeSettings({
      [P2P_RATE_TODAY_KEY]: JSON.stringify(base),
      [P2P_SYNC_INTERVAL_SECONDS_KEY]: "600",
    })
    // exactly 2x: +1200s
    const exact = await readP2pTodaySnapshot(settings, "2024-01-01T10:20:00.000Z")
    expect(exact?.stale).toBe(false)
    // just over 2x: +1201s
    const over = await readP2pTodaySnapshot(settings, "2024-01-01T10:20:01.000Z")
    expect(over?.stale).toBe(true)
  })

  it("reads a legacy stored value snapshot as milli (×10, sumSquares ×100)", async () => {
    const legacy = {
      day: "2024-01-01",
      minEgpPerUsdtValue: 5000,
      maxEgpPerUsdtValue: 5100,
      avgEgpPerUsdtValue: 5050,
      currentEgpPerUsdtValue: 5000,
      offerCount: 2,
      priceSumValue: 10100,
      sumSquaresValue: 51010000, // 5000^2 + 5100^2
      stdDevEgpPerUsdtValue: 50,
      outlierCount: 1,
      updatedAt: "2024-01-01T10:00:00.000Z",
    }
    const settings = makeSettings({ [P2P_RATE_TODAY_KEY]: JSON.stringify(legacy) })
    const result = await readP2pTodaySnapshot(settings, "2024-01-01T10:01:00.000Z")
    expect(result?.snapshot).toEqual({
      day: "2024-01-01",
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 51000,
      avgEgpPerUsdtValue: 50500,
      currentEgpPerUsdtValue: 50000,
      offerCount: 2,
      priceSumValue: 101000,
      sumSquaresValue: 5101000000,
      stdDevEgpPerUsdtValue: 500,
      outlierCount: 1,
      updatedAt: "2024-01-01T10:00:00.000Z",
    })
    expect(result?.stale).toBe(false)
  })

  it("missing and malformed snapshots return null", async () => {
    expect(await readP2pTodaySnapshot(makeSettings({}), "2024-01-01T10:00:00.000Z")).toBeNull()
    expect(
      await readP2pTodaySnapshot(makeSettings({ [P2P_RATE_TODAY_KEY]: "not json" }), "2024-01-01T10:00:00.000Z"),
    ).toBeNull()
    expect(
      await readP2pTodaySnapshot(makeSettings({ [P2P_RATE_TODAY_KEY]: JSON.stringify(null) }), "2024-01-01T10:00:00.000Z"),
    ).toBeNull()
    // bad day format
    expect(
      await readP2pTodaySnapshot(
        makeSettings({ [P2P_RATE_TODAY_KEY]: JSON.stringify({ day: "bad", offerCount: 1, updatedAt: "2024-01-01T10:00:00.000Z" }) }),
        "2024-01-01T10:00:00.000Z",
      ),
    ).toBeNull()
    // non-finite number
    expect(
      await readP2pTodaySnapshot(
        makeSettings({
          [P2P_RATE_TODAY_KEY]: JSON.stringify({
            day: "2024-01-01",
            minEgpPerUsdtValue: 50000,
            maxEgpPerUsdtValue: 5000,
            avgEgpPerUsdtValue: 5000,
            currentEgpPerUsdtValue: 50000,
            offerCount: "2",
            priceSumValue: 10000,
            sumSquaresValue: 50000000,
            stdDevEgpPerUsdtValue: 0,
            outlierCount: 0,
            updatedAt: "2024-01-01T10:00:00.000Z",
          }),
        }),
        "2024-01-01T10:00:00.000Z",
      ),
    ).toBeNull()
  })
})
