import { describe, expect, it } from "vitest"

import { createProductReserveLedger } from "./product-reserve-ledger"
import {
  DuplicateProductReserveMovementError,
  type ProductReserveBucket,
  type ProductReserveRepository,
} from "@/treasury/ports/product-reserve-repository"
import type { ProductReserveMovement, ProductReserveMovementKind } from "@/treasury/domain/product-reserve"

function createFakeRepo(): ProductReserveRepository & {
  buckets: Map<string, ProductReserveBucket>
  movements: ProductReserveMovement[]
} {
  const buckets = new Map<string, ProductReserveBucket>()
  const movements: ProductReserveMovement[] = []
  const balanceOf = (productId: string) => {
    let b = 0
    for (const m of movements) {
      if (m.productId !== productId) continue
      if (m.kind === "RESERVE_IN") b += m.value
      else if (m.kind === "RESERVE_RELEASE") b -= m.value
    }
    return b
  }
  const repo: ProductReserveRepository & {
    buckets: Map<string, ProductReserveBucket>
    movements: ProductReserveMovement[]
  } = {
    buckets,
    movements,
    getBucket: async (productId) => buckets.get(productId) ?? null,
    upsertBucket: async (input) => {
      const existing = buckets.get(input.productId)
      const nowIso = "2026-01-01T00:00:00.000Z"
      const bucket: ProductReserveBucket = existing
        ? {
            ...existing,
            ...(Object.prototype.hasOwnProperty.call(input, "ceilingValue")
              ? { ceilingValue: input.ceilingValue ?? null }
              : {}),
            updatedAt: nowIso,
          }
        : {
            productId: input.productId,
            currency: input.currency,
            ceilingValue: input.ceilingValue ?? null,
            createdAt: nowIso,
            updatedAt: nowIso,
          }
      buckets.set(input.productId, bucket)
      return bucket
    },
    setCeiling: async (productId, ceilingValue) => {
      const existing = buckets.get(productId)
      if (!existing) throw new Error("not found")
      buckets.set(productId, { ...existing, ceilingValue, updatedAt: "2026-01-01T00:00:00.000Z" })
    },
    listBuckets: async () => [...buckets.values()],
    balance: async (productId) => balanceOf(productId),
    totalBalance: async () => {
      let total = 0
      for (const id of buckets.keys()) total += balanceOf(id)
      return total
    },
    overflowTotal: async (productId) =>
      movements
        .filter((m) => m.productId === productId && m.kind === "PROFIT_OVERFLOW")
        .reduce((s, m) => s + m.value, 0),
    appendMovement: async (movement) => {
      movements.push(movement)
    },
    findMovement: async (orderId, kind: ProductReserveMovementKind) =>
      movements.find((m) => m.orderId === orderId && m.kind === kind) ?? null,
    listMovements: async (productId, limit) =>
      movements.filter((m) => m.productId === productId).slice().reverse().slice(0, limit),
    listRecent: async (limit) => movements.slice().reverse().slice(0, limit),
  }
  return repo
}

function setup(opts?: { headroom?: number; ids?: string[]; now?: string }) {
  const repo = createFakeRepo()
  let i = 0
  const ids = opts?.ids ?? ["id-1", "id-2", "id-3", "id-4", "id-5", "id-6"]
  const ledger = createProductReserveLedger({
    reserve: repo,
    liquidityHeadroom: async () => opts?.headroom ?? 1_000_000,
    newId: () => ids[i++] ?? `id-${i}`,
    now: () => opts?.now ?? "2026-01-02T00:00:00.000Z",
  })
  return { repo, ledger }
}

