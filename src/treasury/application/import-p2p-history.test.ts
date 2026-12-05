import { describe, expect, it } from "vitest"
import { createP2pHistoryImport } from "./import-p2p-history"
import type { P2pHistoryPoint } from "./p2p-rate-settings"

describe("createP2pHistoryImport", () => {
  it("range point imports min/max/avg/current/weight/metadata", async () => {
    const calls: any[] = []
    const tracking = {
      recordSample: async (input: any) => {
        calls.push(input)
        return {} as any
      },
    }
    const points: P2pHistoryPoint[] = [
      {
        day: "2024-01-01",
        hour: "2024-01-01T12:00:00.000Z",
        egpPerUsdtValue: 50000,
        minEgpPerUsdtValue: 49000,
        avgEgpPerUsdtValue: 50000,
        maxEgpPerUsdtValue: 51000,
        offerCount: 5,
        stdDevEgpPerUsdtValue: 100,
        outlierCount: 1,
        priceSumValue: 250000,
      },
    ]
    const importer = createP2pHistoryImport({ points, tracking })
    const result = await importer()
    expect(result).toEqual({ imported: 1, skipped: 0 })
    expect(calls).toHaveLength(1)
    expect(calls[0].seriesKey).toBe("p2p:usdt")
    expect(calls[0].value).toBe(50000)
    expect(calls[0].minValue).toBe(49000)
    expect(calls[0].maxValue).toBe(51000)
    expect(calls[0].avgValue).toBe(50000)
    expect(calls[0].weight).toBe(5)
    expect(calls[0].at).toBeInstanceOf(Date)
    expect(calls[0].metadata).toEqual({
      offerCount: 5,
      stdDevEgpPerUsdtValue: 100,
      outlierCount: 1,
      priceSumValue: 250000,
    })
  })

  it("legacy value points import as milli (×10)", async () => {
    const calls: any[] = []
    const tracking = {
      recordSample: async (input: any) => {
        calls.push(input)
        return {} as any
      },
    }
    const points: P2pHistoryPoint[] = [
      {
        day: "2024-01-01",
        hour: "2024-01-01T12:00:00.000Z",
        egpPerUsdtValue: 5000,
        minEgpPerUsdtValue: 4900,
        avgEgpPerUsdtValue: 5000,
        maxEgpPerUsdtValue: 5100,
        offerCount: 5,
        stdDevEgpPerUsdtValue: 10,
        outlierCount: 1,
        priceSumValue: 25000,
      },
    ]
    const importer = createP2pHistoryImport({ points, tracking })
    const result = await importer()
    expect(result).toEqual({ imported: 1, skipped: 0 })
    expect(calls[0].value).toBe(50000)
    expect(calls[0].minValue).toBe(49000)
    expect(calls[0].maxValue).toBe(51000)
    expect(calls[0].avgValue).toBe(50000)
    expect(calls[0].metadata).toEqual({
      offerCount: 5,
      stdDevEgpPerUsdtValue: 100,
      outlierCount: 1,
      priceSumValue: 250000,
    })
  })

  it("bare/single point imports a single value", async () => {
    const calls: any[] = []
    const tracking = {
      recordSample: async (input: any) => {
        calls.push(input)
        return {} as any
      },
    }
    const points: P2pHistoryPoint[] = [
      {
        day: "2024-01-02",
        egpPerUsdtValue: 48000,
      },
    ]
    const importer = createP2pHistoryImport({ points, tracking })
    const result = await importer()
    expect(result).toEqual({ imported: 1, skipped: 0 })
    expect(calls[0].seriesKey).toBe("p2p:usdt")
    expect(calls[0].value).toBe(48000)
    expect(calls[0].weight).toBe(1)
    expect(calls[0].minValue).toBeUndefined()
    expect(calls[0].maxValue).toBeUndefined()
    expect(calls[0].avgValue).toBeUndefined()
    expect(calls[0].at.toISOString()).toBe("2024-01-02T23:59:59.999Z")
  })

  it("invalid date is skipped", async () => {
    const calls: any[] = []
    const tracking = {
      recordSample: async (input: any) => {
        calls.push(input)
        return {} as any
      },
    }
    const points = [
      {
        day: "not-a-date",
        egpPerUsdtValue: 50000,
      },
    ] as unknown as P2pHistoryPoint[]
    const importer = createP2pHistoryImport({ points, tracking })
    const result = await importer()
    expect(result).toEqual({ imported: 0, skipped: 1 })
    expect(calls).toHaveLength(0)
  })

  it("counts are correct", async () => {
    const calls: any[] = []
    const tracking = {
      recordSample: async (input: any) => {
        if (input.value === 99990) throw new Error("fail")
        calls.push(input)
        return {} as any
      },
    }
    const points: P2pHistoryPoint[] = [
      { day: "2024-01-03", egpPerUsdtValue: 50000 },
      { day: "2024-01-04", egpPerUsdtValue: 99990 },
      { day: "bad", egpPerUsdtValue: 50000 },
    ]
    const importer = createP2pHistoryImport({ points, tracking })
    const result = await importer()
    expect(result.imported).toBe(1)
    expect(result.skipped).toBe(2)
  })

  it("empty input returns zero counts", async () => {
    const calls: any[] = []
    const tracking = {
      recordSample: async (input: any) => {
        calls.push(input)
        return {} as any
      },
    }
    const importer = createP2pHistoryImport({ points: [], tracking })
    const result = await importer()
    expect(result).toEqual({ imported: 0, skipped: 0 })
    expect(calls).toHaveLength(0)
  })
})
