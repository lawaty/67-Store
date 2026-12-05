import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaCartRepository } from "./cart-repository"
import { emptyCart } from "@/cart/domain/cart"

type Tx = {
  cart: {
    upsert: ReturnType<typeof vi.fn>
    deleteMany: ReturnType<typeof vi.fn>
  }
  cartItem: {
    deleteMany: ReturnType<typeof vi.fn>
    upsert: ReturnType<typeof vi.fn>
  }
}

function makeTx(overrides: Partial<Tx> = {}): Tx {
  return {
    cart: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      ...overrides.cart,
    },
    cartItem: {
      deleteMany: vi.fn(),
      upsert: vi.fn(),
      ...overrides.cartItem,
    },
  }
}

function makeDb(tx?: Tx): PrismaClient {
  const transactionTx = tx ?? makeTx()
  return {
    cart: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    cartItem: {
      deleteMany: vi.fn(),
      upsert: vi.fn(),
    },
    $transaction: vi.fn(async (fn: (t: Tx) => Promise<unknown>) => fn(transactionTx)),
  } as unknown as PrismaClient
}

describe("createPrismaCartRepository.load", () => {
  it("returns emptyCart when no row exists", async () => {
    const db = makeDb()
    ;(db.cart.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null)
    const repo = createPrismaCartRepository(db)

    await expect(repo.load("client-1")).resolves.toEqual(emptyCart())
    expect(db.cart.findUnique).toHaveBeenCalledWith({
      where: { clientId: "client-1" },
      include: { items: true },
    })
  })

  it("maps rows to domain cart", async () => {
    const db = makeDb()
    ;(db.cart.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "cart-1",
      clientId: "client-1",
      game: "mlbb",
      items: [
        { id: "i1", cartId: "cart-1", productId: "p1", quantity: 2 },
        { id: "i2", cartId: "cart-1", productId: "p2", quantity: 20 },
      ],
    })
    const repo = createPrismaCartRepository(db)

    const cart = await repo.load("client-1")

    expect(cart).toEqual({
      game: "mlbb",
      items: [
        { productId: "p1", quantity: 2 },
        { productId: "p2", quantity: 20 },
      ],
    })
  })

  it("filters out items with quantity outside 1..20 defensively", async () => {
    const db = makeDb()
    ;(db.cart.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "cart-1",
      clientId: "client-1",
      game: "mlbb",
      items: [
        { id: "i1", cartId: "cart-1", productId: "p1", quantity: 1 },
        { id: "i2", cartId: "cart-1", productId: "p2", quantity: 0 },
        { id: "i3", cartId: "cart-1", productId: "p3", quantity: 21 },
        { id: "i4", cartId: "cart-1", productId: "p4", quantity: 1.5 },
      ],
    })
    const repo = createPrismaCartRepository(db)

    await expect(repo.load("client-1")).resolves.toEqual({
      game: "mlbb",
      items: [{ productId: "p1", quantity: 1 }],
    })
  })
})

describe("createPrismaCartRepository.save", () => {
  it("deletes cart row when cart is empty", async () => {
    const tx = makeTx()
    const db = makeDb(tx)
    const repo = createPrismaCartRepository(db)

    await repo.save("client-1", emptyCart())

    expect(db.$transaction).toHaveBeenCalledTimes(1)
    expect(tx.cart.deleteMany).toHaveBeenCalledWith({ where: { clientId: "client-1" } })
    expect(tx.cart.upsert).not.toHaveBeenCalled()
    expect(tx.cartItem.deleteMany).not.toHaveBeenCalled()
    expect(tx.cartItem.upsert).not.toHaveBeenCalled()
  })

  it("syncs adds, updates, removals and passes 1..20 quantities through", async () => {
    const tx = makeTx()
    tx.cart.upsert.mockResolvedValue({ id: "cart-1", clientId: "client-1", game: "mlbb" })
    const db = makeDb(tx)
    const repo = createPrismaCartRepository(db)

    await repo.save("client-1", {
      game: "mlbb",
      items: [
        { productId: "p1", quantity: 1 },
        { productId: "p2", quantity: 20 },
        { productId: "p3", quantity: 7 },
      ],
    })

    expect(db.$transaction).toHaveBeenCalledTimes(1)
    expect(tx.cart.upsert).toHaveBeenCalledWith({
      where: { clientId: "client-1" },
      create: { clientId: "client-1", game: "mlbb" },
      update: { game: "mlbb" },
    })
    expect(tx.cartItem.deleteMany).toHaveBeenCalledWith({
      where: { cartId: "cart-1", productId: { notIn: ["p1", "p2", "p3"] } },
    })
    expect(tx.cartItem.upsert).toHaveBeenCalledTimes(3)
    expect(tx.cartItem.upsert).toHaveBeenCalledWith({
      where: { cartId_productId: { cartId: "cart-1", productId: "p1" } },
      create: { cartId: "cart-1", productId: "p1", quantity: 1 },
      update: { quantity: 1 },
    })
    expect(tx.cartItem.upsert).toHaveBeenCalledWith({
      where: { cartId_productId: { cartId: "cart-1", productId: "p2" } },
      create: { cartId: "cart-1", productId: "p2", quantity: 20 },
      update: { quantity: 20 },
    })
    expect(tx.cartItem.upsert).toHaveBeenCalledWith({
      where: { cartId_productId: { cartId: "cart-1", productId: "p3" } },
      create: { cartId: "cart-1", productId: "p3", quantity: 7 },
      update: { quantity: 7 },
    })
  })
})
