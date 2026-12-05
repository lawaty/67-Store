import { describe, expect, it } from "vitest"
import {
  P2P_OUTLIER_SIGMA_KEY,
  P2P_RATE_HISTORY_KEY,
  P2P_RATE_LAST_KEY,
  P2P_RATE_MANUAL_KEY,
  P2P_SYNC_INTERVAL_SECONDS_KEY,
  P2P_WINDOW_DAYS_KEY,
  P2P_WINDOW_HOURS_KEY,
  DEFAULT_P2P_SYNC_INTERVAL_SECONDS,
  DEFAULT_P2P_WINDOW_DAYS,
  DEFAULT_P2P_WINDOW_HOURS,
  aggregateP2pWindowRange,
  p2pHistoryPointFromTrackingWindow,
  readP2pHistory,
  readP2pLastKnown,
  readP2pManualOverride,
  readP2pOutlierSigma,
  readP2pSettings,
  readP2pSyncIntervalSeconds,
  readP2pWindowDays,
  readP2pWindowHours,
  writeP2pLastKnown,
  writeP2pSettings,
  writeP2pSyncIntervalSeconds,
  writeP2pWindowDays,
  writeP2pWindowHours,
} from "./p2p-rate-settings"
import { SettingsRepository } from "@/shared/settings-repository"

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

