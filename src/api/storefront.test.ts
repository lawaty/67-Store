import { describe, expect, it, vi } from "vitest"
import type { Container } from "@/container"
import { client } from "@/accounts"
import { gamingProfile } from "@/accounts"
import { product } from "@/catalogue"
import { money } from "@/shared/money"
import { readStorefront, presentProduct, resolveDisplayPrice } from "./storefront"

const now = new Date("2026-11-06T00:00:00.000Z")

type FakeContainerOverrides = Partial<Omit<Container, "orders">> & { orders?: Partial<Container["orders"]> }

function fakeContainer(overrides: FakeContainerOverrides = {}): Container {
  const products = [
    product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "USD"), game: "mlbb" }),
    product({ id: "p2", distributorId: "d2", name: "Weekly", cost: money(20000, "USD"), game: "mlbb" }),
  ]

  const base: Container = {
    products: {
      listActive: async () => products,
      listAll: async () => products,
      findByIds: async () => [],
      upsertMany: async () => {},
      deactivateExcept: async () => 0,
      appendCostHistory: async () => {},
    },
    clients: {
      findById: async () => client("c1"),
      save: async () => {},
    } as never,
    settings: {
      get: async () => null,
      set: async () => {},
      delete: async () => {},
      all: async () => ({}),
    },
    gamingProfiles: {
      listByAccount: async () => [
        gamingProfile({ id: "g1", clientId: "c1", accountId: "a1", userId: "1", serverId: "2", game: "mlbb" }),
      ],
      add: async (input: { id: string; clientId: string; accountId: string | null; userId: string; serverId: string; game: string; playerName?: string | null }) => ({
        id: input.id,
        clientId: input.clientId,
        accountId: input.accountId,
        userId: input.userId,
        serverId: input.serverId,
        game: input.game,
        playerName: input.playerName ?? null,
        createdAt: null,
      }),
      remove: async () => {},
    },
    carts: {
      load: async () => ({ game: null, items: [] }),
      save: async () => {},
    } as never,
    orders: {
      save: vi.fn(async () => {}),
      findById: vi.fn(async () => null),
      findByToken: vi.fn(async () => null),
      update: vi.fn(async () => {}),
      listRecent: vi.fn(async () => []),
      listByClient: vi.fn(async () => []),
      findByDistributorOrderId: vi.fn(async () => null),
      listByStatus: vi.fn(async () => []),
      search: vi.fn(async () => ({ rows: [], total: 0 })),
      sumCoinsChargedSince: vi.fn(async () => 0),
    },
    activity: { sumQualifiedVolumeSince: vi.fn(async () => 0) },
    wallets: {
      getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }),
      credit: async () => ({ clientId: "c1", coinBalance: 0 }),
      debit: async () => true,
      listEntries: async () => [],
      findEntryByReference: async () => null,
      reverseDebit: async () => {},
    } as never,
    sellPrices: {
      listByProduct: vi.fn(async (productId: string) => {
          // cost p1=10000 p2=20000. reservePercent 1000 => reserve 1000/2000. profitPercent 1000/500/0 => profit 1000/500/0 and 2000/1000/0.
          return [
            { productId, levelKey: "epic", reservePercent: 1000, profitPercent: 1000, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
            { productId, levelKey: "mythic", reservePercent: 1000, profitPercent: 500, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
            { productId, levelKey: "immortal", reservePercent: 1000, profitPercent: 0, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
          ]
      }),
      get: vi.fn(async () => null),
      replaceAll: vi.fn(async () => {}),
      deleteForProduct: vi.fn(async () => {}),
    },
    distributor: {
      checkPlayer: async () => ({ valid: true, name: "Player" }),
      placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }),
      getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }),
      getBalance: async () => ({ balanceValue: 999999990 }),
    },
    coinSupply: { totalCoins: async () => 0 },
    gatewaySettings: async () => ({ card: true, wallet: true, crypto: true, coins: true, fulfilmentEnabled: true }),
    treasury: {
      snapshot: async () => ({ usdtValue: 999999990, basisEgpValue: 0, wacEgpValue: 4850 }),
    } as unknown as Container["treasury"],
    productReserves: {
      totalBalance: vi.fn(async () => 0),
    } as never,
  } as unknown as Container

  return {
    ...base,
    ...overrides,
    orders: { ...base.orders, ...(overrides.orders ?? {}) },
  }
}

