import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaCheckoutRepository } from "./checkout-repository"
import type { Checkout } from "@/checkout/domain/checkout"

type Tx = {
  checkout: {
    upsert: ReturnType<typeof vi.fn>
  }
  order: {
    findMany: ReturnType<typeof vi.fn>
    updateMany: ReturnType<typeof vi.fn>
  }
}

function makeTx(overrides: Partial<Tx> = {}): Tx {
  return {
    checkout: {
      upsert: vi.fn(),
      ...overrides.checkout,
    },
    order: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
      ...overrides.order,
    },
  }
}

function makeDb(tx?: Tx): PrismaClient {
  const transactionTx = tx ?? makeTx()
  return {
    checkout: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(async (fn: (t: Tx) => Promise<unknown>) => fn(transactionTx)),
  } as unknown as PrismaClient
}

function makeCheckout(overrides: Partial<Checkout> = {}): Checkout {
  return Object.freeze({
    id: "chk_1",
    token: "tok_1",
    clientId: "client_1",
    game: "mlbb",
    currency: "USD",
    totalValue: 1500,
    status: "AWAITING_PAYMENT",
    expiresAt: new Date("2026-01-01T00:15:00.000Z"),
    termsVersion: "2026-01",
    termsAcceptedAt: new Date("2025-12-31T23:59:59.000Z"),
    orderIds: Object.freeze(["ord_1", "ord_2"]),
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  })
}

function makeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "chk_1",
    token: "tok_1",
    clientId: "client_1",
    game: "mlbb",
    currency: "USD",
    totalValue: 1500,
    status: "AWAITING_PAYMENT",
    expiresAt: new Date("2026-01-01T00:15:00.000Z"),
    termsVersion: "2026-01",
    termsAcceptedAt: new Date("2025-12-31T23:59:59.000Z"),
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    orders: [
      { id: "ord_1", createdAt: new Date("2026-01-01T00:00:01.000Z") },
      { id: "ord_2", createdAt: new Date("2026-01-01T00:00:02.000Z") },
    ],
    ...overrides,
  }
}

