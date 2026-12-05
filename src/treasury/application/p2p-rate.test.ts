import { describe, expect, it } from "vitest"
import { createP2pRateReader, readP2pLatestRate } from "@/treasury/application/p2p-rate"
import { P2P_RATE_LAST_KEY, P2P_SYNC_INTERVAL_SECONDS_KEY } from "@/treasury/application/p2p-rate-settings"
import { P2P_RATE_TODAY_KEY } from "@/treasury/application/p2p-today"
import { SettingsRepository } from "@/shared/settings-repository"
import { P2pQuoteProvider } from "@/treasury/application/p2p-rate"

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


function makeTracking(log: any[] = [], opts: { fail?: boolean } = {}) {
  return {
    log,
    tracking: {
      recordSample: async (input: any) => {
        log.push(input)
        if (opts.fail) throw new Error("tracking fail")
        return {} as any
      },
    } as Pick<import("@/tracking").TrackingService, "recordSample">,
  }
}


describe("p2p-rate reader", () => {
  it("(a) first read → provider called once, source \"binance-p2p\", stale false", async () => {
    let calls = 0
    let lastOptions: unknown
    const provider: P2pQuoteProvider = {
      readQuote: async (options) => {
        calls++
        lastOptions = options
        return { egpPerUsdtValue: 48750, fetchedAt: "2024-01-01T00:00:00.000Z" }
      },
    }
    const settings = makeSettings({})
    const now = () => "2024-01-01T00:00:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    const res = await reader.read()
    expect(calls).toBe(1)
    expect(lastOptions).toEqual({ outlierSigma: 2 })
    expect(res?.source).toBe("binance-p2p")
    expect(res?.stale).toBe(false)
  })

  it("(b) read again within TTL → provider still called once (cached)", async () => {
    let calls = 0
    const nowVals = ["2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:30.000Z"]
    let i = 0
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        calls++
        return { egpPerUsdtValue: 48750, fetchedAt: nowVals[0] }
      },
    }
    const settings = makeSettings({})
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    await reader.read()
    expect(calls).toBe(1)
  })

  it("(c) read after TTL → called twice", async () => {
    let calls = 0
    const nowVals = ["2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T03:00:00.001Z"]
    let i = 0
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        calls++
        return { egpPerUsdtValue: 48750, fetchedAt: nowVals[0] }
      },
    }
    const settings = makeSettings({})
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now, ttlMs: 60_000 })
    await reader.read()
    await reader.read()
    expect(calls).toBe(2)
  })

  it("(d) provider throws with cache present (even expired) → cached value, stale true", async () => {
    let calls = 0
    const nowVals = ["2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T03:00:00.001Z"]
    let i = 0
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        calls++
        if (calls === 1) {
          return { egpPerUsdtValue: 48750, fetchedAt: nowVals[0] }
        }
        throw new Error("fail")
      },
    }
    const settings = makeSettings({})
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now, ttlMs: 60_000 })
    const first = await reader.read()
    expect(first?.egpPerUsdtValue).toBe(48750)
    const second = await reader.read()
    expect(second?.egpPerUsdtValue).toBe(48750)
    expect(second?.stale).toBe(true)
    expect(second?.source).toBe("binance-p2p")
  })

  it("(e) provider throws, no cache, manual set → source \"settings:manual\", stale true, fetchedAt null", async () => {
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        throw new Error("fail")
      },
    }
    const settings = makeSettings({ "rate:usdt:p2p": "49000" })
    const now = () => "2024-01-01T00:00:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    const res = await reader.read()
    expect(res?.egpPerUsdtValue).toBe(49000)
    expect(res?.source).toBe("settings:manual")
    expect(res?.stale).toBe(true)
    expect(res?.fetchedAt).toBe(null)
  })

  it("(f) provider throws, no cache, no manual, last-known stored → source \"settings:last-known\", stale true, fetchedAt = stored at", async () => {
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        throw new Error("fail")
      },
    }
    const at = "2024-01-01T00:00:00.000Z"
    const settings = makeSettings({ [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 48750, at }) })
    const now = () => "2024-01-01T01:00:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    const res = await reader.read()
    expect(res?.egpPerUsdtValue).toBe(48750)
    expect(res?.source).toBe("settings:last-known")
    expect(res?.stale).toBe(true)
    expect(res?.fetchedAt).toBe(at)
  })

  it("(g) provider throws, nothing available → null", async () => {
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        throw new Error("fail")
      },
    }
    const settings = makeSettings({})
    const now = () => "2024-01-01T00:00:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    const res = await reader.read()
    expect(res).toBe(null)
  })

  it("(h) fresh success persists last-known (assert settings.set called with P2P_RATE_LAST_KEY and correct JSON)", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({ egpPerUsdtValue: 48750, fetchedAt: "2024-01-01T00:00:00.000Z" }),
    }
    const now = () => "2024-01-01T00:00:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    expect(store[P2P_RATE_LAST_KEY]).toBe(JSON.stringify({ value: 48750, at: "2024-01-01T00:00:00.000Z" }))
  })

  it("(i) settings.set throws during persist → read still returns the live rate", async () => {
    const settings: SettingsRepository = {
      get: async () => null,
      set: async () => {
        throw new Error("fail")
      },
      delete: async () => {},
      all: async () => ({}),
    }
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({ egpPerUsdtValue: 48750, fetchedAt: "2024-01-01T00:00:00.000Z" }),
    }
    const now = () => "2024-01-01T00:00:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    const res = await reader.read()
    expect(res?.egpPerUsdtValue).toBe(48750)
    expect(res?.source).toBe("binance-p2p")
    expect(res?.stale).toBe(false)
  })

  it("records a single tracking value when there are no range stats", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({ egpPerUsdtValue: 48750, fetchedAt: "2024-01-01T15:30:00.000Z" }),
    }
    const now = () => "2024-01-01T15:30:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    expect(trackingLog).toEqual([
      {
        seriesKey: "p2p:usdt",
        at: new Date("2024-01-01T15:30:00.000Z"),
        value: 48750,
        weight: 1,
      },
    ])
  })

  it("a cache hit does not record again", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    const nowVals = ["2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:30.000Z"]
    let i = 0
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({ egpPerUsdtValue: 48750, fetchedAt: nowVals[0] }),
    }
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    await reader.read()
    expect(trackingLog).toHaveLength(1)
  })

  it("passes through per-method fields on a fresh quote and returns null for a manual fallback", async () => {
    const range = { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000, adCount: 10 }
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({
        egpPerUsdtValue: 52000,
        fetchedAt: "2024-01-01T00:00:00.000Z",
        bankTransferEgpPerUsdtValue: 52000,
        vodafoneEgpPerUsdtValue: 49000,
        range,
      }),
    }
    const { tracking } = makeTracking()
    const reader = createP2pRateReader({ provider, settings: makeSettings({}), tracking, now: () => "2024-01-01T00:00:00.000Z" })
    const fresh = await reader.read()
    expect(fresh?.bankTransferEgpPerUsdtValue).toBe(52000)
    expect(fresh?.vodafoneEgpPerUsdtValue).toBe(49000)
    expect(fresh?.range).toEqual(range)

    const fallbackReader = createP2pRateReader({
      provider: { readQuote: async () => { throw new Error("fail") } },
      settings: makeSettings({ "rate:usdt:p2p": "49000" }),
      tracking: makeTracking().tracking,
      now: () => "2024-01-01T00:00:00.000Z",
    })
    const fallback = await fallbackReader.read()
    expect(fallback?.bankTransferEgpPerUsdtValue).toBeNull()
    expect(fallback?.vodafoneEgpPerUsdtValue).toBeNull()
    expect(fallback?.range).toBeNull()
  })

  it("ranges survive cache-hit and stale paths, and are null for a last-known fallback", async () => {
    const range = { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000, adCount: 10 }
    let calls = 0
    // Each fresh read consumes three now() calls (start, cache stamp, history
    // stamp); the cache hit consumes one and the stale read one.
    const nowVals = ["2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:02:00.000Z", "2024-01-01T00:05:00.001Z"]
    let i = 0
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        calls++
        if (calls === 1) {
          return {
            egpPerUsdtValue: 52000,
            fetchedAt: nowVals[0],
            bankTransferEgpPerUsdtValue: 52000,
            vodafoneEgpPerUsdtValue: 49000,
            range,
          }
        }
        throw new Error("fail")
      },
    }
    const settings = makeSettings({})
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now, ttlMs: 300_000 })

    const fresh = await reader.read()
    expect(fresh?.range).toEqual(range)

    // Cache hit: second read within TTL serves the cached range.
    const cached = await reader.read()
    expect(cached?.stale).toBe(false)
    expect(cached?.range).toEqual(range)

    // Stale: provider fails after TTL, cached range is still served.
    const stale = await reader.read()
    expect(stale?.stale).toBe(true)
    expect(stale?.range).toEqual(range)

    const lastKnownReader = createP2pRateReader({
      provider: { readQuote: async () => { throw new Error("fail") } },
      settings: makeSettings({ [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 48750, at: "2024-01-01T00:00:00.000Z" }) }),
      tracking: makeTracking().tracking,
      now: () => "2024-01-01T01:00:00.000Z",
    })
    const lastKnown = await lastKnownReader.read()
    expect(lastKnown?.source).toBe("settings:last-known")
    expect(lastKnown?.range).toBeNull()
  })

  it("records a range tracking sample on a fresh fetch with stats", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    const range = { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000, adCount: 10, priceSumValue: 507000, stdDevEgpPerUsdtValue: 1900, outlierCount: 2 }
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({ egpPerUsdtValue: 52000, fetchedAt: "2024-01-01T15:30:00.000Z", range }),
    }
    const now = () => "2024-01-01T15:30:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    expect(trackingLog).toEqual([
      {
        seriesKey: "p2p:usdt",
        at: new Date("2024-01-01T15:30:00.000Z"),
        value: 52000,
        minValue: 48000,
        maxValue: 54000,
        avgValue: 50700,
        weight: 10,
        metadata: { offerCount: 10, stdDevEgpPerUsdtValue: 1900, outlierCount: 2, priceSumValue: 507000 },
      },
    ])
  })

  it("omits undefined/null metadata fields from the tracking record", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    const range = { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000, adCount: 10, priceSumValue: 507000 }
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({ egpPerUsdtValue: 52000, fetchedAt: "2024-01-01T15:30:00.000Z", range }),
    }
    const now = () => "2024-01-01T15:30:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    expect(trackingLog[0].metadata).toEqual({ offerCount: 10, priceSumValue: 507000 })
    expect(trackingLog[0].metadata).not.toHaveProperty("stdDevEgpPerUsdtValue")
    expect(trackingLog[0].metadata).not.toHaveProperty("outlierCount")
  })

  it("records each distinct fresh observation", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    let calls = 0
    const quotes = [
      { egpPerUsdtValue: 50000, fetchedAt: "2024-01-01T10:00:00.000Z", range: { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 49000, maxEgpPerUsdtValue: 50000, adCount: 2, priceSumValue: 98000 } },
      { egpPerUsdtValue: 51000, fetchedAt: "2024-01-01T13:00:00.000Z", range: { minEgpPerUsdtValue: 49000, avgEgpPerUsdtValue: 50000, maxEgpPerUsdtValue: 52000, adCount: 2, priceSumValue: 100000 } },
    ]
    const provider: P2pQuoteProvider = {
      readQuote: async () => quotes[calls++]!,
    }
    let nowCalls = 0
    const times = ["2024-01-01T10:00:00.000Z", "2024-01-01T10:00:00.000Z", "2024-01-01T10:00:00.000Z", "2024-01-01T13:00:00.001Z", "2024-01-01T13:00:00.001Z", "2024-01-01T13:00:00.001Z"]
    const now = () => times[Math.min(nowCalls++, times.length - 1)]!
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    await reader.read()
    expect(trackingLog).toHaveLength(2)
    expect(trackingLog[0].at).toEqual(new Date("2024-01-01T10:00:00.000Z"))
    expect(trackingLog[0].value).toBe(50000)
    expect(trackingLog[1].at).toEqual(new Date("2024-01-01T13:00:00.000Z"))
    expect(trackingLog[1].value).toBe(51000)
  })

  it("records a second fresh observation in the same hour as a separate range sample", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    let calls = 0
    const quotes = [
      { egpPerUsdtValue: 50000, fetchedAt: "2024-01-01T10:00:00.000Z", range: { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 49000, maxEgpPerUsdtValue: 50000, adCount: 2, priceSumValue: 98000 } },
      { egpPerUsdtValue: 51000, fetchedAt: "2024-01-01T10:30:00.000Z", range: { minEgpPerUsdtValue: 49000, avgEgpPerUsdtValue: 50000, maxEgpPerUsdtValue: 52000, adCount: 2, priceSumValue: 100000 } },
    ]
    const provider: P2pQuoteProvider = { readQuote: async () => quotes[calls++]! }
    let nowCalls = 0
    const times = ["2024-01-01T10:00:00.000Z", "2024-01-01T10:00:00.000Z", "2024-01-01T10:00:00.000Z", "2024-01-01T13:00:00.001Z", "2024-01-01T13:00:00.001Z", "2024-01-01T13:00:00.001Z"]
    const now = () => times[Math.min(nowCalls++, times.length - 1)]!
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    await reader.read()
    expect(trackingLog).toHaveLength(2)
    expect(trackingLog[1]).toMatchObject({
      seriesKey: "p2p:usdt",
      at: new Date("2024-01-01T10:30:00.000Z"),
      value: 51000,
      minValue: 49000,
      maxValue: 52000,
      avgValue: 50000,
      weight: 2,
    })
  })

  it("ttl: sync interval setting drives cache TTL when no ttlMs override", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    // Explicit interval: 10_800s. Cache hit before 3h, refetch after 3h + 1ms.
    const { writeP2pSyncIntervalSeconds } = await import("./p2p-rate-settings")
    await writeP2pSyncIntervalSeconds(settings, 10_800)
    let calls = 0
    const firstAt = "2024-01-01T00:00:00.000Z"
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        calls++
        return { egpPerUsdtValue: 48750, fetchedAt: firstAt }
      },
    }
    const beforeExpiry = "2024-01-01T02:59:59.999Z"
    const afterExpiry = "2024-01-01T03:00:00.001Z"
    const nowVals = [firstAt, firstAt, firstAt, beforeExpiry, afterExpiry, afterExpiry, afterExpiry]
    let i = 0
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]!
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    await reader.read()
    expect(calls).toBe(1)
    await reader.read()
    expect(calls).toBe(2)
  })

  it("ttl: when sync interval settings read throws, fallback TTL is 300s", async () => {
    const settings: SettingsRepository = {
      get: async () => {
        throw new Error("settings unavailable")
      },
      set: async () => {},
      delete: async () => {},
      all: async () => ({}),
    }
    let calls = 0
    const firstAt = "2024-01-01T00:00:00.000Z"
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        calls++
        return { egpPerUsdtValue: 48750, fetchedAt: firstAt }
      },
    }
    // 300s = 5m. Cache hit before 5m, refetch after 5m + 1ms.
    const beforeExpiry = "2024-01-01T00:04:59.999Z" // +299_999ms
    const afterExpiry = "2024-01-01T00:05:00.001Z" // +300_001ms
    const nowVals = [firstAt, firstAt, firstAt, beforeExpiry, afterExpiry, afterExpiry, afterExpiry]
    let i = 0
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]!
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    await reader.read()
    expect(calls).toBe(1)
    await reader.read()
    expect(calls).toBe(2)
  })

  it("ttl: explicit ttlMs below minimum clamps to minimum", async () => {
    let calls = 0
    const nowVals = ["2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:10.000Z"]
    let i = 0
    const provider: P2pQuoteProvider = {
      readQuote: async () => {
        calls++
        return { egpPerUsdtValue: 48750, fetchedAt: nowVals[0] }
      },
    }
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]!
    const reader = createP2pRateReader({ provider, settings: makeSettings({}), tracking: makeTracking().tracking, now, ttlMs: 1000 })
    await reader.read()
    await reader.read()
    // 10s < clamped 300s → still cached
    expect(calls).toBe(1)
  })

  it("manual fallback does not record tracking", async () => {
    const store: Record<string, string> = { "rate:usdt:p2p": "49000" }
    const settings = makeSettings(store)
    const provider: P2pQuoteProvider = {
      readQuote: async () => { throw new Error("fail") },
    }
    const now = () => "2024-01-01T15:30:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    const res = await reader.read()
    expect(res?.source).toBe("settings:manual")
    expect(trackingLog).toHaveLength(0)
  })

  it("last-known fallback does not record tracking", async () => {
    const store: Record<string, string> = { [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 48750, at: "2024-01-01T00:00:00.000Z" }) }
    const settings = makeSettings(store)
    const provider: P2pQuoteProvider = {
      readQuote: async () => { throw new Error("fail") },
    }
    const now = () => "2024-01-01T15:30:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    const res = await reader.read()
    expect(res?.source).toBe("settings:last-known")
    expect(trackingLog).toHaveLength(0)
  })

  it("a tracking failure does not break the read", async () => {
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({
        egpPerUsdtValue: 52000,
        currentEgpPerUsdtValue: 49000,
        fetchedAt: "2024-01-01T15:30:00.000Z",
        allEligibleStats: { minEgpPerUsdtValue: 48000, maxEgpPerUsdtValue: 54000, avgEgpPerUsdtValue: 50700, offerCount: 10, priceSumValue: 507000, sumSquaresValue: 25744900000, stdDevEgpPerUsdtValue: 1900, outlierCount: 2 },
      }),
    }
    const settings = makeSettings({})
    const now = () => "2024-01-01T15:30:00.000Z"
    const { tracking } = makeTracking([], { fail: true })
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    const res = await reader.read()
    expect(res?.source).toBe("binance-p2p")
    expect(res?.stale).toBe(false)
    expect(res?.egpPerUsdtValue).toBe(49000)
  })

  describe("readP2pLatestRate", () => {
    it("returns null when there is no last-known price", async () => {
      const settings = makeSettings({})
      await expect(readP2pLatestRate(settings, "2024-01-01T01:00:00.000Z")).resolves.toBeNull()
    })

    it("reads last-known 100s old with interval 300s as not stale", async () => {
      const at = "2024-01-01T00:00:00.000Z"
      const settings = makeSettings({
        [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 48750, at }),
        [P2P_SYNC_INTERVAL_SECONDS_KEY]: "300",
      })
      await expect(readP2pLatestRate(settings, "2024-01-01T00:01:40.000Z")).resolves.toEqual({
        egpPerUsdtValue: 48750,
        fetchedAt: at,
        stale: false,
      })
    })

    it("reads last-known 500s old with interval 300s as not stale (2x grace)", async () => {
      const at = "2024-01-01T00:00:00.000Z"
      const settings = makeSettings({
        [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 48750, at }),
        [P2P_SYNC_INTERVAL_SECONDS_KEY]: "300",
      })
      await expect(readP2pLatestRate(settings, "2024-01-01T00:08:20.000Z")).resolves.toEqual({
        egpPerUsdtValue: 48750,
        fetchedAt: at,
        stale: false,
      })
    })

    it("reads last-known 700s old with interval 300s as stale", async () => {
      const at = "2024-01-01T00:00:00.000Z"
      const settings = makeSettings({
        [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 48750, at }),
        [P2P_SYNC_INTERVAL_SECONDS_KEY]: "300",
      })
      await expect(readP2pLatestRate(settings, "2024-01-01T00:11:40.000Z")).resolves.toEqual({
        egpPerUsdtValue: 48750,
        fetchedAt: at,
        stale: true,
      })
    })

    it("uses the stored sync interval for staleness", async () => {
      const at = "2024-01-01T00:00:00.000Z"
      const settings = makeSettings({
        [P2P_RATE_LAST_KEY]: JSON.stringify({ value: 48750, at }),
        [P2P_SYNC_INTERVAL_SECONDS_KEY]: "7200",
      })
      await expect(readP2pLatestRate(settings, "2024-01-01T01:00:00.000Z")).resolves.toEqual({
        egpPerUsdtValue: 48750,
        fetchedAt: at,
        stale: false,
      })
      await expect(readP2pLatestRate(settings, "2024-01-01T05:00:00.000Z")).resolves.toEqual({
        egpPerUsdtValue: 48750,
        fetchedAt: at,
        stale: true,
      })
    })
  })

  it("a fresh quote writes the snapshot with the four values", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({
        egpPerUsdtValue: 52000,
        currentEgpPerUsdtValue: 49000,
        fetchedAt: "2024-01-01T15:30:00.000Z",
        allEligibleStats: {
          minEgpPerUsdtValue: 48000,
          maxEgpPerUsdtValue: 54000,
          avgEgpPerUsdtValue: 50700,
          offerCount: 10,
          priceSumValue: 507000,
          sumSquaresValue: 25744900000,
          stdDevEgpPerUsdtValue: 1900,
          outlierCount: 2,
        },
      }),
    }
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now: () => "2024-01-01T15:30:00.000Z" })
    await reader.read()
    const snapshot = JSON.parse(store[P2P_RATE_TODAY_KEY])
    expect(snapshot.day).toBe("2024-01-01")
    expect(snapshot.minEgpPerUsdtValue).toBe(48000)
    expect(snapshot.maxEgpPerUsdtValue).toBe(54000)
    expect(snapshot.avgEgpPerUsdtValue).toBe(50700)
    expect(snapshot.currentEgpPerUsdtValue).toBe(49000)
  })

  it("a second fetch on the same Cairo day merges min/max/avg and updates current", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    let calls = 0
    const quotes = [
      {
        egpPerUsdtValue: 52000,
        currentEgpPerUsdtValue: 49000,
        fetchedAt: "2024-01-01T10:00:00.000Z",
        allEligibleStats: { minEgpPerUsdtValue: 48000, maxEgpPerUsdtValue: 54000, avgEgpPerUsdtValue: 51000, offerCount: 2, priceSumValue: 102000, sumSquaresValue: 5202000000, stdDevEgpPerUsdtValue: 3000, outlierCount: 0 },
      },
      {
        egpPerUsdtValue: 53000,
        currentEgpPerUsdtValue: 47000,
        fetchedAt: "2024-01-01T13:00:00.000Z",
        allEligibleStats: { minEgpPerUsdtValue: 46000, maxEgpPerUsdtValue: 55000, avgEgpPerUsdtValue: 50500, offerCount: 2, priceSumValue: 101000, sumSquaresValue: 5141000000, stdDevEgpPerUsdtValue: 4500, outlierCount: 1 },
      },
    ]
    const provider: P2pQuoteProvider = { readQuote: async () => quotes[calls++]! }
    let nowCalls = 0
    const times = ["2024-01-01T10:00:00.000Z", "2024-01-01T10:00:00.000Z", "2024-01-01T10:00:00.000Z", "2024-01-01T13:00:00.001Z", "2024-01-01T13:00:00.001Z", "2024-01-01T13:00:00.001Z"]
    const now = () => times[Math.min(nowCalls++, times.length - 1)]!
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    await reader.read()
    const snapshot = JSON.parse(store[P2P_RATE_TODAY_KEY])
    expect(snapshot.day).toBe("2024-01-01")
    expect(snapshot.minEgpPerUsdtValue).toBe(46000)
    expect(snapshot.maxEgpPerUsdtValue).toBe(55000)
    expect(snapshot.avgEgpPerUsdtValue).toBe(Math.floor(203000 / 4 + 0.5))
    expect(snapshot.currentEgpPerUsdtValue).toBe(47000)
  })

  it("a fetch on a new Cairo day resets", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    let calls = 0
    const quotes = [
      {
        egpPerUsdtValue: 52000,
        currentEgpPerUsdtValue: 49000,
        fetchedAt: "2024-01-01T21:30:00.000Z", // Cairo 23:30 same day
        allEligibleStats: { minEgpPerUsdtValue: 48000, maxEgpPerUsdtValue: 54000, avgEgpPerUsdtValue: 51000, offerCount: 2, priceSumValue: 102000, sumSquaresValue: 5202000000, stdDevEgpPerUsdtValue: 3000, outlierCount: 0 },
      },
      {
        egpPerUsdtValue: 53000,
        currentEgpPerUsdtValue: 50000,
        fetchedAt: "2024-01-01T22:30:00.000Z", // Cairo 00:30 next day
        allEligibleStats: { minEgpPerUsdtValue: 50000, maxEgpPerUsdtValue: 53000, avgEgpPerUsdtValue: 51500, offerCount: 2, priceSumValue: 103000, sumSquaresValue: 5309000000, stdDevEgpPerUsdtValue: 1500, outlierCount: 0 },
      },
    ]
    const provider: P2pQuoteProvider = { readQuote: async () => quotes[calls++]! }
    let nowCalls = 0
    const times = ["2024-01-01T21:30:00.000Z", "2024-01-01T21:30:00.000Z", "2024-01-01T21:30:00.000Z", "2024-01-01T22:30:00.001Z", "2024-01-01T22:30:00.001Z", "2024-01-01T22:30:00.001Z"]
    const now = () => times[Math.min(nowCalls++, times.length - 1)]!
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    await reader.read()
    const snapshot = JSON.parse(store[P2P_RATE_TODAY_KEY])
    expect(snapshot.day).toBe("2024-01-02")
    expect(snapshot.minEgpPerUsdtValue).toBe(50000)
    expect(snapshot.maxEgpPerUsdtValue).toBe(53000)
    expect(snapshot.avgEgpPerUsdtValue).toBe(51500)
    expect(snapshot.currentEgpPerUsdtValue).toBe(50000)
    expect(snapshot.offerCount).toBe(2)
  })

  it("records tracking using all-eligible stats and current value", async () => {
    const store: Record<string, string> = {}
    const settings = makeSettings(store)
    const provider: P2pQuoteProvider = {
      readQuote: async () => ({
        egpPerUsdtValue: 52000,
        currentEgpPerUsdtValue: 49000,
        fetchedAt: "2024-01-01T15:30:00.000Z",
        allEligibleStats: { minEgpPerUsdtValue: 48000, maxEgpPerUsdtValue: 54000, avgEgpPerUsdtValue: 50700, offerCount: 10, priceSumValue: 507000, sumSquaresValue: 25744900000, stdDevEgpPerUsdtValue: 1900, outlierCount: 2 },
      }),
    }
    const now = () => "2024-01-01T15:30:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    expect(trackingLog).toEqual([
      {
        seriesKey: "p2p:usdt",
        at: new Date("2024-01-01T15:30:00.000Z"),
        value: 49000,
        minValue: 48000,
        maxValue: 54000,
        avgValue: 50700,
        weight: 10,
        metadata: { offerCount: 10, stdDevEgpPerUsdtValue: 1900, outlierCount: 2, priceSumValue: 507000 },
      },
    ])
  })

  it("the reader's egpPerUsdtValue is the cheapest Vodafone current, with the old headline only as a fallback when current is null", async () => {
    let call = 0
    const quotes = [
      { egpPerUsdtValue: 52000, currentEgpPerUsdtValue: 49000, fetchedAt: "2024-01-01T00:00:00.000Z", allEligibleStats: { minEgpPerUsdtValue: 48000, maxEgpPerUsdtValue: 54000, avgEgpPerUsdtValue: 50700, offerCount: 10, priceSumValue: 507000, sumSquaresValue: 25744900000, stdDevEgpPerUsdtValue: 1900, outlierCount: 2 } },
      { egpPerUsdtValue: 52000, currentEgpPerUsdtValue: null, fetchedAt: "2024-01-01T01:00:00.001Z", allEligibleStats: { minEgpPerUsdtValue: 48000, maxEgpPerUsdtValue: 54000, avgEgpPerUsdtValue: 50700, offerCount: 10, priceSumValue: 507000, sumSquaresValue: 25744900000, stdDevEgpPerUsdtValue: 1900, outlierCount: 2 } },
    ]
    const provider: P2pQuoteProvider = { readQuote: async () => quotes[call++]! }
    let nowCalls = 0
    const times = ["2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T01:00:00.001Z", "2024-01-01T01:00:00.001Z", "2024-01-01T01:00:00.001Z"]
    const now = () => times[Math.min(nowCalls++, times.length - 1)]!
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings: makeSettings({}), tracking, now })
    expect((await reader.read())?.egpPerUsdtValue).toBe(49000)
    expect((await reader.read())?.egpPerUsdtValue).toBe(52000)
  })

  it("passes outlierSigma from settings to provider (default 2, stored 3)", async () => {
    const calls: unknown[] = []
    const provider: P2pQuoteProvider = {
      readQuote: async (options) => {
        calls.push(options)
        return { egpPerUsdtValue: 48750, fetchedAt: "2024-01-01T00:00:00.000Z" }
      },
    }
    const settings = makeSettings({ "p2p:outlier_sigma": "3" })
    const now = () => "2024-01-01T00:00:00.000Z"
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    expect(calls).toEqual([{ outlierSigma: 3 }])
  })

  it("changing stored sigma within TTL forces a provider refetch with the new sigma", async () => {
    const store: Record<string, string> = { "p2p:outlier_sigma": "2" }
    const settings = makeSettings(store)
    const calls: unknown[] = []
    // read 1: start, cache stamp, history stamp; read 2 (cache hit would be 1 now): start only
    const nowVals = [
      "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z",
      "2024-01-01T00:00:30.000Z", "2024-01-01T00:00:30.000Z", "2024-01-01T00:00:30.000Z",
    ]
    let i = 0
    const provider: P2pQuoteProvider = {
      readQuote: async (options) => {
        calls.push(options)
        return { egpPerUsdtValue: 48750, fetchedAt: "2024-01-01T00:00:00.000Z" }
      },
    }
    const now = () => nowVals[i++] || nowVals[nowVals.length - 1]
    const { tracking, log: trackingLog } = makeTracking()
    const reader = createP2pRateReader({ provider, settings, tracking, now })
    await reader.read()
    expect(calls).toEqual([{ outlierSigma: 2 }])
    store["p2p:outlier_sigma"] = "3"
    await reader.read()
    expect(calls).toEqual([{ outlierSigma: 2 }, { outlierSigma: 3 }])
  })
})
