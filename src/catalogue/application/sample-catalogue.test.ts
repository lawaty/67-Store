import { describe, expect, it, vi } from "vitest"
import { money } from "@/shared/money"
import { product } from "@/catalogue/domain/product"
import type { TrackingSeriesRecord, TrackingWindowRecord } from "@/tracking"
import {
  PRODUCT_COST_SERIES_KEY,
  createCatalogueSample,
} from "./sample-catalogue"

function createDeps(overrides?: {
  enabled?: boolean
  series?: TrackingSeriesRecord | null
  fetchCatalogue?: (game: string) => Promise<readonly ReturnType<typeof product>[]>
  now?: () => Date
}) {
  const tracking = {
    getSeries: vi.fn(async (_key: string): Promise<TrackingSeriesRecord | null> =>
      overrides && "series" in overrides
        ? (overrides.series ?? null)
        : {
            key: PRODUCT_COST_SERIES_KEY,
            kind: "product",
            windowSeconds: 21600,
            retentionSeconds: 7776000,
            enabled: overrides?.enabled ?? true,
          },
    ),
    recordSample: vi.fn(async (_input: unknown): Promise<TrackingWindowRecord> => ({
      seriesKey: PRODUCT_COST_SERIES_KEY,
      subjectKey: "",
      windowStart: new Date("2026-01-01T00:00:00.000Z"),
      windowSeconds: 21600,
      minValue: 0,
      maxValue: 0,
      avgValue: 0,
      currentValue: 0,
      sampleCount: 1,
      sampleWeight: 1,
      metadata: null,
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    })),
  }
  const fetchCatalogue = vi.fn(
    overrides?.fetchCatalogue ?? (async (_game: string) => [] as readonly ReturnType<typeof product>[]),
  )
  const now = vi.fn(overrides?.now ?? (() => new Date("2026-01-01T00:00:00.000Z")))
  const sample = createCatalogueSample({ fetchCatalogue, tracking, now })
  return { sample, fetchCatalogue, tracking, now }
}

describe("createCatalogueSample", () => {
  it("records one sample per product with correct series key, subject key and value", async () => {
    const p1 = product({
      id: "mlbb:1",
      distributorId: "1",
      name: "A",
      cost: money(73, "USD"),
      game: "mlbb",
      costValue: 730,
    })
    const p2 = product({
      id: "mlbb:2",
      distributorId: "2",
      name: "B",
      cost: money(146, "USD"),
      game: "mlbb",
    })
    const at = new Date("2026-02-03T04:05:06.000Z")
    const { sample, tracking, fetchCatalogue } = createDeps({
      fetchCatalogue: async () => [p1, p2],
      now: () => at,
    })

    const result = await sample(["mlbb"])

    expect(result).toEqual([{ game: "mlbb", sampled: 2, skipped: false }])
    expect(fetchCatalogue).toHaveBeenCalledWith("mlbb")
    expect(tracking.recordSample).toHaveBeenCalledTimes(2)
    expect(tracking.recordSample).toHaveBeenNthCalledWith(1, {
      seriesKey: PRODUCT_COST_SERIES_KEY,
      subjectKey: "mlbb:1",
      at,
      value: 730,
    })
    expect(tracking.recordSample).toHaveBeenNthCalledWith(2, {
      seriesKey: PRODUCT_COST_SERIES_KEY,
      subjectKey: "mlbb:2",
      at,
      value: 1460,
    })
  })

  it("iterates multiple games in order", async () => {
    const pa = product({ id: "a:1", distributorId: "1", name: "A", cost: money(10, "USD"), game: "a", costValue: 100 })
    const pb = product({ id: "b:1", distributorId: "2", name: "B", cost: money(20, "USD"), game: "b", costValue: 200 })
    const calls: string[] = []
    const { sample } = createDeps({
      fetchCatalogue: async (game) => {
        calls.push(game)
        return game === "a" ? [pa] : [pb]
      },
    })

    const result = await sample(["a", "b"])

    expect(calls).toEqual(["a", "b"])
    expect(result).toEqual([
      { game: "a", sampled: 1, skipped: false },
      { game: "b", sampled: 1, skipped: false },
    ])
  })

  it("skips an empty catalogue and records nothing", async () => {
    const { sample, tracking } = createDeps({ fetchCatalogue: async () => [] })

    const result = await sample(["mlbb"])

    expect(result).toEqual([{ game: "mlbb", sampled: 0, skipped: true }])
    expect(tracking.recordSample).not.toHaveBeenCalled()
  })

  it("continues to later games after an empty catalogue", async () => {
    const p = product({ id: "ff:1", distributorId: "1", name: "F", cost: money(10, "USD"), game: "ff", costValue: 100 })
    const { sample } = createDeps({
      fetchCatalogue: async (game) => (game === "mlbb" ? [] : [p]),
    })

    const result = await sample(["mlbb", "ff"])

    expect(result).toEqual([
      { game: "mlbb", sampled: 0, skipped: true },
      { game: "ff", sampled: 1, skipped: false },
    ])
  })

  it("skips disabled series without fetching and records nothing", async () => {
    const { sample, fetchCatalogue, tracking } = createDeps({ enabled: false })

    const result = await sample(["mlbb", "ff"])

    expect(result).toEqual([
      { game: "mlbb", sampled: 0, skipped: true },
      { game: "ff", sampled: 0, skipped: true },
    ])
    expect(fetchCatalogue).not.toHaveBeenCalled()
    expect(tracking.recordSample).not.toHaveBeenCalled()
  })

  it("propagates fetch failure and records nothing for that game", async () => {
    const err = new Error("boom")
    const { sample, tracking } = createDeps({
      fetchCatalogue: async () => {
        throw err
      },
    })

    await expect(sample(["mlbb"])).rejects.toBe(err)
    expect(tracking.recordSample).not.toHaveBeenCalled()
  })

  it("throws when series config is missing", async () => {
    const { sample } = createDeps({ series: null })
    await expect(sample(["mlbb"])).rejects.toThrow("Unknown tracking series: product-cost")
  })
})