describe("createPrismaCheckoutRepository", () => {
  it("save creates a checkout and links its orders; findById/findByToken return the aggregate with the same orderIds", async () => {
    const tx = makeTx()
    tx.order.findMany.mockResolvedValue([
      { id: "ord_1", clientId: "client_1", checkoutId: null },
      { id: "ord_2", clientId: "client_1", checkoutId: null },
    ])
    tx.checkout.upsert.mockResolvedValue({})
    tx.order.updateMany.mockResolvedValue({ count: 2 })
    const db = makeDb(tx)
    const repo = createPrismaCheckoutRepository(db)
    const checkout = makeCheckout()

    await repo.save(checkout)

    expect(db.$transaction).toHaveBeenCalledTimes(1)
    expect(tx.order.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["ord_1", "ord_2"] } },
      select: { id: true, clientId: true, checkoutId: true },
    })
    expect(tx.checkout.upsert).toHaveBeenCalledWith({
      where: { id: "chk_1" },
      create: {
        id: "chk_1",
        token: "tok_1",
        clientId: "client_1",
        game: "mlbb",
        currency: "USD",
        totalValue: 1500,
        status: "AWAITING_PAYMENT",
        expiresAt: new Date("2026-01-01T00:15:00.000Z"),
        termsVersion: "2026-01",
        termsAcceptedAt: new Date("2025-12-31T23:59:59.000Z"),
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      update: {
        token: "tok_1",
        clientId: "client_1",
        game: "mlbb",
        currency: "USD",
        totalValue: 1500,
        status: "AWAITING_PAYMENT",
        expiresAt: new Date("2026-01-01T00:15:00.000Z"),
        termsVersion: "2026-01",
        termsAcceptedAt: new Date("2025-12-31T23:59:59.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    })
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["ord_1", "ord_2"] }, checkoutId: null },
      data: { checkoutId: "chk_1" },
    })

    ;(db.checkout.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(makeRow())
    await expect(repo.findById("chk_1")).resolves.toEqual(checkout)
    expect(db.checkout.findUnique).toHaveBeenCalledWith({
      where: { id: "chk_1" },
      include: { orders: { select: { id: true, createdAt: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
    })

    ;(db.checkout.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(makeRow())
    await expect(repo.findByToken("tok_1")).resolves.toEqual(checkout)
    expect(db.checkout.findUnique).toHaveBeenLastCalledWith({
      where: { token: "tok_1" },
      include: { orders: { select: { id: true, createdAt: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
    })
  })

  it("save updates status/total/updatedAt without changing createdAt", async () => {
    const tx = makeTx()
    tx.order.findMany.mockResolvedValue([{ id: "ord_1", clientId: "client_1", checkoutId: "chk_1" }])
    tx.checkout.upsert.mockResolvedValue({})
    tx.order.updateMany.mockResolvedValue({ count: 0 })
    const db = makeDb(tx)
    const repo = createPrismaCheckoutRepository(db)

    await repo.save(
      makeCheckout({
        orderIds: Object.freeze(["ord_1"]),
        status: "PAID",
        totalValue: 2000,
        updatedAt: new Date("2026-01-01T00:10:00.000Z"),
      }),
    )

    expect(tx.checkout.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({
          status: "PAID",
          totalValue: 2000,
          updatedAt: new Date("2026-01-01T00:10:00.000Z"),
        }),
      }),
    )
    const update = tx.checkout.upsert.mock.calls[0]?.[0]?.update as Record<string, unknown>
    expect(update).not.toHaveProperty("createdAt")
  })

  it("save rejects a missing order id and makes no partial write", async () => {
    const tx = makeTx()
    tx.order.findMany.mockResolvedValue([{ id: "ord_1", clientId: "client_1", checkoutId: null }])
    const db = makeDb(tx)
    const repo = createPrismaCheckoutRepository(db)

    await expect(repo.save(makeCheckout())).rejects.toThrow(/missing order/i)
    expect(tx.checkout.upsert).not.toHaveBeenCalled()
    expect(tx.order.updateMany).not.toHaveBeenCalled()
  })

  it("save rejects an order belonging to another client and makes no partial write", async () => {
    const tx = makeTx()
    tx.order.findMany.mockResolvedValue([
      { id: "ord_1", clientId: "client_1", checkoutId: null },
      { id: "ord_2", clientId: "client_other", checkoutId: null },
    ])
    const db = makeDb(tx)
    const repo = createPrismaCheckoutRepository(db)

    await expect(repo.save(makeCheckout())).rejects.toThrow(/different client/i)
    expect(tx.checkout.upsert).not.toHaveBeenCalled()
    expect(tx.order.updateMany).not.toHaveBeenCalled()
  })

  it("save rejects an order already linked to another checkout and makes no partial write", async () => {
    const tx = makeTx()
    tx.order.findMany.mockResolvedValue([
      { id: "ord_1", clientId: "client_1", checkoutId: null },
      { id: "ord_2", clientId: "client_1", checkoutId: "chk_other" },
    ])
    const db = makeDb(tx)
    const repo = createPrismaCheckoutRepository(db)

    await expect(repo.save(makeCheckout())).rejects.toThrow(/different checkout/i)
    expect(tx.checkout.upsert).not.toHaveBeenCalled()
    expect(tx.order.updateMany).not.toHaveBeenCalled()
  })

  it("findById and findByToken return null when absent", async () => {
    const db = makeDb()
    ;(db.checkout.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null)
    const repo = createPrismaCheckoutRepository(db)

    await expect(repo.findById("missing")).resolves.toBeNull()
    await expect(repo.findByToken("missing")).resolves.toBeNull()
  })

  it("throws when a persisted row is missing required terms/expiry", async () => {
    const db = makeDb()
    ;(db.checkout.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
      makeRow({ termsVersion: null, termsAcceptedAt: null, expiresAt: null }),
    )
    const repo = createPrismaCheckoutRepository(db)

    await expect(repo.findById("chk_1")).rejects.toThrow(/termsVersion|termsAcceptedAt|expiresAt/)
  })

  it("save with transaction: true uses the provided client directly and does not call $transaction", async () => {
    const tx = makeTx()
    tx.order.findMany.mockResolvedValue([
      { id: "ord_1", clientId: "client_1", checkoutId: null },
      { id: "ord_2", clientId: "client_1", checkoutId: null },
    ])
    tx.checkout.upsert.mockResolvedValue({})
    tx.order.updateMany.mockResolvedValue({ count: 2 })
    const db = tx as unknown as PrismaClient
    ;(db as any).$transaction = vi.fn()

    const repo = createPrismaCheckoutRepository(db, { transaction: true })
    await repo.save(makeCheckout())

    expect((db as any).$transaction).not.toHaveBeenCalled()
    expect(tx.order.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["ord_1", "ord_2"] } },
      select: { id: true, clientId: true, checkoutId: true },
    })
    expect(tx.checkout.upsert).toHaveBeenCalledTimes(1)
    expect(tx.order.updateMany).toHaveBeenCalledTimes(1)
  })
})