describe("p2p-rate-settings", () => {
  it("manual: absent → null", async () => {
    const settings = makeSettings({})
    expect(await readP2pManualOverride(settings)).toBe(null)
  })

  it('manual: "48750" → 48750', async () => {
    const settings = makeSettings({ [P2P_RATE_MANUAL_KEY]: "48750" })
    expect(await readP2pManualOverride(settings)).toBe(48750)
  })

  it('manual: legacy value "4875" → 48750 (×10)', async () => {
    const settings = makeSettings({ [P2P_RATE_MANUAL_KEY]: "4875" })
    expect(await readP2pManualOverride(settings)).toBe(48750)
  })

  it('manual: "abc"/"-1"/"0"/"48.75" → null', async () => {
    expect(await readP2pManualOverride(makeSettings({ [P2P_RATE_MANUAL_KEY]: "abc" }))).toBe(null)
    expect(await readP2pManualOverride(makeSettings({ [P2P_RATE_MANUAL_KEY]: "-1" }))).toBe(null)
    expect(await readP2pManualOverride(makeSettings({ [P2P_RATE_MANUAL_KEY]: "0" }))).toBe(null)
    expect(await readP2pManualOverride(makeSettings({ [P2P_RATE_MANUAL_KEY]: "48.75" }))).toBe(null)
  })

  it("last-known: absent/invalid JSON/wrong shape → null", async () => {
    expect(await readP2pLastKnown(makeSettings({}))).toBe(null)
    expect(await readP2pLastKnown(makeSettings({ [P2P_RATE_LAST_KEY]: "not json" }))).toBe(null)
    expect(await readP2pLastKnown(makeSettings({ [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 4875 }) }))).toBe(null)
    expect(await readP2pLastKnown(makeSettings({ [P2P_RATE_LAST_KEY]: JSON.stringify({ at: "2024-01-01T00:00:00.000Z" }) }))).toBe(null)
    expect(await readP2pLastKnown(makeSettings({ [P2P_RATE_LAST_KEY]: JSON.stringify({ value: "4875", at: "2024-01-01T00:00:00.000Z" }) }))).toBe(null)
  })

  it("last-known: valid {value, at} is read as milli", async () => {
    const at = "2024-01-01T00:00:00.000Z"
    const settings = makeSettings({ [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 48750, at }) })
    expect(await readP2pLastKnown(settings)).toEqual({ value: 48750, at })
  })

  it("writeP2pLastKnown → read-back round-trip (new {value, at} shape)", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    await writeP2pLastKnown(settings, 48750, "2024-01-01T00:00:00.000Z")
    expect(store[P2P_RATE_LAST_KEY]).toBe(JSON.stringify({ value: 48750, at: "2024-01-01T00:00:00.000Z" }))
    expect(await readP2pLastKnown(settings)).toEqual({ value: 48750, at: "2024-01-01T00:00:00.000Z" })
  })

  it("history: missing/empty → []", async () => {
    expect(await readP2pHistory(makeSettings({}))).toEqual([])
    expect(await readP2pHistory(makeSettings({ [P2P_RATE_HISTORY_KEY]: "" }))).toEqual([])
  })

  it("history: reads legacy stored value points as milli (×10)", async () => {
    const settings = makeSettings({
      [P2P_RATE_HISTORY_KEY]: JSON.stringify([{ day: "2024-01-01", egpPerUsdtValue: 4875 }]),
    })
    expect(await readP2pHistory(settings)).toEqual([{ day: "2024-01-01", egpPerUsdtValue: 48750 }])
  })

  it("history: malformed JSON → []", async () => {
    expect(await readP2pHistory(makeSettings({ [P2P_RATE_HISTORY_KEY]: "not json" }))).toEqual([])
  })

  describe("p2p settings helpers", () => {
    it("windowDays: default 1, invalid → default", async () => {
      expect(await readP2pWindowDays(makeSettings({}))).toBe(DEFAULT_P2P_WINDOW_DAYS)
      expect(await readP2pWindowDays(makeSettings({ [P2P_WINDOW_DAYS_KEY]: "3" }))).toBe(3)
      expect(await readP2pWindowDays(makeSettings({ [P2P_WINDOW_DAYS_KEY]: "0" }))).toBe(1)
      expect(await readP2pWindowDays(makeSettings({ [P2P_WINDOW_DAYS_KEY]: "31" }))).toBe(1)
      expect(await readP2pWindowDays(makeSettings({ [P2P_WINDOW_DAYS_KEY]: "abc" }))).toBe(1)
      expect(await readP2pWindowDays(makeSettings({ [P2P_WINDOW_DAYS_KEY]: "1.5" }))).toBe(1)
    })

    it("syncInterval: default 300, stored 300 honored, bounds 300-10800", async () => {
      expect(await readP2pSyncIntervalSeconds(makeSettings({}))).toBe(300)
      expect(await readP2pSyncIntervalSeconds(makeSettings({ [P2P_SYNC_INTERVAL_SECONDS_KEY]: "300" }))).toBe(300)
      expect(await readP2pSyncIntervalSeconds(makeSettings({ [P2P_SYNC_INTERVAL_SECONDS_KEY]: "7200" }))).toBe(7200)
      expect(await readP2pSyncIntervalSeconds(makeSettings({ [P2P_SYNC_INTERVAL_SECONDS_KEY]: "10799" }))).toBe(10799)
      expect(await readP2pSyncIntervalSeconds(makeSettings({ [P2P_SYNC_INTERVAL_SECONDS_KEY]: "10800" }))).toBe(10800)
      expect(await readP2pSyncIntervalSeconds(makeSettings({ [P2P_SYNC_INTERVAL_SECONDS_KEY]: "299" }))).toBe(300)
      expect(await readP2pSyncIntervalSeconds(makeSettings({ [P2P_SYNC_INTERVAL_SECONDS_KEY]: "10801" }))).toBe(300)
      expect(await readP2pSyncIntervalSeconds(makeSettings({ [P2P_SYNC_INTERVAL_SECONDS_KEY]: "abc" }))).toBe(300)
    })

    it("writeP2pWindowDays / writeP2pSyncIntervalSeconds validate ranges", async () => {
      const settings = makeSettings({})
      await writeP2pWindowDays(settings, 1)
      expect(await readP2pWindowDays(settings)).toBe(1)
      await writeP2pWindowDays(settings, 30)
      expect(await readP2pWindowDays(settings)).toBe(30)
      await expect(writeP2pWindowDays(settings, 0)).rejects.toThrow(RangeError)
      await expect(writeP2pWindowDays(settings, 31)).rejects.toThrow(RangeError)
      await expect(writeP2pWindowDays(settings, 1.5)).rejects.toThrow(RangeError)

      await writeP2pSyncIntervalSeconds(settings, 300)
      expect(await readP2pSyncIntervalSeconds(settings)).toBe(300)
      await writeP2pSyncIntervalSeconds(settings, 10800)
      expect(await readP2pSyncIntervalSeconds(settings)).toBe(10800)
      const low = await writeP2pSyncIntervalSeconds(settings, 299).catch((e) => e)
      expect(low).toBeInstanceOf(RangeError)
      expect((low as RangeError).message).toContain("300")
      expect((low as RangeError).message).toContain("10800")
      const high = await writeP2pSyncIntervalSeconds(settings, 10801).catch((e) => e)
      expect(high).toBeInstanceOf(RangeError)
      expect((high as RangeError).message).toContain("300")
      expect((high as RangeError).message).toContain("10800")
      await expect(writeP2pSyncIntervalSeconds(settings, 60)).rejects.toThrow(RangeError)
      await expect(writeP2pSyncIntervalSeconds(settings, 59)).rejects.toThrow(RangeError)
      await expect(writeP2pSyncIntervalSeconds(settings, 7.2)).rejects.toThrow(RangeError)
    })

    it("readP2pSettings / writeP2pSettings round-trip with constants", async () => {
      const settings = makeSettings({})
      expect(await readP2pSettings(settings)).toEqual({
        windowHours: 24,
        minWindowHours: 1,
        maxWindowHours: 720,
        syncIntervalSeconds: 300,
        minSyncIntervalSeconds: 300,
        recommendedSyncIntervalSeconds: 300,
        maxSyncIntervalSeconds: 10800,
        outlierSigma: 2,
        minOutlierSigma: 1,
        maxOutlierSigma: 5,
      })
      await writeP2pSettings(settings, { windowHours: 168, syncIntervalSeconds: 300, outlierSigma: 3 })
      expect(await readP2pSettings(settings)).toEqual({
        windowHours: 168,
        minWindowHours: 1,
        maxWindowHours: 720,
        syncIntervalSeconds: 300,
        minSyncIntervalSeconds: 300,
        recommendedSyncIntervalSeconds: 300,
        maxSyncIntervalSeconds: 10800,
        outlierSigma: 3,
        minOutlierSigma: 1,
        maxOutlierSigma: 5,
      })
      await writeP2pSettings(settings, { windowHours: 168, syncIntervalSeconds: 7200, outlierSigma: 3 })
      expect(await readP2pSettings(settings)).toEqual({
        windowHours: 168,
        minWindowHours: 1,
        maxWindowHours: 720,
        syncIntervalSeconds: 7200,
        minSyncIntervalSeconds: 300,
        recommendedSyncIntervalSeconds: 300,
        maxSyncIntervalSeconds: 10800,
        outlierSigma: 3,
        minOutlierSigma: 1,
        maxOutlierSigma: 5,
      })
      // invalid in either field throws without partial write
      await expect(writeP2pSettings(settings, { windowHours: 168, syncIntervalSeconds: 299, outlierSigma: 3 })).rejects.toThrow(RangeError)
      expect(await readP2pSettings(settings)).toEqual({
        windowHours: 168,
        minWindowHours: 1,
        maxWindowHours: 720,
        syncIntervalSeconds: 7200,
        minSyncIntervalSeconds: 300,
        recommendedSyncIntervalSeconds: 300,
        maxSyncIntervalSeconds: 10800,
        outlierSigma: 3,
        minOutlierSigma: 1,
        maxOutlierSigma: 5,
      })
      await expect(writeP2pSettings(settings, { windowHours: 168, syncIntervalSeconds: 10801, outlierSigma: 3 })).rejects.toThrow(RangeError)
      await expect(writeP2pSettings(settings, { windowHours: 168, syncIntervalSeconds: 300, outlierSigma: 6 })).rejects.toThrow(RangeError)
      expect(await readP2pSettings(settings)).toEqual({
        windowHours: 168,
        minWindowHours: 1,
        maxWindowHours: 720,
        syncIntervalSeconds: 7200,
        minSyncIntervalSeconds: 300,
        recommendedSyncIntervalSeconds: 300,
        maxSyncIntervalSeconds: 10800,
        outlierSigma: 3,
        minOutlierSigma: 1,
        maxOutlierSigma: 5,
      })
    })

    it("windowHours: default 24, new key wins, legacy window_days falls back ×24, invalid → 24", async () => {
      expect(await readP2pWindowHours(makeSettings({}))).toBe(DEFAULT_P2P_WINDOW_HOURS)
      expect(await readP2pWindowHours(makeSettings({ [P2P_WINDOW_HOURS_KEY]: "48" }))).toBe(48)
      expect(await readP2pWindowHours(makeSettings({ [P2P_WINDOW_DAYS_KEY]: "2" }))).toBe(48)
      expect(await readP2pWindowHours(makeSettings({ [P2P_WINDOW_DAYS_KEY]: "7" }))).toBe(168)
      // new key wins over legacy
      expect(await readP2pWindowHours(makeSettings({ [P2P_WINDOW_HOURS_KEY]: "10", [P2P_WINDOW_DAYS_KEY]: "2" }))).toBe(10)
      // invalid hours → 24 (no legacy)
      expect(await readP2pWindowHours(makeSettings({ [P2P_WINDOW_HOURS_KEY]: "0" }))).toBe(24)
      expect(await readP2pWindowHours(makeSettings({ [P2P_WINDOW_HOURS_KEY]: "721" }))).toBe(24)
      expect(await readP2pWindowHours(makeSettings({ [P2P_WINDOW_HOURS_KEY]: "abc" }))).toBe(24)
      expect(await readP2pWindowHours(makeSettings({ [P2P_WINDOW_HOURS_KEY]: "1.5" }))).toBe(24)
    })

    it("writeP2pWindowHours validates, sets new key and deletes legacy days key", async () => {
      const store: Record<string, string> = { [P2P_WINDOW_DAYS_KEY]: "7" }
      const settings = makeSettings(store)
      await writeP2pWindowHours(settings, 1)
      expect(store[P2P_WINDOW_HOURS_KEY]).toBe("1")
      expect(store[P2P_WINDOW_DAYS_KEY]).toBeUndefined()
      await writeP2pWindowHours(settings, 720)
      expect(await readP2pWindowHours(settings)).toBe(720)
      await expect(writeP2pWindowHours(settings, 0)).rejects.toThrow(RangeError)
      await expect(writeP2pWindowHours(settings, 721)).rejects.toThrow(RangeError)
      await expect(writeP2pWindowHours(settings, 1.5)).rejects.toThrow(RangeError)
    })

    it("outlier sigma: read returns stored 1-5, defaults on absent/malformed, write stores and validates", async () => {
      expect(await readP2pOutlierSigma(makeSettings({}))).toBe(2)
      expect(await readP2pOutlierSigma(makeSettings({ [P2P_OUTLIER_SIGMA_KEY]: "1" }))).toBe(1)
      expect(await readP2pOutlierSigma(makeSettings({ [P2P_OUTLIER_SIGMA_KEY]: "5" }))).toBe(5)
      expect(await readP2pOutlierSigma(makeSettings({ [P2P_OUTLIER_SIGMA_KEY]: "0" }))).toBe(2)
      expect(await readP2pOutlierSigma(makeSettings({ [P2P_OUTLIER_SIGMA_KEY]: "6" }))).toBe(2)
      expect(await readP2pOutlierSigma(makeSettings({ [P2P_OUTLIER_SIGMA_KEY]: "2.5" }))).toBe(2)
      expect(await readP2pOutlierSigma(makeSettings({ [P2P_OUTLIER_SIGMA_KEY]: "abc" }))).toBe(2)

      const store: Record<string, string> = {}
      const settings = makeSettings(store)
      await writeP2pSettings(settings, { windowHours: 24, syncIntervalSeconds: 10_800, outlierSigma: 4 })
      expect(store[P2P_OUTLIER_SIGMA_KEY]).toBe("4")
      expect(await readP2pOutlierSigma(settings)).toBe(4)
      await expect(writeP2pSettings(settings, { windowHours: 24, syncIntervalSeconds: 10_800, outlierSigma: 0 })).rejects.toThrow(RangeError)
      await expect(writeP2pSettings(settings, { windowHours: 24, syncIntervalSeconds: 10_800, outlierSigma: 6 })).rejects.toThrow(RangeError)
      await expect(writeP2pSettings(settings, { windowHours: 24, syncIntervalSeconds: 10_800, outlierSigma: 2.5 })).rejects.toThrow(RangeError)
      expect(await readP2pOutlierSigma(settings)).toBe(4)
    })
  })
})