describe("product-reserve-ledger", () => {
  it("first allocation creates bucket and records RESERVE_IN; overflow 0", async () => {
    const { repo, ledger } = setup()
    const alloc = await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: 300,
    })
    expect(alloc).toEqual({ toReserveValue: 300, overflowValue: 0 })
    const bucket = await repo.getBucket("p-1")
    expect(bucket).not.toBeNull()
    expect(bucket?.ceilingValue).toBeNull()
    expect(bucket?.currency).toBe("USD")
    expect(await ledger.snapshot("p-1", 1000)).toMatchObject({ ceilingValue: 2000 })
    expect(repo.movements).toHaveLength(1)
    expect(repo.movements[0]).toMatchObject({
      productId: "p-1",
      orderId: "o-1",
      kind: "RESERVE_IN",
      value: 300,
      currency: "USD",
    })
  })

  it("ceiling binds: overflow recorded when balance at ceiling", async () => {
    const { repo, ledger } = setup({ ids: ["id-1", "id-2", "id-3", "id-4"] })
    await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 500,
      reserveShareValue: 1000,
    })
    const alloc = await ledger.allocateOrderEarnings({
      orderId: "o-2",
      productId: "p-1",
      currency: "USD",
      costValue: 500,
      reserveShareValue: 500,
    })
    expect(alloc).toEqual({ toReserveValue: 0, overflowValue: 500 })
    const overflows = repo.movements.filter((m) => m.kind === "PROFIT_OVERFLOW")
    expect(overflows).toHaveLength(1)
    expect(overflows[0]).toMatchObject({ orderId: "o-2", value: 500 })
    expect(await repo.balance("p-1")).toBe(1000)
  })

  it("liquidity headroom binds and produces overflow", async () => {
    const { repo, ledger } = setup({ headroom: 120, ids: ["id-1", "id-2"] })
    const alloc = await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: 500,
    })
    expect(alloc).toEqual({ toReserveValue: 120, overflowValue: 380 })
    expect(repo.movements.find((m) => m.kind === "RESERVE_IN")?.value).toBe(120)
    expect(repo.movements.find((m) => m.kind === "PROFIT_OVERFLOW")?.value).toBe(380)
  })

  it("replay for same orderId returns same allocation and appends nothing", async () => {
    const { repo, ledger } = setup({ ids: ["id-1", "id-2"] })
    const first = await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: 300,
    })
    const before = repo.movements.length
    const second = await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: 999,
    })
    expect(second).toEqual(first)
    expect(repo.movements.length).toBe(before)
  })

  it("resolves a concurrent duplicate append by re-reading the stored allocation", async () => {
    const { repo, ledger } = setup({ ids: ["id-1", "id-2"] })
    const original = repo.appendMovement
    let threw = false
    repo.appendMovement = async (movement) => {
      await original(movement)
      if (!threw) {
        threw = true
        throw new DuplicateProductReserveMovementError()
      }
    }

    const alloc = await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: 300,
    })

    expect(alloc).toEqual({ toReserveValue: 300, overflowValue: 0 })
    expect(repo.movements).toHaveLength(1)
  })

  it("negative reserve share records RESERVE_RELEASE and reduces balance (clamped)", async () => {
    const { repo, ledger } = setup({ ids: ["id-1", "id-2", "id-3"] })
    await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: 300,
    })
    const alloc = await ledger.allocateOrderEarnings({
      orderId: "o-2",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: -700,
    })
    expect(alloc).toEqual({ toReserveValue: -300, overflowValue: 0 })
    expect(await repo.balance("p-1")).toBe(0)
    const release = repo.movements.find((m) => m.orderId === "o-2" && m.kind === "RESERVE_RELEASE")
    expect(release?.value).toBe(300)
  })

  it("manualAdjust reserve/release respects constraints and records kinds", async () => {
    const { repo, ledger } = setup({ headroom: 150, ids: ["id-1", "id-2"] })
    await ledger.setCeiling({ productId: "p-1", currency: "USD", ceilingValue: 1000 })
    const r1 = await ledger.manualAdjust({
      productId: "p-1",
      currency: "USD",
      action: "reserve",
      value: 500,
      costValue: 1000,
      note: "n",
      actor: "a",
    })
    expect(r1).toEqual({ appliedValue: 150, rejectedValue: 350 })
    expect(repo.movements[0]).toMatchObject({ kind: "RESERVE_IN", value: 150, note: "n", actor: "a" })

    const r2 = await ledger.manualAdjust({
      productId: "p-1",
      currency: "USD",
      action: "release",
      value: 700,
      costValue: 1000,
    })
    expect(r2).toEqual({ appliedValue: 150, rejectedValue: 550 })
    expect(repo.movements[1]).toMatchObject({ kind: "RESERVE_RELEASE", value: 150 })
  })

  it("setCeiling overrides and null reverts to 2× cost default via snapshot", async () => {
    const { ledger } = setup()
    await ledger.setCeiling({ productId: "p-1", currency: "USD", ceilingValue: 500 })
    const s1 = await ledger.snapshot("p-1", 1000)
    expect(s1?.ceilingValue).toBe(500)
    await ledger.setCeiling({ productId: "p-1", currency: "USD", ceilingValue: null })
    const s2 = await ledger.snapshot("p-1", 1000)
    expect(s2?.ceilingValue).toBe(2000)
  })

  it("snapshot ceiling follows cost when bucket ceiling is null, but not after explicit setCeiling", async () => {
    const { ledger } = setup()
    await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: 100,
    })
    const s1 = await ledger.snapshot("p-1", 2000)
    expect(s1?.ceilingValue).toBe(4000)
    await ledger.setCeiling({ productId: "p-1", currency: "USD", ceilingValue: 3000 })
    const s2 = await ledger.snapshot("p-1", 2000)
    expect(s2?.ceilingValue).toBe(3000)
  })

  it("snapshot/snapshotAll return balance, ceiling, headroom and overflow totals", async () => {
    const { ledger } = setup({ headroom: 10_000, ids: ["id-1", "id-2", "id-3"] })
    await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 500,
      reserveShareValue: 1000,
    })
    await ledger.allocateOrderEarnings({
      orderId: "o-2",
      productId: "p-1",
      currency: "USD",
      costValue: 500,
      reserveShareValue: 500,
    })
    const snap = await ledger.snapshot("p-1", 500)
    expect(snap).toEqual({
      productId: "p-1",
      currency: "USD",
      ceilingValue: 1000,
      balanceValue: 1000,
      headroomValue: 0,
      overflowTotalValue: 500,
    })
    const all = await ledger.snapshotAll([{ productId: "p-1", costValue: 500 }])
    expect(all).toHaveLength(1)
    expect(all[0]).toEqual(snap)
  })

  it("currency mismatch throws", async () => {
    const { ledger } = setup()
    await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 100,
      reserveShareValue: 10,
    })
    await expect(
      ledger.allocateOrderEarnings({
        orderId: "o-2",
        productId: "p-1",
        currency: "EUR",
        costValue: 100,
        reserveShareValue: 10,
      }),
    ).rejects.toThrow(RangeError)
  })

  it("listMovements and listRecent work", async () => {
    const { ledger } = setup({ ids: ["id-1", "id-2", "id-3"] })
    await ledger.allocateOrderEarnings({
      orderId: "o-1",
      productId: "p-1",
      currency: "USD",
      costValue: 1000,
      reserveShareValue: 100,
    })
    const ms = await ledger.listMovements("p-1", 10)
    expect(ms.length).toBeGreaterThan(0)
    const recent = await ledger.listRecent(10)
    expect(recent.length).toBe(ms.length)
  })
})
