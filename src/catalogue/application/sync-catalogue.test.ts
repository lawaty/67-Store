import { describe, it, expect, vi } from "vitest"
import { createCatalogueSync } from "./sync-catalogue"
import { ProductRepository } from "../ports/product-repository"
import { Product } from "../domain/product"
import { money } from "@/shared/money"
import { product } from "../domain/product"

function createFakeRepo(): ProductRepository & {
  productActivity: { append: (entries: readonly any[]) => Promise<void>; listByProduct: (productId: string, limit: number) => Promise<any[]> }
  calls: {
    upsertMany: Product[][]
    deactivateExcept: Array<[string, readonly string[]]>
    appendCostHistory: Array<Array<{ productId: string; costValue: number; amountValue?: number | null; currency: string }>>
    productActivityAppend: any[][]
  }
} {
  const calls = {
    upsertMany: [] as Product[][],
    deactivateExcept: [] as Array<[string, readonly string[]]>,
    appendCostHistory: [] as Array<Array<{ productId: string; costValue: number; amountValue?: number | null; currency: string }>>,
    productActivityAppend: [] as any[][],
  }
  return {
    calls,
    upsertMany: vi.fn(async (products: readonly Product[]) => {
      calls.upsertMany.push([...products])
      return [...products]
    }),
    listActive: vi.fn(async () => []),
    listAll: vi.fn(async () => []),
    findByIds: vi.fn(async () => []),
    deactivateExcept: vi.fn(async (game: string, keepIds: readonly string[]) => {
      calls.deactivateExcept.push([game, keepIds])
      return 2
    }),
    appendCostHistory: vi.fn(async (rows: readonly { productId: string; costValue: number; amountValue?: number | null; currency: string }[]) => {
      calls.appendCostHistory.push(rows.map((r) => ({ ...r })))
    }),
    productActivity: {
      append: vi.fn(async (entries: readonly any[]) => {
        calls.productActivityAppend.push([...entries])
      }),
      listByProduct: vi.fn(async () => []),
    },
  }
}