describe("P2P tracking helpers", () => {
  it("maps tracking window metadata and falls back to sampleWeight/avgValue", () => {
    expect(
      p2pHistoryPointFromTrackingWindow({
        windowStart: new Date("2024-06-01T11:00:00.000Z"),
        minValue: 48000,
        maxValue: 54000,
        avgValue: 50700,
        currentValue: 52000,
        sampleWeight: 10,
        metadata: { offerCount: 10, priceSumValue: 507000, stdDevEgpPerUsdtValue: 1900, outlierCount: 2 },
      }),
    ).toEqual({
      day: "2024-06-01",
      hour: "2024-06-01T11:00:00.000Z",
      egpPerUsdtValue: 52000,
      minEgpPerUsdtValue: 48000,
      avgEgpPerUsdtValue: 50700,
      maxEgpPerUsdtValue: 54000,
      offerCount: 10,
      priceSumValue: 507000,
      stdDevEgpPerUsdtValue: 1900,
      outlierCount: 2,
      lastObservedAt: "2024-06-01T11:00:00.000Z",
    })

    expect(
      p2pHistoryPointFromTrackingWindow({
        windowStart: new Date("2024-06-01T12:00:00.000Z"),
        minValue: 49000,
        maxValue: 51000,
        avgValue: 50000,
        currentValue: 50500,
        sampleWeight: 4,
        metadata: null,
      }),
    ).toEqual({
      day: "2024-06-01",
      hour: "2024-06-01T12:00:00.000Z",
      egpPerUsdtValue: 50500,
      minEgpPerUsdtValue: 49000,
      avgEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 51000,
      offerCount: 4,
      priceSumValue: 200000,
      lastObservedAt: "2024-06-01T12:00:00.000Z",
    })
  })

  it("aggregates range from tracking-derived points (min/max/weighted avg/adCount/stddev/outliers)", () => {
    const points = [
      p2pHistoryPointFromTrackingWindow({
        windowStart: new Date("2024-06-01T10:00:00.000Z"),
        minValue: 48000,
        maxValue: 50000,
        avgValue: 49000,
        currentValue: 49500,
        sampleWeight: 2,
        metadata: { offerCount: 2, priceSumValue: 98000, stdDevEgpPerUsdtValue: 500, outlierCount: 1 },
      }),
      p2pHistoryPointFromTrackingWindow({
        windowStart: new Date("2024-06-01T11:00:00.000Z"),
        minValue: 49000,
        maxValue: 53000,
        avgValue: 50000,
        currentValue: 52000,
        sampleWeight: 2,
        metadata: { offerCount: 2, priceSumValue: 100000, stdDevEgpPerUsdtValue: 700, outlierCount: 1 },
      }),
    ]
    expect(aggregateP2pWindowRange(points)).toEqual({
      minEgpPerUsdtValue: 48000,
      avgEgpPerUsdtValue: 49500,
      maxEgpPerUsdtValue: 53000,
      adCount: 4,
      priceSumValue: 198000,
      outlierCount: 2,
      stdDevEgpPerUsdtValue: 787,
    })
  })

  it("returns null for empty aggregation input", () => {
    expect(aggregateP2pWindowRange([])).toBeNull()
  })

  it("scales a uniformly legacy window (ISO minor ×100) to milli before aggregating", () => {
    expect(
      aggregateP2pWindowRange([
        {
          day: "2026-11-13",
          hour: "2026-11-13T19:00:00.000Z",
          egpPerUsdtValue: 5499,
          minEgpPerUsdtValue: 5485,
          avgEgpPerUsdtValue: 5495,
          maxEgpPerUsdtValue: 5500,
          offerCount: 2,
          priceSumValue: 10990,
          lastObservedAt: "2026-11-13T19:00:00.000Z",
        },
      ]),
    ).toEqual({
      minEgpPerUsdtValue: 54850,
      avgEgpPerUsdtValue: 54950,
      maxEgpPerUsdtValue: 55000,
      adCount: 2,
      priceSumValue: 109900,
      outlierCount: 0,
    })
  })

  it("skips an internally mixed window so it does not corrupt the result", () => {
    expect(
      aggregateP2pWindowRange([
        {
          day: "2026-11-13",
          hour: "2026-11-13T20:00:00.000Z",
          egpPerUsdtValue: 54950,
          minEgpPerUsdtValue: 5489,
          avgEgpPerUsdtValue: 17633,
          maxEgpPerUsdtValue: 54950,
          offerCount: 3,
          priceSumValue: 52899,
          lastObservedAt: "2026-11-13T20:00:00.000Z",
        },
      ]),
    ).toBeNull()
  })

  it("leaves a normal milli window unchanged", () => {
    expect(
      aggregateP2pWindowRange([
        {
          day: "2026-11-13",
          hour: "2026-11-13T21:00:00.000Z",
          egpPerUsdtValue: 54990,
          minEgpPerUsdtValue: 54850,
          avgEgpPerUsdtValue: 54950,
          maxEgpPerUsdtValue: 55000,
          offerCount: 2,
          priceSumValue: 109900,
          lastObservedAt: "2026-11-13T21:00:00.000Z",
        },
      ]),
    ).toEqual({
      minEgpPerUsdtValue: 54850,
      avgEgpPerUsdtValue: 54950,
      maxEgpPerUsdtValue: 55000,
      adCount: 2,
      priceSumValue: 109900,
      outlierCount: 0,
    })
  })
})
