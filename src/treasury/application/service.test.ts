import { describe, expect, it, vi } from "vitest"
import fc from "fast-check"
import { createTreasuryService } from "./service"
import { FundingRepository } from "../ports/funding-repository"
import { ConsumptionRepository } from "../ports/consumption-repository"
import { Funding } from "../domain/funding"
import { TreasuryConsumption } from "../domain/consumption"

function createFundingRepo(): FundingRepository {
  const items: Funding[] = []
  return {
    append: async (lot: Funding) => {
      items.push(lot)
    },
    totals: async () => ({
      usdtValue: items.reduce((sum, f) => sum + f.usdtValue, 0),
      basisEgpValue: items.reduce((sum, f) => sum + f.egpPaidValue, 0),
    }),
    listRecent: async (limit: number) => {
      const copy = items.slice()
      copy.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
      return copy.slice(0, limit)
    },
    findById: async (id: string) => items.find((f) => f.id === id) ?? null,
    remove: async (id: string) => {
      const index = items.findIndex((f) => f.id === id)
      if (index === -1) return false
      items.splice(index, 1)
      return true
    },
  }
}

function createConsumptionRepo(): ConsumptionRepository & { setSumUsdtSince(v: number): void } {
  const items: TreasuryConsumption[] = []
  let sumUsdtSinceValue = 0
  return {
    append: async (consumption: TreasuryConsumption) => {
      items.push(consumption)
    },
    findByOrder: async (orderId: string) => {
      return items.find((c) => c.orderId === orderId) ?? null
    },
    totals: async () => ({
      usdtValue: items.reduce((sum, c) => sum + c.usdtValue, 0),
      basisEgpValue: items.reduce((sum, c) => sum + c.basisEgpValue, 0),
    }),
    sumUsdtSince: async () => sumUsdtSinceValue,
    listRecent: async (limit: number) => {
      const copy = items.slice()
      copy.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
      return copy.slice(0, limit)
    },
    setSumUsdtSince: (v: number) => {
      sumUsdtSinceValue = v
    },
  }
}