describe("createCatalogueSync", () => {
  it("calls fetchCatalogue with the given game code", async () => {
    const productsRepo = createFakeRepo()
    const p1 = product({ id: "ff:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p1])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await sync("ff")
    expect(fetchCatalogue).toHaveBeenCalledWith("ff")
  })

  it("serializes concurrent syncs for the same game", async () => {
    const productsRepo = createFakeRepo()
    const p1 = product({ id: "ff:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "ff" })
    let inFlight = 0
    let maxInFlight = 0
    const fetchCatalogue = vi.fn(async () => {
      inFlight += 1
      maxInFlight = Math.max(maxInFlight, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 5))
      inFlight -= 1
      return [p1]
    })
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })

    await Promise.all([sync("ff"), sync("ff")])

    expect(fetchCatalogue).toHaveBeenCalledTimes(2)
    expect(maxInFlight).toBe(1)
  })

  it("passes every returned product to upsertMany and appends one cost history row per fetched product", async () => {
    const productsRepo = createFakeRepo()
    const p1 = product({ id: "ff:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const p2 = product({ id: "ff:2", distributorId: "2", name: "200 Gems", cost: money(146, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p1, p2])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await sync("ff")
    expect(productsRepo.upsertMany).toHaveBeenCalledTimes(1)
    expect(productsRepo.upsertMany).toHaveBeenCalledWith([p1, p2])
    expect(productsRepo.appendCostHistory).toHaveBeenCalledTimes(1)
    expect(productsRepo.calls.appendCostHistory[0]).toEqual([
      { productId: "ff:1", costValue: 73, amountValue: null, currency: "USD" },
      { productId: "ff:2", costValue: 146, amountValue: null, currency: "USD" },
    ])
  })

  it("includes amountValue in cost history rows when products have costValue", async () => {
    const productsRepo = createFakeRepo()
    const p1 = product({ id: "ff:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb", costValue: 730 })
    const fetchCatalogue = vi.fn(async () => [p1])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await sync("ff")
    expect(productsRepo.calls.appendCostHistory[0]).toEqual([
      { productId: "ff:1", costValue: 73, amountValue: 730, currency: "USD" },
    ])
  })

  it("returns { synced: n } matching the number of products", async () => {
    const productsRepo = createFakeRepo()
    const p1 = product({ id: "ff:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p1])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    const result = await sync("ff")
    expect(result).toEqual({ synced: 1, deactivated: 2 })
  })

  it("when fetchCatalogue rejects, the error propagates and upsertMany and appendCostHistory are never called", async () => {
    const productsRepo = createFakeRepo()
    const err = new Error("boom")
    const fetchCatalogue = vi.fn(async () => {
      throw err
    })
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await expect(sync("ff")).rejects.toBe(err)
    expect(productsRepo.upsertMany).not.toHaveBeenCalled()
    expect(productsRepo.appendCostHistory).not.toHaveBeenCalled()
  })

  it("an empty catalogue rejects with the message \"refusing to sync\" and upsertMany, deactivateExcept, and appendCostHistory are never called", async () => {
    const productsRepo = createFakeRepo()
    const fetchCatalogue = vi.fn(async () => [])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await expect(sync("ff")).rejects.toBeInstanceOf(RangeError)
    await expect(sync("ff")).rejects.toThrow("Refusing to sync an empty catalogue")
    expect(productsRepo.upsertMany).not.toHaveBeenCalled()
    expect(productsRepo.deactivateExcept).not.toHaveBeenCalled()
    expect(productsRepo.appendCostHistory).not.toHaveBeenCalled()
  })

  it("an empty catalogue throws a RangeError and neither upsertMany, deactivateExcept, nor appendCostHistory is called", async () => {
    const productsRepo = createFakeRepo()
    const fetchCatalogue = vi.fn(async () => [])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await expect(sync("ff")).rejects.toBeInstanceOf(RangeError)
    await expect(sync("ff")).rejects.toThrow("Refusing to sync an empty catalogue")
    expect(productsRepo.upsertMany).not.toHaveBeenCalled()
    expect(productsRepo.deactivateExcept).not.toHaveBeenCalled()
    expect(productsRepo.appendCostHistory).not.toHaveBeenCalled()
  })

  it("deactivateExcept receives the game and exactly the ids that were synced", async () => {
    const productsRepo = createFakeRepo()
    const p1 = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const p2 = product({ id: "mlbb:2", distributorId: "2", name: "200 Gems", cost: money(146, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p1, p2])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await sync("mlbb")
    expect(productsRepo.deactivateExcept).toHaveBeenCalledTimes(1)
    expect(productsRepo.calls.deactivateExcept[0][0]).toBe("mlbb")
    expect(productsRepo.calls.deactivateExcept[0][1]).toEqual(["mlbb:1", "mlbb:2"])
  })

  it("the returned object carries the deactivated count from the repository", async () => {
    const productsRepo = createFakeRepo()
    productsRepo.deactivateExcept = vi.fn(async () => 5)
    const p1 = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p1])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    const result = await sync("mlbb")
    expect(result).toEqual({ synced: 1, deactivated: 5 })
  })

  it("calls afterHistory only after appendCostHistory on success", async () => {
    const productsRepo = createFakeRepo()
    const p1 = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const order: string[] = []
    productsRepo.appendCostHistory = vi.fn(async () => {
      order.push("history")
    })
    const afterHistory = vi.fn(async () => {
      order.push("after")
    })
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue: vi.fn(async () => [p1]), afterHistory })

    await sync("mlbb")

    expect(order).toEqual(["history", "after"])
    expect(afterHistory).toHaveBeenCalledTimes(1)
  })

  it("uses persisted product ids for deactivation and cost history, not synthetic input ids", async () => {
    const productsRepo = createFakeRepo()
    const input = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const persisted = product({ id: "db-uuid-1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    productsRepo.upsertMany = vi.fn(async (products: readonly Product[]) => {
      productsRepo.calls.upsertMany.push([...products])
      return [persisted]
    })
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue: vi.fn(async () => [input]) })

    await sync("mlbb")

    expect(productsRepo.calls.deactivateExcept[0]).toEqual(["mlbb", ["db-uuid-1"]])
    expect(productsRepo.calls.appendCostHistory[0]).toEqual([
      { productId: "db-uuid-1", costValue: 73, amountValue: null, currency: "USD" },
    ])
    expect(productsRepo.calls.productActivityAppend[0]).toEqual([
      { productId: "db-uuid-1", kind: "AVAILABLE", createdAt: expect.any(String) },
    ])
  })

  it("re-syncing the same catalogue product reuses its persisted id", async () => {
    const productsRepo = createFakeRepo()
    const input = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const persisted = product({ id: "db-uuid-1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    productsRepo.upsertMany = vi.fn(async (products: readonly Product[]) => {
      productsRepo.calls.upsertMany.push([...products])
      return [persisted]
    })
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue: vi.fn(async () => [input]) })

    await sync("mlbb")
    await sync("mlbb")

    const historyIds = productsRepo.calls.appendCostHistory.map((rows) => rows[0].productId)
    expect(historyIds).toEqual(["db-uuid-1", "db-uuid-1"])
  })

  it("does not call afterHistory on empty catalogue or when fetch fails", async () => {
    const afterHistory = vi.fn(async () => {})
    const emptyRepo = createFakeRepo()
    const emptySync = createCatalogueSync({
      products: emptyRepo,
      productActivity: emptyRepo.productActivity,
      fetchCatalogue: vi.fn(async () => []),
      afterHistory,
    })
    await expect(emptySync("mlbb")).rejects.toBeInstanceOf(RangeError)

    const err = new Error("boom")
    const failedRepo = createFakeRepo()
    const failedSync = createCatalogueSync({
      products: failedRepo,
      productActivity: failedRepo.productActivity,
      fetchCatalogue: vi.fn(async () => {
        throw err
      }),
      afterHistory,
    })
    await expect(failedSync("mlbb")).rejects.toBe(err)

    expect(afterHistory).not.toHaveBeenCalled()
  })
})