describe("readStorefront", () => {
  it("prices the catalogue with the lowest confirmed level price and precomputes egp and coins", async () => {
    const storefront = await readStorefront(
      fakeContainer(),
      { accountId: "a1", clientId: "c1" },
      "default",
      now,
    )

    expect(storefront.signedIn).toBe(true)
    expect(storefront.products[0].price).toEqual(money(12000, "USD"))
    expect(storefront.products[0].egp).toEqual(money(582000, "EGP"))
    expect(storefront.products[0].coins).toBe(12000)
    expect(storefront.coinValue).toBe(0.01)
    expect(storefront.profiles).toHaveLength(1)
  })

  it("carries gateway flags from the container in the DTO", async () => {
    const storefront = await readStorefront(
      fakeContainer({ gatewaySettings: async () => ({ card: false, wallet: true, crypto: false, coins: false, fulfilmentEnabled: true }) } as never),
      { accountId: "a1", clientId: "c1" },
      "default",
      now,
    )

    expect(storefront.gateways).toEqual({ card: false, wallet: true, crypto: false, coins: false })
  })

  it("listing shows the lowest confirmed level price regardless of buyer consumption/legacy markup settings", async () => {
    const container = fakeContainer({
      sellPrices: {
        listByProduct: vi.fn(async (productId: string) => {
          const base = productId === "p1" ? 10000 : 20000
          // base 10000/20000, reservePercent 1000 => 1000/2000, profitPercent 1000/500 => 1000/1000, 500/1000
          return [
            { productId, levelKey: "level_0", reservePercent: 1000, profitPercent: 1000, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
            { productId, levelKey: "level_1", reservePercent: 1000, profitPercent: 500, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
          ]
        }),
        get: vi.fn(async () => null),
        replaceAll: vi.fn(async () => {}),
        deleteForProduct: vi.fn(async () => {}),
      },
      settings: {
        get: async (key: string) =>
          key === "markup:base:mlbb"
            ? "3000"
            : key === "markup:vip:mlbb"
              ? JSON.stringify({ breakpoints: [{ coins: 0, percent: 2000 }, { coins: 10000, percent: 1000 }] })
              : null,
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
      activity: { sumQualifiedVolumeSince: async () => 5000 },
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "client", now)

    expect(storefront.products[0].price).toEqual(money(12000, "USD"))
  })

  it("guest sees the lowest configured level confirmed price", async () => {
    const container = fakeContainer({
      sellPrices: {
        listByProduct: vi.fn(async (productId: string) => {
          const base = productId === "p1" ? 10000 : 20000
          // base 10000/20000, reservePercent 1000 => 1000/2000, profitPercent 1500/500 => profit 1500/3000, 500/1000
          return [
            { productId, levelKey: "level_0", reservePercent: 1000, profitPercent: 1500, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
            { productId, levelKey: "level_1", reservePercent: 1000, profitPercent: 500, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
          ]
        }),
        get: vi.fn(async () => null),
        replaceAll: vi.fn(async () => {}),
        deleteForProduct: vi.fn(async () => {}),
      },
      settings: {
        get: async (key: string) =>
          key === "markup:vip:mlbb"
            ? JSON.stringify({ breakpoints: [{ coins: 0, percent: 2000 }, { coins: 10000, percent: 1000 }] })
            : null,
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })

    const storefront = await readStorefront(container, { accountId: null, clientId: null }, "client", now)

    expect(storefront.products[0].price).toEqual(money(12500, "USD"))
    expect(storefront.products[0].coins).toBe(12500)
    expect(storefront.products[0].egp).toEqual(money(607000, "EGP"))
  })

  it("resolveDisplayPrice gives guest the lowest level price and a higher-level buyer that level's price", async () => {
    const container = fakeContainer({
      sellPrices: {
        listByProduct: vi.fn(async (productId: string) => {
          // base 10000/20000, reservePercent 1000 => reserve 1000/2000, profitPercent 1500/500 => profit 1500/3000, 500/1000
          return [
            { productId, levelKey: "level_0", reservePercent: 1000, profitPercent: 1500, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
            { productId, levelKey: "level_1", reservePercent: 1000, profitPercent: 500, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
          ]
        }),
        get: vi.fn(async () => null),
        replaceAll: vi.fn(async () => {}),
        deleteForProduct: vi.fn(async () => {}),
      },
      settings: {
        get: async (key: string) =>
          key === "markup:vip:mlbb"
            ? JSON.stringify({ breakpoints: [{ coins: 0, percent: 2000 }, { coins: 10000, percent: 1000 }] })
            : null,
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
      activity: { sumQualifiedVolumeSince: vi.fn(async () => 15000) } as any,
    })

    const guest = await resolveDisplayPrice(container as any, "p1", { accountId: null, clientId: null }, now)
    expect(guest?.levelKey).toBe("level_0")
    expect(guest?.priceValue).toBe(12500)
    expect(guest?.price).toEqual(money(12500, "USD"))

    const buyer = await resolveDisplayPrice(container as any, "p1", { accountId: "a1", clientId: "c1" }, now)
    expect(buyer?.levelKey).toBe("level_1")
    expect(buyer?.priceValue).toBe(11500)
    expect(buyer?.price).toEqual(money(11500, "USD"))
    expect(buyer?.egp).toEqual(money(558000, "EGP"))
    expect(buyer?.coins).toBe(11500)
  })

  it("passes since = now − 30 days to sumQualifiedVolumeSince when resolving visitor level", async () => {
    const sumQualifiedVolumeSince = vi.fn(async () => 0)
    const container = fakeContainer({ activity: { sumQualifiedVolumeSince } as any })

    await resolveDisplayPrice(container as any, "p1", { accountId: "a1", clientId: "c1" }, now)

    expect(sumQualifiedVolumeSince).toHaveBeenCalledWith("c1", new Date("2026-10-07T00:00:00.000Z"))
  })

  it("returns no profiles for a guest", async () => {
    const storefront = await readStorefront(fakeContainer(), { accountId: null, clientId: null }, "client", now)

    expect(storefront.signedIn).toBe(false)
    expect(storefront.profiles).toEqual([])
  })

  it("excludes products with no confirmed prices from the listing", async () => {
    const container = fakeContainer({
      sellPrices: {
        listByProduct: vi.fn(async (productId: string) =>
          productId === "p1"
            ? [{ productId, levelKey: "epic", reservePercent: 1000, profitPercent: 1000, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" }]
            : [],
        ),
        get: vi.fn(async () => null),
        replaceAll: vi.fn(async () => {}),
        deleteForProduct: vi.fn(async () => {}),
      },
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)

    expect(storefront.products.map((p) => p.id)).toEqual(["p1"])
  })

  it("marks numeric product names as diamonds", async () => {
    const storefront = await readStorefront(fakeContainer(), { accountId: null, clientId: null }, "default", now)

    expect(storefront.products.map((item) => item.isDiamond)).toEqual([true, false])
  })

  it("uses coin index USD value for coins from derived confirmed price", () => {
    const p = product({ id: "p", distributorId: "d", name: "86", cost: money(84, "USD"), game: "mlbb" })
    // cost 84, reservePercent 0 => reserve 0; profitPercent 13809 => marked=ceil(84*23809/100000)*10=200, profit 116, price 200
    // coinsForLegacyUsd(200, coinValue=100 ($0.01/coin)) = ceil(200/100)=2
    const row = { productId: "p", levelKey: "epic", reservePercent: 0, profitPercent: 13809, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" }
    expect(presentProduct(p, row, 4850, 100, { buyable: true, fundingGapValue: 0, unavailableReason: null }).coins).toBe(2)
  })

  it("marks available-affordable products buyable with no funding gap", async () => {    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtValue: 250000, basisEgpValue: 0, wacEgpValue: 4850 }),
      } as unknown as Container["treasury"],
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)

    expect(storefront.products[0]).toMatchObject({
      id: "p1",
      buyable: true,
      fundingGapValue: 0,
      unavailableReason: null,
      directPayAvailable: true,
    })
  })

  it("reports insufficient available funds with funding gap and blocks direct pay", async () => {
    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtValue: 15000, basisEgpValue: 0, wacEgpValue: 4850 }),
      } as unknown as Container["treasury"],
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)

    expect(storefront.products.map((p) => [p.id, p.buyable, p.fundingGapValue, p.unavailableReason, p.directPayAvailable])).toEqual([
      ["p1", true, 0, null, true],
      ["p2", false, 5000, "insufficient_funds", false],
    ])
  })

  it("reduces available by reserved coins when deciding direct-pay availability", async () => {
    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtValue: 115000, basisEgpValue: 0, wacEgpValue: 4850 }),
      } as unknown as Container["treasury"],
      coinSupply: { totalCoins: async () => 10000 },
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)

    expect(storefront.products.map((p) => [p.id, p.buyable, p.fundingGapValue, p.unavailableReason, p.directPayAvailable])).toEqual([
      ["p1", true, 0, null, true],
      ["p2", false, 5000, "insufficient_funds", false],
    ])
  })

  it("reduces available by per-product reserve bucket total for availability", async () => {
    const productReserveTotalBalance = vi.fn(async () => 100000)
    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtValue: 115000, basisEgpValue: 0, wacEgpValue: 4850 }),
      } as unknown as Container["treasury"],
      productReserves: {
        totalBalance: productReserveTotalBalance,
      } as never,
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)

    expect(storefront.products.map((p) => [p.id, p.buyable, p.fundingGapValue, p.unavailableReason, p.directPayAvailable])).toEqual([
      ["p1", true, 0, null, true],
      ["p2", false, 5000, "insufficient_funds", false],
    ])
    expect(productReserveTotalBalance).toHaveBeenCalled()
  })

  it("marks coins buyable from the wallet balance even when direct pay is unfunded", async () => {
    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtMilli: 0, basisEgpMinor: 0, wacEgpMinor: 0, wacEgpValue: 4850 }),
      } as unknown as Container["treasury"],
      wallets: { getOrCreate: async () => ({ clientId: "c1", coinBalance: 20000 }) } as never,
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "client", now)

    expect(storefront.products[0]).toMatchObject({ buyable: false, coinsBuyable: true, coinsGap: 0 })
  })

  it("reports the coin shortfall when the wallet does not cover the coin price", async () => {
    const container = fakeContainer({
      wallets: { getOrCreate: async () => ({ clientId: "c1", coinBalance: 5000 }) } as never,
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "client", now)

    expect(storefront.products[0]).toMatchObject({ coinsBuyable: false, coinsGap: 7000 })
  })

  it("never marks coins buyable for a guest", async () => {
    const storefront = await readStorefront(fakeContainer(), { accountId: null, clientId: null }, "client", now)

    expect(storefront.products[0]).toMatchObject({ coinsBuyable: false, coinsGap: 0 })
  })

  it("marks all products unknown when recorded snapshot fails and does not read live balance", async () => {
    const getBalance = vi.fn(async () => ({ balanceValue: 999999990 }))
    const container = fakeContainer({
      distributor: {
        checkPlayer: async () => ({ valid: true, name: "Player" }),
        placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }),
        getBalance,
      },
      treasury: {
        snapshot: async () => {
          throw new Error("boom")
        },
      } as unknown as Container["treasury"],
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)

    expect(getBalance).not.toHaveBeenCalled()
    expect(storefront.products.every((p) => p.buyable === false && p.unavailableReason === "unknown_balance" && p.directPayAvailable === false)).toBe(true)
  })

  it("uses available treasury for direct pay, not live distributor balance", async () => {
    const getBalance = vi.fn(async () => ({ balanceValue: 999999990 }))
    const container = fakeContainer({
      distributor: {
        checkPlayer: async () => ({ valid: true, name: "Player" }),
        placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }),
        getBalance,
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 12000, basisEgpValue: 0, wacEgpValue: 4850 }),
      } as unknown as Container["treasury"],
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)

    expect(storefront.products.map((p) => [p.id, p.buyable, p.fundingGapValue])).toEqual([
      ["p1", true, 0],
      ["p2", false, 8000],
    ])
  })

  it("never leaks legacy computed price into the DTO when confirmed prices exist", async () => {
    const container = fakeContainer({
      sellPrices: {
        listByProduct: vi.fn(async (productId: string) => {
          // base 10000/20000, reservePercent 1000 => reserve 1000/2000, profitPercent 777 => profit 780? better 770? compute: marked=ceil(base*(10000+777)/100000)*10.
          // p1 base 10000: ceil(10000*10777/100000)*10=ceil(107770000/100000)*10=ceil(1077.7)*10=10780, profit 780, price 10000+1000+780=11780.
          // p2 base 20000: ceil(20000*10777/100000)*10=ceil(215540000/100000)*10=ceil(2155.4)*10=21560, profit 1560, price 20000+2000+1560=23560.
          return [
            { productId, levelKey: "epic", reservePercent: 1000, profitPercent: 777, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
          ]
        }),
        get: vi.fn(async () => null),
        replaceAll: vi.fn(async () => {}),
        deleteForProduct: vi.fn(async () => {}),
      },
      settings: {
        get: async (key: string) => (key === "markup:topup_client:mlbb" ? "3000" : null),
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })

    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)

    // sellPriceAmounts: p1 reserve 1000 profit 780 price 11780; p2 reserve 2000 profit 1560 price 23560; egp 11780*48.5=571330
    expect(storefront.products[0].price).toEqual(money(11780, "USD"))
    expect(storefront.products[1].price).toEqual(money(23560, "USD"))
    expect(storefront.products[0].coins).toBe(11780)
    expect(storefront.products[0].egp).toEqual(money(572000, "EGP"))
  })

  it("derives EGP from WAC when available", async () => {
    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtValue: 999999990, basisEgpValue: 0, wacEgpValue: 5000 }),
      } as unknown as Container["treasury"],
    })
    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)
    expect(storefront.products[0].egp).toEqual(money(600000, "EGP"))
  })

  it("hides all products when the treasury has no WAC", async () => {
    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtValue: 999999990, basisEgpValue: 0, wacEgpValue: 0 }),
      } as unknown as Container["treasury"],
    })
    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)
    expect(storefront.products).toEqual([])
  })

  it("returns null display price when the treasury has no WAC", async () => {
    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtValue: 999999990, basisEgpValue: 0, wacEgpValue: 0 }),
      } as unknown as Container["treasury"],
    })
    const price = await resolveDisplayPrice(container as any, "p1", { accountId: "a1", clientId: "c1" }, now)
    expect(price).toBeNull()
  })

  it("hides all products when the treasury snapshot fails", async () => {
    const container = fakeContainer({
      treasury: {
        snapshot: async () => {
          throw new Error("boom")
        },
      } as unknown as Container["treasury"],
    })
    const storefront = await readStorefront(container, { accountId: "a1", clientId: "c1" }, "default", now)
    expect(storefront.products).toEqual([])
  })
})
