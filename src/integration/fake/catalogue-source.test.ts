import { describe, expect, it } from "vitest"
import { createFakeCatalogueSource } from "./catalogue-source"
import { product } from "@/catalogue"

describe("createFakeCatalogueSource", () => {
  it("returns the eight fake mlbb products with exact ids, costs and currency", async () => {
    const source = createFakeCatalogueSource()
    const products = await source("mlbb")
    expect(products).toHaveLength(8)
    expect(products.map((p) => p.id)).toEqual([
      "mlbb:fake-86",
      "mlbb:fake-172",
      "mlbb:fake-257",
      "mlbb:fake-706",
      "mlbb:fake-3503",
      "mlbb:fake-2819",
      "mlbb:fake-3502",
      "mlbb:fake-2811",
    ])
    expect(products.map((p) => p.distributorId)).toEqual([
      "fake-86",
      "fake-172",
      "fake-257",
      "fake-706",
      "fake-3503",
      "fake-2819",
      "fake-3502",
      "fake-2811",
    ])
    expect(products.map((p) => p.name)).toEqual([
      "86",
      "172",
      "257",
      "706",
      "Weekly Elite Pack",
      "Weekly",
      "Monthly Elite Pack",
      "Twilight",
    ])
    expect(products.map((p) => p.cost.value)).toEqual([99, 199, 299, 799, 75, 141, 367, 747])
    for (const p of products) {
      expect(p.cost.currency).toBe("USD")
      expect(p.game).toBe("mlbb")
      expect(p.active).toBe(true)
      expect(p.syncedAt?.toISOString()).toBe("2026-11-07T00:00:00.000Z")
    }
  })

  it("gives every id a game prefix and unique ids, matching listActive expectations", async () => {
    const source = createFakeCatalogueSource()
    const products = await source("mlbb")
    const ids = products.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of products) {
      expect(p.id.startsWith("mlbb:")).toBe(true)
      expect(p.id).toBe(`${p.game}:${p.distributorId}`)
    }
  })

  it("returns an empty list for any other game", async () => {
    const source = createFakeCatalogueSource()
    expect(await source("other-game")).toEqual([])
    expect(await source("")).toEqual([])
  })

  it("returned products pass the domain product factory", async () => {
    const source = createFakeCatalogueSource()
    const products = await source("mlbb")
    for (const p of products) {
      expect(() =>
        product({
          id: p.id,
          distributorId: p.distributorId,
          name: p.name,
          cost: p.cost,
          game: p.game,
          active: p.active,
          syncedAt: p.syncedAt,
        }),
      ).not.toThrow()
    }
  })
})
