import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaOrderRepository } from "./order-repository"
import { order } from "@/ordering"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { player } from "@/ordering"
import { money } from "../../shared/money"

function fakeDb(aggregateResult: { _sum: { coinsCharged: number | null } }) {
  return {
    order: {
      aggregate: vi.fn().mockResolvedValue(aggregateResult),
    },
  } as unknown as PrismaClient
}

describe("createPrismaOrderRepository.sumCoinsChargedSince", () => {
  it("sums coinsCharged for DELIVERED orders created at or after since", async () => {
    const db = {
      order: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { coinsCharged: 420 } }),
      },
    } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const result = await repo.sumCoinsChargedSince("2026-02-01T00:00:00.000Z")
    expect(result).toBe(420)
    expect((db as any).order.aggregate).toHaveBeenCalledWith({
      _sum: { coinsCharged: true },
      where: { status: "DELIVERED", createdAt: { gte: new Date("2026-02-01T00:00:00.000Z") } },
    })
  })

  it("returns 0 when aggregate sum is null (e.g. null coinsCharged contributes 0)", async () => {
    const repo = createPrismaOrderRepository(fakeDb({ _sum: { coinsCharged: null } }))
    await expect(repo.sumCoinsChargedSince("2026-02-01T00:00:00.000Z")).resolves.toBe(0)
  })

  it("returns 0 when aggregate sum is undefined", async () => {
    const repo = createPrismaOrderRepository(
      fakeDb({ _sum: { coinsCharged: undefined as unknown as number | null } })
    )
    await expect(repo.sumCoinsChargedSince("2026-02-01T00:00:00.000Z")).resolves.toBe(0)
  })

  it("throws for negative sum", async () => {
    const repo = createPrismaOrderRepository(fakeDb({ _sum: { coinsCharged: -5 } }))
    await expect(repo.sumCoinsChargedSince("2026-02-01T00:00:00.000Z")).rejects.toBeInstanceOf(RangeError)
  })

  it("throws for malformed sum", async () => {
    const repo = createPrismaOrderRepository(
      fakeDb({ _sum: { coinsCharged: 2.5 as unknown as number } })
    )
    await expect(repo.sumCoinsChargedSince("2026-02-01T00:00:00.000Z")).rejects.toBeInstanceOf(RangeError)
  })

  function fullRow(overrides: Record<string, unknown> = {}) {
    return {
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      priceValue: 12000,
      currency: "USD",
      status: "CREATED",
      source: "STOREFRONT",
      paymentReference: null,
      distributorOrderId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      discountValue: 0,
      costValue: 10000,
      costUsdtValue: null,
      promoCodeId: null,
      playerName: null,
      wacEgpValue: null,
      cogsEgpValue: null,
      tradingMarginValue: null,
      coinsCharged: null,
      coinValue: null,
      coinsConsumed: null,
      refundedAt: null,
      markupPercent: 0,
      client: { id: "c1", account: null as { id: string; username: string } | null },
      product: { id: "p1", distributorId: "d1", name: "86", costValue: 10000, currency: "USD", game: "mlbb" },
      ...overrides,
    }
  }

  it("maps coinValue and costUsdtValue from DB row and preserves null for legacy rows", async () => {
    const findUnique = vi.fn().mockResolvedValue(fullRow({ coinValue: 100, costUsdtValue: BigInt(1367) }))
    const db = { order: { findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const found = await repo.findById("o1")
    expect(found?.coinValue).toBe(1000)
    expect(found?.costUsdtValue).toBe(1367)

    findUnique.mockResolvedValue(fullRow({ coinValue: null, costUsdtValue: null }))
    const legacy = await repo.findById("o1")
    expect(legacy?.coinValue).toBeNull()
    expect(legacy?.costUsdtValue).toBeNull()
  })

  it("exposes clientAccount when the row has client.account", async () => {
    const findUnique = vi.fn().mockResolvedValue(
      fullRow({ client: { id: "c1", account: { id: "acc1", username: "alice", email: "alice@example.com" } } })
    )
    const db = { order: { findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const found = await repo.findById("o1")
    expect(found?.clientAccount).toEqual({ id: "acc1", username: "alice", email: "alice@example.com" })
  })

  it("persists consent fields on save/update and hydrates termsAcceptedAt to ISO string", async () => {
    const create = vi.fn().mockResolvedValue({})
    const update = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(
      fullRow({ termsVersion: "v1", termsAcceptedAt: new Date("2026-01-02T03:04:05.000Z") })
    )
    const db = { order: { create, update, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
      termsVersion: "v1",
      termsAcceptedAt: "2026-01-02T03:04:05.000Z",
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.termsVersion).toBe("v1")
    expect(create.mock.calls[0][0].data.termsAcceptedAt).toEqual(new Date("2026-01-02T03:04:05.000Z"))
    await repo.update(o)
    expect(update.mock.calls[0][0].data.termsVersion).toBe("v1")
    expect(update.mock.calls[0][0].data.termsAcceptedAt).toEqual(new Date("2026-01-02T03:04:05.000Z"))

    const hydrated = await repo.findById("o1")
    expect(hydrated?.termsVersion).toBe("v1")
    expect(hydrated?.termsAcceptedAt).toBe("2026-01-02T03:04:05.000Z")
  })

  it("persists coinValue and costUsdtValue on save and update", async () => {
    const create = vi.fn().mockResolvedValue({})
    const update = vi.fn().mockResolvedValue({})
    const db = { order: { create, update, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      coinValue: 1000,
      costUsdtValue: 1367,
      markupPercent: 0,
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.coinValue).toBe(100)
    expect(create.mock.calls[0][0].data.costUsdtValue).toBe(BigInt(1367))
    await repo.update(o)
    expect(update.mock.calls[0][0].data.coinValue).toBe(100)
    expect(update.mock.calls[0][0].data.costUsdtValue).toBe(BigInt(1367))

    const legacy = order({
      id: "o2",
      token: "tok2",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
    })
    await repo.save(legacy)
    expect(create.mock.calls[1][0].data.coinValue).toBeNull()
    expect(create.mock.calls[1][0].data.costUsdtValue).toBeNull()
  })

  it("round-trips costUsdtValue as BigInt on save/update and number/null on read", async () => {
    const create = vi.fn().mockResolvedValue({})
    const update = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(fullRow({ costUsdtValue: BigInt(1367) }))
    const db = { order: { create, update, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)

    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
      costUsdtValue: 1367,
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.costUsdtValue).toEqual(BigInt(1367))
    await repo.update(o)
    expect(update.mock.calls[0][0].data.costUsdtValue).toEqual(BigInt(1367))

    const oNull = order({
      id: "o2",
      token: "tok2",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
      costUsdtValue: null,
    })
    await repo.save(oNull)
    expect(create.mock.calls[1][0].data.costUsdtValue).toBeNull()
    await repo.update(oNull)
    expect(update.mock.calls[1][0].data.costUsdtValue).toBeNull()

    const found = await repo.findById("o1")
    expect(found?.costUsdtValue).toBe(1367)
    findUnique.mockResolvedValue(fullRow({ costUsdtValue: null }))
    const foundNull = await repo.findById("o1")
    expect(foundNull?.costUsdtValue).toBeNull()
  })
})


describe("createPrismaOrderRepository markupPercent", () => {
  function row(overrides: Record<string, unknown> = {}) {
    return {
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      priceValue: 12000,
      currency: "USD",
      status: "CREATED",
      source: "STOREFRONT",
      paymentReference: null,
      distributorOrderId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      discountValue: 0,
      costValue: 10000,
      costUsdtValue: null,
      promoCodeId: null,
      playerName: null,
      wacEgpValue: null,
      cogsEgpValue: null,
      tradingMarginValue: null,
      coinsCharged: null,
      coinValue: null,
      coinsConsumed: null,
      refundedAt: null,
      markupPercent: 1500,
      client: { id: "c1", account: null as { id: string; username: string; email: string } | null },
      product: { id: "p1", distributorId: "d1", name: "86", costValue: 10000, currency: "USD", game: "mlbb" },
      ...overrides,
    }
  }

  it("maps markupPercent from DB row and preserves null for legacy rows", async () => {
    const findUnique = vi.fn().mockResolvedValue(row({ markupPercent: 1500 }))
    const db = { order: { findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = await repo.findById("o1")
    expect(o?.markupPercent).toBe(1500)

    findUnique.mockResolvedValue(row({ markupPercent: null }))
    const legacy = await repo.findById("o1")
    expect(legacy?.markupPercent).toBeNull()
  })

  it("persists markupPercent on save and update", async () => {
    const create = vi.fn().mockResolvedValue({})
    const update = vi.fn().mockResolvedValue({})
    const db = { order: { create, update, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = (await createPrismaOrderRepository({
      order: { findUnique: vi.fn().mockResolvedValue(row({ markupPercent: 1234 })), aggregate: vi.fn() },
    } as unknown as PrismaClient).findById("o1"))!
    await repo.save(o)
    expect(create.mock.calls[0][0].data.markupPercent).toBe(1234)
    await repo.update(o)
    expect(update.mock.calls[0][0].data.markupPercent).toBe(1234)

    const legacy = (await createPrismaOrderRepository({
      order: { findUnique: vi.fn().mockResolvedValue(row({ markupPercent: null })), aggregate: vi.fn() },
    } as unknown as PrismaClient).findById("o1"))!
    await repo.save(legacy)
    expect(create.mock.calls[1][0].data.markupPercent).toBeNull()
  })

  it("persists consent fields and hydrates termsAcceptedAt to ISO string", async () => {
    const create = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(
      row({ termsVersion: "v1", termsAcceptedAt: new Date("2026-01-02T03:04:05.000Z") })
    )
    const db = { order: { create, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = (await createPrismaOrderRepository({
      order: { findUnique: vi.fn().mockResolvedValue(row({ termsVersion: "v1", termsAcceptedAt: new Date("2026-01-02T03:04:05.000Z") })), aggregate: vi.fn() },
    } as unknown as PrismaClient).findById("o1"))!
    await repo.save(o)
    expect(create.mock.calls[0][0].data.termsVersion).toBe("v1")
    expect(create.mock.calls[0][0].data.termsAcceptedAt).toEqual(new Date("2026-01-02T03:04:05.000Z"))
    const hydrated = await repo.findById("o1")
    expect(hydrated?.termsVersion).toBe("v1")
    expect(hydrated?.termsAcceptedAt).toBe("2026-01-02T03:04:05.000Z")
  })
})

describe("createPrismaOrderRepository.summarizeByClient", () => {
  it("returns counts and coin sums for the client and monthStart", async () => {
    const count = vi.fn().mockResolvedValue(5)
    const aggregate = vi.fn()
      .mockResolvedValueOnce({ _sum: { coinsCharged: 500 } })
      .mockResolvedValueOnce({ _sum: { coinsCharged: 120 } })
    const db = { order: { count, aggregate } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)

    const result = await repo.summarizeByClient("c1", "2026-11-01T00:00:00.000Z")

    expect(result).toEqual({ totalOrders: 5, totalPaidCoins: 500, monthlyPaidCoins: 120 })
    expect(count).toHaveBeenCalledWith({ where: { clientId: "c1" } })
    expect(aggregate).toHaveBeenNthCalledWith(1, {
      _sum: { coinsCharged: true },
      where: { clientId: "c1", status: { in: ["PAID", "FULFILLING", "DELIVERED"] } },
    })
    expect(aggregate).toHaveBeenNthCalledWith(2, {
      _sum: { coinsCharged: true },
      where: {
        clientId: "c1",
        status: { in: ["PAID", "FULFILLING", "DELIVERED"] },
        createdAt: { gte: new Date("2026-11-01T00:00:00.000Z") },
      },
    })
  })
})

describe("createPrismaOrderRepository.listFailedUnrefundedCoinOrders", () => {
  it("queries FAILED unrefunded orders with charged coins ordered oldest first", async () => {
    const dbRow = {
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      priceValue: 12000,
      currency: "USD",
      status: "FAILED",
      paymentReference: null,
      distributorOrderId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      discountValue: 0,
      costValue: 10000,
      costUsdtValue: null,
      promoCodeId: null,
      playerName: null,
      wacEgpValue: null,
      cogsEgpValue: null,
      tradingMarginValue: null,
      coinsCharged: 86,
      coinValue: 1000,
      coinsConsumed: 86,
      refundedAt: null,
      markupPercent: 0,
      client: { id: "c1", account: null },
      product: { id: "p1", distributorId: "d1", name: "86", costValue: 10000, currency: "USD", game: "mlbb" },
    }
    const findMany = vi.fn().mockResolvedValue([dbRow])
    const db = { order: { findMany, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)

    const result = await repo.listFailedUnrefundedCoinOrders(25)

    expect(findMany).toHaveBeenCalledWith({
      where: {
        status: "FAILED",
        refundedAt: null,
        coinsCharged: { not: null, gt: 0 },
      },
      orderBy: { createdAt: "asc" },
      take: 25,
      include: { client: true, product: true },
    })
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe("o1")
    expect(result[0].coinsCharged).toBe(86)
  })
})

describe("createPrismaOrderRepository source", () => {
  function row(overrides: Record<string, unknown> = {}) {
    return {
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      priceValue: 12000,
      currency: "USD",
      status: "CREATED",
      source: "STOREFRONT",
      paymentReference: null,
      distributorOrderId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      discountValue: 0,
      costValue: 10000,
      promoCodeId: null,
      playerName: null,
      wacEgpValue: null,
      cogsEgpValue: null,
      tradingMarginValue: null,
      coinsCharged: null,
      coinValue: null,
      coinsConsumed: null,
      refundedAt: null,
      markupPercent: 0,
      pricingTrace: null,
      guardSurchargeValue: null,
      client: { id: "c1" },
      product: { id: "p1", distributorId: "d1", name: "86", costValue: 10000, currency: "USD", game: "mlbb" },
      ...overrides,
    }
  }

  it("roundtrip: save then findById preserves source MANUAL", async () => {
    const create = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(row({ source: "MANUAL" }))
    const db = { order: { create, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
      source: "MANUAL",
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.source).toBe("MANUAL")
    const found = await repo.findById("o1")
    expect(found?.source).toBe("MANUAL")
  })

  it("default: order created without explicit source persists/reads as STOREFRONT", async () => {
    const create = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(row({ source: "STOREFRONT" }))
    const db = { order: { create, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.source).toBe("STOREFRONT")
    const found = await repo.findById("o1")
    expect(found?.source).toBe("STOREFRONT")
  })

  it("update does not change source", async () => {
    const update = vi.fn().mockResolvedValue({})
    const db = { order: { update, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
      source: "MANUAL",
    })
    await repo.update(o)
    expect(update.mock.calls[0][0].data.source).toBeUndefined()
  })
})

describe("createPrismaOrderRepository pricingTrace and guardSurchargeValue", () => {
  function row(overrides: Record<string, unknown> = {}) {
    return {
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      priceValue: 12000,
      currency: "USD",
      status: "CREATED",
      source: "STOREFRONT",
      paymentReference: null,
      distributorOrderId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      discountValue: 0,
      costValue: 10000,
      promoCodeId: null,
      playerName: null,
      wacEgpValue: null,
      cogsEgpValue: null,
      tradingMarginValue: null,
      coinsCharged: null,
      coinValue: null,
      coinsConsumed: null,
      refundedAt: null,
      markupPercent: 0,
      pricingTrace: null,
      guardSurchargeValue: null,
      client: { id: "c1" },
      product: { id: "p1", distributorId: "d1", name: "86", costValue: 10000, currency: "USD", game: "mlbb" },
      ...overrides,
    }
  }

  it("round-trips an order with a trace and surcharge", async () => {
    const trace = { v: 1, inputs: { costValue: 1 }, steps: [], effectivePercent: 0, finalPriceValue: 1, guardSurchargeValue: 5 }
    const create = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(row({ pricingTrace: trace, guardSurchargeValue: 5 }))
    const db = { order: { create, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
      pricingTrace: trace as any,
      guardSurchargeValue: 50,
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.pricingTrace).toEqual(trace)
    expect(create.mock.calls[0][0].data.guardSurchargeValue).toBe(5)
    const found = await repo.findById("o1")
    expect(found?.pricingTrace).toEqual(trace)
    expect(found?.guardSurchargeValue).toBe(50)
  })

  it("stores and reads back nulls when omitted", async () => {
    const create = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(row({ pricingTrace: null, guardSurchargeValue: null }))
    const db = { order: { create, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.pricingTrace).toBeNull()
    expect(create.mock.calls[0][0].data.guardSurchargeValue).toBeNull()
    const found = await repo.findById("o1")
    expect(found?.pricingTrace).toBeNull()
    expect(found?.guardSurchargeValue).toBeNull()
  })
})

describe("createPrismaOrderRepository sell price snapshot", () => {
  function row(overrides: Record<string, unknown> = {}) {
    return {
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      priceValue: 13000,
      currency: "USD",
      status: "CREATED",
      source: "STOREFRONT",
      paymentReference: null,
      distributorOrderId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      discountValue: 0,
      costValue: 10000,
      promoCodeId: null,
      playerName: null,
      wacEgpValue: null,
      cogsEgpValue: null,
      tradingMarginValue: null,
      coinsCharged: null,
      coinValue: null,
      coinsConsumed: null,
      refundedAt: null,
      markupPercent: 2000,
      pricingTrace: null,
      guardSurchargeValue: null,
      sellPriceLevelKey: "epic",
      reserveShareValue: 100,
      profitShareValue: 200,
      otherValue: 0,
      client: { id: "c1" },
      product: { id: "p1", distributorId: "d1", name: "86", costValue: 10000, currency: "USD", game: "mlbb" },
      ...overrides,
    }
  }

  it("round-trips the sell price snapshot fields", async () => {
    const create = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(row())
    const db = { order: { create, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(130000, "USD"),
      markupPercent: 2000,
      sellPriceLevelKey: "epic",
      reserveShareValue: 1000,
      profitShareValue: 2000,
      otherValue: 0,
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.sellPriceLevelKey).toBe("epic")
    expect(create.mock.calls[0][0].data.reserveShareValue).toBe(100)
    expect(create.mock.calls[0][0].data.profitShareValue).toBe(200)
    expect(create.mock.calls[0][0].data.otherValue).toBe(0)
    const found = await repo.findById("o1")
    expect(found?.sellPriceLevelKey).toBe("epic")
    expect(found?.reserveShareValue).toBe(1000)
    expect(found?.profitShareValue).toBe(2000)
    expect(found?.otherValue).toBe(0)
  })

  it("stores and reads back nulls for legacy rows", async () => {
    const create = vi.fn().mockResolvedValue({})
    const findUnique = vi.fn().mockResolvedValue(row({ sellPriceLevelKey: null, reserveShareValue: null, profitShareValue: null, otherValue: null }))
    const db = { order: { create, findUnique, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(130000, "USD"),
      markupPercent: 2000,
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.sellPriceLevelKey).toBeNull()
    expect(create.mock.calls[0][0].data.reserveShareValue).toBeNull()
    expect(create.mock.calls[0][0].data.profitShareValue).toBeNull()
    expect(create.mock.calls[0][0].data.otherValue).toBeNull()
    const found = await repo.findById("o1")
    expect(found?.sellPriceLevelKey).toBeNull()
    expect(found?.reserveShareValue).toBeNull()
    expect(found?.profitShareValue).toBeNull()
    expect(found?.otherValue).toBeNull()
  })
})

describe("createPrismaOrderRepository expectedStatus", () => {
  function makeOrder() {
    return order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(100000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(120000, "USD"),
      markupPercent: 0,
    })
  }

  it("update with matching expectedStatus succeeds", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 })
    const db = { order: { updateMany, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = makeOrder()
    await repo.update(o, "CREATED")
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "o1", status: "CREATED" },
      data: expect.objectContaining({ status: "CREATED", priceValue: 12000, currency: "USD" }),
    })
  })

  it("update with mismatched expectedStatus throws StaleOrder and does not overwrite", async () => {
    const { StaleOrder } = await import("@/ordering")
    const updateMany = vi.fn().mockResolvedValue({ count: 0 })
    const db = { order: { updateMany, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = makeOrder()
    await expect(repo.update(o, "PAID")).rejects.toBeInstanceOf(StaleOrder)
    expect(updateMany).toHaveBeenCalledTimes(1)
  })

  it("update without expectedStatus still succeeds (regression)", async () => {
    const update = vi.fn().mockResolvedValue({})
    const db = { order: { update, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = makeOrder()
    await repo.update(o)
    expect(update).toHaveBeenCalledWith({
      where: { id: "o1" },
      data: expect.objectContaining({ status: "CREATED" }),
    })
  })
})


describe("createPrismaOrderRepository.search source filter", () => {
  it("includes source in where only when provided", async () => {
    const findMany = vi.fn().mockResolvedValue([])
    const count = vi.fn().mockResolvedValue(0)
    const db = { order: { findMany, count, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)

    await repo.search({ status: null, source: "MANUAL", from: null, to: null, q: null, skip: 0, take: 50 })
    expect(findMany.mock.calls[0][0].where).toMatchObject({ source: "MANUAL" })
    expect(count.mock.calls[0][0].where).toMatchObject({ source: "MANUAL" })

    await repo.search({ status: null, from: null, to: null, q: null, skip: 0, take: 50 })
    expect(findMany.mock.calls[1][0].where.source).toBeUndefined()
    expect(count.mock.calls[1][0].where.source).toBeUndefined()
  })
})

describe("createPrismaOrderRepository.findByCheckoutId", () => {
  function row(overrides: Record<string, unknown> = {}) {
    return {
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      priceValue: 12000,
      currency: "USD",
      status: "AWAITING_PAYMENT",
      source: "STOREFRONT",
      paymentReference: null,
      distributorOrderId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      discountValue: 0,
      costValue: 10000,
      costUsdtValue: null,
      promoCodeId: null,
      playerName: null,
      wacEgpValue: null,
      cogsEgpValue: null,
      tradingMarginValue: null,
      coinsCharged: null,
      coinValue: null,
      coinsConsumed: null,
      refundedAt: null,
      markupPercent: 0,
      pricingTrace: null,
      guardSurchargeValue: null,
      sellPriceLevelKey: null,
      reserveShareValue: null,
      profitShareValue: null,
      reserveOverflowValue: null,
      otherValue: null,
      checkoutId: "chk-1",
      client: { id: "c1", account: null as { id: string; username: string; email: string } | null },
      product: { id: "p1", distributorId: "d1", name: "86", costValue: 10000, currency: "USD", game: "mlbb" },
      ...overrides,
    }
  }

  it("queries orders by checkout id and returns only that checkout's orders", async () => {
    const findMany = vi.fn().mockResolvedValue([
      row({ id: "o1", checkoutId: "chk-1" }),
      row({
        id: "o2",
        checkoutId: "chk-1",
        product: { id: "p2", distributorId: "d2", name: "172", costValue: 20000, currency: "USD", game: "mlbb" },
      }),
    ])
    const db = { order: { findMany, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)

    const result = await repo.findByCheckoutId!("chk-1")

    expect(findMany).toHaveBeenCalledWith({
      where: { checkoutId: "chk-1" },
      orderBy: { createdAt: "asc" },
      include: { client: true, product: true },
    })
    expect(result.map((order) => order.id)).toEqual(["o1", "o2"])
    expect(result.map((order) => order.product.name)).toEqual(["86", "172"])
    expect(result.every((order) => order.checkoutId === "chk-1")).toBe(true)
  })
})

describe("createPrismaOrderRepository.summarizeByProduct", () => {
  it("returns lifetime and thisMonth aggregates with DELIVERED filter, profit COALESCE fallback, and month boundary", async () => {
    const queryRawUnsafe = vi.fn().mockResolvedValue([
      {
        lifetimeOrders: 7,
        lifetimeCogsValue: 300,
        lifetimeProfitValue: 120,
        lifetimeCogsEgpValue: 5000,
        lifetimeProfitEgpValue: 2000,
        monthOrders: 2,
        monthCogsValue: 80,
        monthProfitValue: 30,
        monthCogsEgpValue: 1000,
        monthProfitEgpValue: 400,
      },
    ])
    const db = { order: { aggregate: vi.fn() }, $queryRawUnsafe: queryRawUnsafe } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)

    const result = await repo.summarizeByProduct("p1", "2026-11-01T00:00:00.000Z")

    expect(result).toEqual({
      lifetime: { orders: 7, cogsValue: 3000, profitValue: 1200, cogsEgpValue: 5000, profitEgpValue: 2000 },
      thisMonth: { orders: 2, cogsValue: 800, profitValue: 300, cogsEgpValue: 1000, profitEgpValue: 400 },
    })

    expect(queryRawUnsafe).toHaveBeenCalledTimes(1)
    const [sql, m1, m2, m3, m4, m5, productId] = queryRawUnsafe.mock.calls[0]
    expect(sql).toContain("FROM `Order`")
    expect(sql).toContain("WHERE productId = ? AND status = 'DELIVERED'")
    expect(sql).toContain("COALESCE(SUM(COALESCE(costValue, 0)), 0) AS lifetimeCogsValue")
    expect(sql).toContain("COALESCE(SUM(COALESCE(profitShareValue, tradingMarginValue, 0)), 0) AS lifetimeProfitValue")
    expect(sql).toContain("CASE WHEN createdAt >= ? THEN 1 ELSE 0 END")
    expect(sql).toContain("CASE WHEN createdAt >= ? THEN COALESCE(costValue, 0) ELSE 0 END")
    expect(sql).toContain("CASE WHEN createdAt >= ? THEN COALESCE(profitShareValue, tradingMarginValue, 0) ELSE 0 END")
    expect(m1).toEqual(new Date("2026-11-01T00:00:00.000Z"))
    expect(m2).toEqual(new Date("2026-11-01T00:00:00.000Z"))
    expect(m3).toEqual(new Date("2026-11-01T00:00:00.000Z"))
    expect(m4).toEqual(new Date("2026-11-01T00:00:00.000Z"))
    expect(m5).toEqual(new Date("2026-11-01T00:00:00.000Z"))
    expect(sql).toContain("AS lifetimeCogsEgpValue")
    expect(sql).toContain("AS monthProfitEgpValue")
    expect(productId).toBe("p1")
  })

  it("stores a supplied checkoutId on save", async () => {
    const create = vi.fn().mockResolvedValue({})
    const db = { order: { create, aggregate: vi.fn() } } as unknown as PrismaClient
    const repo = createPrismaOrderRepository(db)
    const o = order({
      id: "o1",
      token: "tok1",
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "USD"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(12000, "USD"),
      markupPercent: 0,
      checkoutId: "chk-1",
    })
    await repo.save(o)
    expect(create.mock.calls[0][0].data.checkoutId).toBe("chk-1")
  })
})