describe("treasury service", () => {
  it("empty snapshot (0/0/0)", async () => {
    const service = createTreasuryService({
      fundings: createFundingRepo(),
      consumptions: createConsumptionRepo(),
      newId: () => "id",
      now: () => "2026-01-01T00:00:00Z",
    })
    const snap = await service.snapshot()
    expect(snap).toEqual({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 })
  })

  it("record a funding then snapshot WAC", async () => {
    let id = 0
    const service = createTreasuryService({
      fundings: createFundingRepo(),
      consumptions: createConsumptionRepo(),
      newId: () => `f-${++id}`,
      now: () => "2026-01-01T00:00:00Z",
    })
    await service.recordFunding({
      egpPaidValue: 10000,
      usdtValue: 1000,
    })
    const snap = await service.snapshot()
    expect(snap.usdtValue).toBe(1000)
    expect(snap.basisEgpValue).toBe(10000)
    expect(snap.wacEgpValue).toBe(10000) // 10000*1000/1000 = 10000
  })

  it("two fundings blend the WAC (the spec example)", async () => {
    let id = 0
    const service = createTreasuryService({
      fundings: createFundingRepo(),
      consumptions: createConsumptionRepo(),
      newId: () => `f-${++id}`,
      now: () => "2026-01-01T00:00:00Z",
    })
    await service.recordFunding({
      egpPaidValue: 2500, // 50 USDT for 2500 EGP
      usdtValue: 500,
    })
    await service.recordFunding({
      egpPaidValue: 3000, // 50 USDT for 3000 EGP
      usdtValue: 500,
    })
    const snap = await service.snapshot()
    expect(snap.usdtValue).toBe(1000)
    expect(snap.basisEgpValue).toBe(5500)
    // wac = round(5500*100/100)=5500
    expect(snap.wacEgpValue).toBe(5500)
  })

  it("consumeForOrder writes one consumption and is idempotent on a second call", async () => {
    let id = 0
    const fundings = createFundingRepo()
    const consumptions = createConsumptionRepo()
    const service = createTreasuryService({
      fundings,
      consumptions,
      newId: () => `id-${++id}`,
      now: () => "2026-01-01T00:00:00Z",
    })
    await service.recordFunding({
      egpPaidValue: 5000,
      usdtValue: 1000,
    })
    const first = await service.consumeForOrder({
      orderId: "o1",
      costUsdtValue: 100,
    })
    expect(first.orderId).toBe("o1")
    const second = await service.consumeForOrder({
      orderId: "o1",
      costUsdtValue: 100,
    })
    expect(second).toBe(first) // same object
    expect(await consumptions.totals()).toEqual({ usdtValue: 100, basisEgpValue: 500 })
  })

  it("consumeForOrder throws when the cost exceeds the treasury", async () => {
    let id = 0
    const service = createTreasuryService({
      fundings: createFundingRepo(),
      consumptions: createConsumptionRepo(),
      newId: () => `id-${++id}`,
      now: () => "2026-01-01T00:00:00Z",
    })
    await service.recordFunding({
      egpPaidValue: 100,
      usdtValue: 100,
    })
    await expect(
      service.consumeForOrder({
        orderId: "o1",
        costUsdtValue: 110,
      })
    ).rejects.toThrow(RangeError)
  })

  it("consumeForOrder keeps WAC funding-derived and debits pro-rata", async () => {
    const service = createTreasuryService({
      fundings: createFundingRepo(),
      consumptions: createConsumptionRepo(),
      newId: (() => { let n = 0; return () => `c-${++n}` })(),
      now: () => "2026-01-01T00:00:00Z",
    })
    await service.recordFunding({ egpPaidValue: 294976, usdtValue: 54310 })
    expect((await service.snapshot()).wacEgpValue).toBe(5431)

    const expectedBasis = [93365, 93365, 93474]
    const costs = [17190, 17190, 17210]
    for (let i = 0; i < costs.length; i += 1) {
      const c = await service.consumeForOrder({
        orderId: `o-${i}`,
        costUsdtValue: costs[i]!,
      })
      expect(c.basisEgpValue).toBe(expectedBasis[i])
      expect(c.wacEgpValue).toBe(5431)
      expect((await service.snapshot()).wacEgpValue).toBe(5431)
    }

    const last = await service.consumeForOrder({
      orderId: "o-last",
      costUsdtValue: 2720,
    })
    expect(last.basisEgpValue).toBe(14773)
    expect(await service.snapshot()).toEqual({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 })
  })

  it("WAC changes only when funding changes, never when an order consumes", async () => {
    const service = createTreasuryService({
      fundings: createFundingRepo(),
      consumptions: createConsumptionRepo(),
      newId: (() => { let n = 0; return () => `s-${++n}` })(),
      now: () => "2026-01-01T00:00:00Z",
    })
    await service.recordFunding({ egpPaidValue: 5000, usdtValue: 1000 })
    expect((await service.snapshot()).wacEgpValue).toBe(5000)

    await service.consumeForOrder({ orderId: "o1", costUsdtValue: 300 })
    expect((await service.snapshot()).wacEgpValue).toBe(5000)
    expect((await service.snapshot()).basisEgpValue).toBe(3500)

    await service.recordFunding({ egpPaidValue: 6000, usdtValue: 1000 })
    expect((await service.snapshot()).wacEgpValue).toBe(5500)

    await service.consumeForOrder({ orderId: "o2", costUsdtValue: 500 })
    expect((await service.snapshot()).wacEgpValue).toBe(5500)
    expect((await service.snapshot()).basisEgpValue).toBe(6600)
  })

  it("WAC is invariant under any consumption sequence (property)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100_000 }),
        fc.integer({ min: 1, max: 1_000_000_000 }),
        fc.array(fc.integer({ min: 1, max: 10_000 }), { minLength: 1, maxLength: 8 }),
        async (fundingUsdt, fundingBasis, costs) => {
          let n = 0
          const service = createTreasuryService({
            fundings: createFundingRepo(),
            consumptions: createConsumptionRepo(),
                  newId: () => `p-${++n}`,
            now: () => "2026-01-01T00:00:00Z",
          })
          const fundingUsdtValue = fundingUsdt * 10
          await service.recordFunding({ egpPaidValue: fundingBasis, usdtValue: fundingUsdtValue })
          const initial = (await service.snapshot()).wacEgpValue
          let spent = 0
          for (const cost of costs) {
            if (spent + cost > fundingUsdtValue) break
            await service.consumeForOrder({ orderId: `o-${spent}-${cost}`, costUsdtValue: cost })
            spent += cost
            const snap = await service.snapshot()
            if (snap.usdtValue > 0) {
              expect(snap.wacEgpValue).toBe(initial)
            } else {
              expect(snap.wacEgpValue).toBe(0)
            }
          }
        },
      ),
      { numRuns: 50 },
    )
  })

  it("recordFunding requires positive egpPaidValue and usdtValue", async () => {
    let id = 0
    const service = createTreasuryService({
      fundings: createFundingRepo(),
      consumptions: createConsumptionRepo(),
      newId: () => `f-${++id}`,
      now: () => "2026-01-01T00:00:00Z",
    })
    await expect(
      service.recordFunding({
        egpPaidValue: 0,
        usdtValue: 1000,
      })
    ).rejects.toThrow(RangeError)
    await expect(
      service.recordFunding({
        egpPaidValue: 100,
        usdtValue: 0,
      })
    ).rejects.toThrow(RangeError)
    const ok = await service.recordFunding({
      egpPaidValue: 105,
      usdtValue: 100,
    })
    expect(ok.egpPaidValue).toBe(105)
  })
})

  it("runs consumeForOrder inside the injected transaction using the tx repos", async () => {
    let id = 0
    const fundings = createFundingRepo()
    const consumptions = createConsumptionRepo()
    fundings.append({
      id: "f-seed",
      egpPaidValue: 10000,
      usdtValue: 1000,
      createdAt: "2026-01-01T00:00:00Z",
    } as any)
    const runInTransaction = vi.fn(async (fn) => fn({ fundings, consumptions }))
    const service = createTreasuryService({
      fundings,
      consumptions,
      newId: () => `id-${++id}`,
      now: () => "2026-01-01T00:00:00Z",
      runInTransaction,
    })
    const consumption = await service.consumeForOrder({ orderId: "o-tx", costUsdtValue: 100 })
    expect(runInTransaction).toHaveBeenCalledOnce()
    expect(consumption.orderId).toBe("o-tx")
    expect(await consumptions.findByOrder("o-tx")).toEqual(consumption)
  })