describe("product activity on sync", () => {
  it("appends AVAILABLE when an inactive product becomes active", async () => {
    const productsRepo = createFakeRepo()
    const previous = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb", active: false })
    productsRepo.listAll = vi.fn(async () => [previous])
    const p1 = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p1])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await sync("mlbb")
    expect(productsRepo.calls.productActivityAppend).toEqual([
      [{ productId: "mlbb:1", kind: "AVAILABLE", createdAt: expect.any(String) }],
    ])
  })

  it("appends UNAVAILABLE when an active product becomes inactive", async () => {
    const productsRepo = createFakeRepo()
    const previous1 = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb", active: true })
    const previous2 = product({ id: "mlbb:2", distributorId: "2", name: "200 Gems", cost: money(146, "USD"), game: "mlbb", active: true })
    productsRepo.listAll = vi.fn(async () => [previous1, previous2])
    const p2 = product({ id: "mlbb:2", distributorId: "2", name: "200 Gems", cost: money(146, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p2])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await sync("mlbb")
    expect(productsRepo.calls.productActivityAppend).toEqual([
      [{ productId: "mlbb:1", kind: "UNAVAILABLE", createdAt: expect.any(String) }],
    ])
  })

  it("appends nothing when there is no active transition", async () => {
    const productsRepo = createFakeRepo()
    const previous = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb", active: true })
    productsRepo.listAll = vi.fn(async () => [previous])
    const p1 = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p1])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await sync("mlbb")
    expect(productsRepo.calls.productActivityAppend).toEqual([])
  })

  it("appends AVAILABLE for a brand-new product", async () => {
    const productsRepo = createFakeRepo()
    productsRepo.listAll = vi.fn(async () => [])
    const p1 = product({ id: "mlbb:1", distributorId: "1", name: "100 Gems", cost: money(73, "USD"), game: "mlbb" })
    const fetchCatalogue = vi.fn(async () => [p1])
    const sync = createCatalogueSync({ products: productsRepo, productActivity: productsRepo.productActivity, fetchCatalogue })
    await sync("mlbb")
    expect(productsRepo.calls.productActivityAppend).toEqual([
      [{ productId: "mlbb:1", kind: "AVAILABLE", createdAt: expect.any(String) }],
    ])
  })
})
