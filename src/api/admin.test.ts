import { afterEach, describe, expect, it, vi } from "vitest"
import type { Container } from "@/container"
import { client } from "@/accounts"
import { product } from '@/catalogue'
import { defaultLevelsFor, levelsToCurve, order, resolveMarkupPercent } from "@/ordering"
import { player } from "@/ordering"
import { money } from "@/shared/money"
import { EGP_RATE_KEY, P2P_RATE_HISTORY_KEY, P2P_RATE_LAST_KEY, P2P_RATE_MANUAL_KEY } from "@/treasury"
import {
  adjustWallet,
  clearMarkupOverride,
  createAchievement,
  createManualOrder,
  createPromo,
  listAchievements,
  listProducts,
  listProductsForManagement,
  listUsers,
  orderAction,
  presentAdminProduct,
  previewProductSellPriceEgp,
  priceAllProducts,
  readAdminStats,
  readProductReserveView,
  readProductPricingView,
  saveProductReserveCeiling,
  adjustProductReserve,
  readDashboard,
  readProductHistory,
  readProductActivity,
  readSettings,
  readTreasuryDashboard,
  readUser,
  recordDeposit,
  recordFunding,
  removeAchievement,
  rollbackFunding,
  saveMarkupOverride,
  saveP2pSettings,
  saveSettings,
  saveVipLevels,
  readWorker,
  readWorkers,
  saveWorkerSettings,
  searchOrders,
  updateAchievement,
} from "./admin"

const placed = order({
  id: "o1",
  token: "t1",
  profileId: "p1",
  client: client("c1"),
  product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(1000, "USD"), game: "mlbb" }),
  player: player("1", "2"),
  price: money(1200, "USD"),
  status: "PAID",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  costUsdtValue: 1377,
  markupPercent: 0,
})

function fakeContainer(overrides: Partial<Container> = {}): Container {
  const now = new Date().toISOString()
  return {
    tracking: {
      getSeries: async () => null,
      listSeries: async () => [],
      updateSeries: async (_key: string, _patch: any) => {
        throw new Error("unused")
      },
      recordSample: async () => {
        throw new Error("unused")
      },
      readWindows: async () => [],
      readSeriesWindows: async () => [],
      latestWindow: async () => null,
    } as any,
    workers: {
      list: async () => [],
      listDue: async () => [],
      get: async () => null,
      update: async () => {},
      startRun: async () => { throw new Error("unused") },
      finishRun: async () => {},
      log: async () => { throw new Error("unused") },
      listRuns: async () => [],
      listLogs: async () => [],
      acquireLease: async () => false,
      releaseLease: async () => {},
      failStaleRuns: async () => 0,
    } as any,

    achievements: {
      listAll: async () => [],
      listActive: async () => [],
      create: async (input: any) => input as any,
      update: async (_id: string, input: any) => ({ id: _id, ...input } as any),
      remove: async () => {},
      listProgress: async () => [],
      upsertProgress: async () => {},
    },
    promos: {
      create: async () => {},
      listAll: async () => [],
      setActive: async () => {},
      redeem: async () => ({ ok: false as const, reason: "unknown" as const }),
      redeemForCheckout: async () => ({ ok: false as const, reason: "unknown" as const }),
    },
    settings: {
      get: async (key: string) => {
        if (key === EGP_RATE_KEY) return "48.5"
        return null
      },
      set: async () => {},
      delete: async () => {},
      all: async () => ({ [EGP_RATE_KEY]: "48.5" }),
    },
    wallets: {
      credit: async () => ({ clientId: "c1", coinBalance: 0 }),
      debit: async () => true,
      getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }),
      listEntries: async () => [],
      debitOnce: async () => "debited" as const,
      creditOnce: async () => "credited" as const,
    },
    accounts: {
      list: async () => ({ rows: [], total: 0 }),
      findById: async () => null,
      findByEmail: async () => null,
      create: async () => ({ id: "", clientId: "", email: "", username: "", avatar: null, passwordHash: "" }),
      listPreferences: async () => ({}),
      setPreference: async () => {},
    },
    gamingProfiles: {
      listByAccount: async () => [],
      findByClientAndPlayer: async () => null,
      listByClient: async () => [],
      add: async (input: any) => ({ id: input.id ?? "gp1", clientId: input.clientId, accountId: input.accountId ?? null, userId: input.userId, serverId: input.serverId, game: input.game, playerName: input.playerName ?? null, createdAt: null }),
      remove: async () => {},
    },
    clients: { findById: async () => client("c1"), save: async () => {} },
      orders: {
        listRecent: async () => [placed],
        search: async () => ({ rows: [placed], total: 1 }),
        save: async () => {},
        findById: async () => placed,
        findByToken: async () => placed,
        update: async () => {},
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        listFailedUnrefundedCoinOrders: async () => [],
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        sumCoinsChargedSince: async () => 70,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
      },
    activity: { sumQualifiedVolumeSince: async () => 0 },
    distributor: {
      getBalance: async () => ({ balanceValue: 1000000 }),
      checkPlayer: async () => ({ valid: true, name: "P" }),
      placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
      getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
    },
    products: {
      listActive: async () => [
        product({ id: "p1", distributorId: "d1", name: "cheap", cost: money(50000, "USD"), game: "mlbb" }),
        product({ id: "p2", distributorId: "d2", name: "expensive", cost: money(200000, "USD"), game: "mlbb" }),
      ],
      listAll: async () => [],
      findByIds: async () => [],
      upsertMany: async (products: readonly import("@/catalogue").Product[]) => [...products],
      deactivateExcept: async () => 0,
      appendCostHistory: async () => {},
    },
    costHistory: {
      listCostChangesSince: async () => [],
      latestCostRecordedAt: async () => null,
    } as any,
    treasury: {
      snapshot: async () => ({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 }),
      recordFunding: async () => ({
        id: "f",
        egpPaidValue: 0,
        usdtValue: 0,
        createdAt: "now",
      }),

      consumeForOrder: async () => {
        throw new Error("unused")
      },
    } as any,
    coinSupply: { totalCoins: async () => 0 },
    fundings: { append: async () => {}, totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }), listRecent: async () => [], findById: async () => null, remove: async () => false },
    consumptions: { append: async () => {}, totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }), findByOrder: async () => null, sumUsdtSince: async () => 0, listRecent: async () => [] },
    deposits: { append: async () => {}, list: async () => [], listByClient: async () => [], listRecent: async () => [], listSince: async () => [], coinWacEgpValue: async () => 0 },
    orderReport: {
      summarySince: async () => ({ deliveredCount: 0, revenueUsdValue: 0, marginUsdValue: 0 }),
      dailySeriesSince: async () => [],
      wacSeriesSince: async () => [],
      clientSummarySince: async () => [],
      productDailyMarginsSince: async () => [],
    },
    alerts: { append: async () => ({ id: "a", kind: "k", message: "m", createdAt: now }), listRecent: async () => [] },
    p2pRate: { read: async () => null },
    liveReady: false,
    syncCatalogue: async () => ({ synced: 0, deactivated: 0 }),
    checkPrice: async () => ({ ok: true } as any),
    placeOrder: async () => ({} as any),
    startPayment: async () => ({} as any),
    confirmPayment: async () => ({} as any),
    fulfilOrder: async () => ({} as any),
    syncFulfilment: async () => ({} as any),
    productReserves: { totalBalance: async () => 0 } as any,
    productActivity: { append: async () => {}, listByProduct: async () => [] } as any,

    recordDeposit: async () => ({ ok: true } as any),
    ...overrides,
  } as unknown as Container
}



describe("readProductHistory", () => {
  it("maps windows and keeps newest by limit", async () => {
    const readWindows = vi.fn(async () => [
      {
        windowStart: new Date("2026-01-01T00:00:00.000Z"),
        windowSeconds: 21600,
        stats: { minValue: 800, maxValue: 1200, avgValue: 1000, currentValue: 900, sampleCount: 3, sampleWeight: 3 },
        updatedAt: new Date("2026-01-01T06:00:00.000Z"),
      },
      {
        windowStart: new Date("2026-01-01T06:00:00.000Z"),
        windowSeconds: 21600,
        stats: { minValue: 850, maxValue: 1100, avgValue: 950, currentValue: 850, sampleCount: 2, sampleWeight: 2 },
        updatedAt: new Date("2026-01-01T12:00:00.000Z"),
      },
      {
        windowStart: new Date("2026-01-01T12:00:00.000Z"),
        windowSeconds: 21600,
        stats: { minValue: 700, maxValue: 1000, avgValue: 900, currentValue: 700, sampleCount: 4, sampleWeight: 4 },
        updatedAt: new Date("2026-01-01T18:00:00.000Z"),
      },
    ])
    const c = fakeContainer({
      tracking: {
        getSeries: async () => null,
        recordSample: async () => {
          throw new Error("unused")
        },
        readWindows,
        readSeriesWindows: async () => [],
        latestWindow: async () => null,
      } as any,
    })

    const result = await readProductHistory(c, "p-1", 2)

    expect(readWindows).toHaveBeenCalledWith(expect.objectContaining({
      seriesKey: "product-cost",
      subjectKey: "p-1",
    }))
    expect(readWindows).toHaveBeenCalledTimes(1)
    const call = readWindows.mock.calls.at(0) as [{ from: Date; to: Date; seriesKey: string; subjectKey: string }] | undefined
    expect(call).toBeDefined()
    expect(call![0].to).toBeInstanceOf(Date)
    expect(call![0].from).toBeInstanceOf(Date)
    expect(call![0].to.getTime() - call![0].from.getTime()).toBe(90 * 24 * 60 * 60 * 1000)

    expect(result.productId).toBe("p-1")
    expect(result).toEqual({
      productId: "p-1",
      windows: [
        {
          windowStart: "2026-01-01T06:00:00.000Z",
          windowSeconds: 21600,
          minValue: 850,
          maxValue: 1100,
          avgValue: 950,
          currentValue: 850,
          sampleCount: 2,
          updatedAt: "2026-01-01T12:00:00.000Z",
        },
        {
          windowStart: "2026-01-01T12:00:00.000Z",
          windowSeconds: 21600,
          minValue: 700,
          maxValue: 1000,
          avgValue: 900,
          currentValue: 700,
          sampleCount: 4,
          updatedAt: "2026-01-01T18:00:00.000Z",
        },
      ],
    })
  })
})

describe("createPromo", () => {
  it("rejects an empty code", async () => {
    expect(
      await createPromo(fakeContainer(), { code: "  ", kind: "PERCENT", value: 10, maxUses: "", expiresAt: "" }, () => "id"),
    ).toEqual({ ok: false, error: "code" })
  })

  it("rejects an unknown kind", async () => {
    expect(
      await createPromo(fakeContainer(), { code: "SAVE", kind: "OTHER", value: 10, maxUses: "", expiresAt: "" }, () => "id"),
    ).toEqual({ ok: false, error: "kind" })
  })

  it("creates a percentage promo", async () => {
    const create = vi.fn(async () => {})
    const container = fakeContainer({
      promos: { create, listAll: async () => [], setActive: async () => {}, redeem: async () => ({ ok: false as const, reason: "unknown" as const }),
      redeemForCheckout: async () => ({ ok: false as const, reason: "unknown" as const }) },
    })

    const result = await createPromo(container, { code: " save ", kind: "PERCENT", value: 10, maxUses: "", expiresAt: "" }, () => "id")

    expect(result).toEqual({ ok: true })
    expect(create).toHaveBeenCalledWith({
      id: "id",
      code: "SAVE",
      kind: "PERCENT",
      percent: 1000,
      amountValue: null,
      maxUses: null,
      expiresAt: null,
    })
  })

  it("converts a fixed EGP amount to USD value at today's rate", async () => {
    const create = vi.fn(async () => {})
    const container = fakeContainer({
      promos: { create, listAll: async () => [], setActive: async () => {}, redeem: async () => ({ ok: false as const, reason: "unknown" as const }),
      redeemForCheckout: async () => ({ ok: false as const, reason: "unknown" as const }) },
    })

    await createPromo(container, { code: "FIX", kind: "FIXED", value: 100, maxUses: "", expiresAt: "" }, () => "id")

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ amountValue: 206, percent: null }))
  })

  it("rejects a non-positive usage limit and an invalid date", async () => {
    expect(
      await createPromo(fakeContainer(), { code: "S", kind: "PERCENT", value: 10, maxUses: "0", expiresAt: "" }, () => "id"),
    ).toEqual({ ok: false, error: "maxuses" })

    expect(
      await createPromo(fakeContainer(), { code: "S", kind: "PERCENT", value: 10, maxUses: "", expiresAt: "nope" }, () => "id"),
    ).toEqual({ ok: false, error: "date" })
  })
})

describe("readSettings", () => {
  it("falls back to the documented defaults", async () => {
    expect(await readSettings(fakeContainer())).toEqual({
      vipCurve: [
        { coins: 0, percent: 2000 },
        { coins: 1000, percent: 1500 },
        { coins: 5000, percent: 1000 },
      ],
      vipLevels: [
        { key: "epic", coins: 0, percent: 2000, title: "Epic", icon: "shield", color: "sky" },
        { key: "mythic", coins: 1000, percent: 1500, title: "Mythic", icon: "gem", color: "gold" },
        { key: "immortal", coins: 5000, percent: 1000, title: "Immortal", icon: "flame", color: "ember" },
      ],
      egpRate: "48.5",
      coinIndex: 1,
      coinValueUsd: 0.01,
      coinIndexCapPercent: 500,
      coinIndexUpdatedAt: null,
      coinIndexLastMovePercent: null,
      coinIndexCapped: false,
      p2pRateEgp: null,
      defaultMethod: "custom",
    })
  })

  it("maps coin index last move and capped from coin:index_last_run", async () => {
    const container = fakeContainer({
      settings: {
        get: async (key: string) =>
          key === "coin:index_last_run"
            ? JSON.stringify({
                fromIndexMicro: 1_000_000,
                toIndexMicro: 1_050_000,
                meanRatioPercent: 10_500,
                capped: true,
                products: 3,
                at: "2024-06-01T00:00:00.000Z",
              })
            : null,
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })
    const settings = await readSettings(container)
    expect(settings.coinIndexLastMovePercent).toBe(500)
    expect(settings.coinIndexCapped).toBe(true)
  })

  it("reads p2pRateEgp as decimal when key set to value", async () => {
    const container = fakeContainer({
      settings: {
        get: async (key: string) => {
          if (key === P2P_RATE_MANUAL_KEY) return "4875"
            if (key === EGP_RATE_KEY) return "48.5"
          return null
        },
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })
    expect(await readSettings(container)).toEqual({
      vipCurve: [
        { coins: 0, percent: 2000 },
        { coins: 1000, percent: 1500 },
        { coins: 5000, percent: 1000 },
      ],
      vipLevels: [
        { key: "epic", coins: 0, percent: 2000, title: "Epic", icon: "shield", color: "sky" },
        { key: "mythic", coins: 1000, percent: 1500, title: "Mythic", icon: "gem", color: "gold" },
        { key: "immortal", coins: 5000, percent: 1000, title: "Immortal", icon: "flame", color: "ember" },
      ],
      egpRate: "48.5",
      coinIndex: 1,
      coinValueUsd: 0.01,
      coinIndexCapPercent: 500,
      coinIndexUpdatedAt: null,
      coinIndexLastMovePercent: null,
      coinIndexCapped: false,
      p2pRateEgp: 48.75,
      defaultMethod: "custom",
    })
  })

  it("reads p2pRateEgp as null when key absent or empty", async () => {
    const containerAbsent = fakeContainer({
      settings: {
        get: async (key: string) => {
            if (key === EGP_RATE_KEY) return "48.5"
          return null
        },
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })
    expect((await readSettings(containerAbsent)).p2pRateEgp).toBeNull()

    const containerEmpty = fakeContainer({
      settings: {
        get: async (key: string) => {
          if (key === P2P_RATE_MANUAL_KEY) return ""
            if (key === EGP_RATE_KEY) return "48.5"
          return null
        },
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })
    expect((await readSettings(containerEmpty)).p2pRateEgp).toBeNull()
  })

  it("seeds vipCurve from base when absent and returns the saved curve", async () => {
    const baseOnly = fakeContainer({
      settings: {
        get: async (key: string) => (key === "markup:base:mlbb" ? "1500" : null),
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })
    expect((await readSettings(baseOnly)).vipCurve).toEqual([
      { coins: 0, percent: 1500 },
      { coins: 1000, percent: 1000 },
      { coins: 5000, percent: 500 },
    ])

    const saved = JSON.stringify({
      breakpoints: [
        { coins: 0, percent: 2000 },
        { coins: 1000, percent: 1500 },
      ],
    })
    const withCurve = fakeContainer({
      settings: {
        get: async (key: string) => (key === "markup:vip:mlbb" ? saved : null),
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })
    expect((await readSettings(withCurve)).vipCurve).toEqual([
      { coins: 0, percent: 2000 },
      { coins: 1000, percent: 1500 },
    ])
  })
})

describe("saveSettings", () => {
  it("rejects a non-integer/out-of-range coin index cap", async () => {
    expect(await saveSettings(fakeContainer(), { egpRate: 48.5, coinIndexCapPercent: -1 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveSettings(fakeContainer(), { egpRate: 48.5, coinIndexCapPercent: 10_001 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveSettings(fakeContainer(), { egpRate: 48.5, coinIndexCapPercent: 1.5 })).toEqual({
      ok: false,
      error: "invalid",
    })
  })

  it("stores the rate and the coin index cap without writing markup or coin value", async () => {
    const set = vi.fn(async () => {})
    const container = fakeContainer({
      settings: { get: async () => null, set, delete: async () => {}, all: async () => ({}) },
    })

    expect(await saveSettings(container, { egpRate: 50, coinIndexCapPercent: 250 })).toEqual({ ok: true })

    expect(set).toHaveBeenCalledWith("rate:egp", "50")
    expect(set).toHaveBeenCalledWith("coin:index_cap_percent", "250")
    expect(set).not.toHaveBeenCalledWith("markup:base:mlbb", expect.anything())
    expect(set).not.toHaveBeenCalledWith("markup:reseller:mlbb", expect.anything())
    expect(set).not.toHaveBeenCalledWith("markup:topup_client:mlbb", expect.anything())
  })

  it("saves a valid decimal p2p rate as value integer string", async () => {
    const set = vi.fn(async () => {})
    const container = fakeContainer({
      settings: { get: async () => null, set, delete: async () => {}, all: async () => ({}) },
    })

    expect(
      await saveSettings(container, {
        egpRate: 48.5,
        coinIndexCapPercent: 500,
        p2pRateEgp: "48.75",
      }),
    ).toEqual({ ok: true })

    expect(set).toHaveBeenCalledWith(P2P_RATE_MANUAL_KEY, "4875")
  })

  it("saves empty p2p rate as empty string", async () => {
    const set = vi.fn(async () => {})
    const container = fakeContainer({
      settings: { get: async () => null, set, delete: async () => {}, all: async () => ({}) },
    })

    expect(
      await saveSettings(container, {
        egpRate: 48.5,
        coinIndexCapPercent: 500,
        p2pRateEgp: "",
      }),
    ).toEqual({ ok: true })

    expect(set).toHaveBeenCalledWith(P2P_RATE_MANUAL_KEY, "")
  })

  it("rejects invalid p2p rates", async () => {
    expect(
      await saveSettings(fakeContainer(), {
        egpRate: 48.5,
        coinIndexCapPercent: 500,
        p2pRateEgp: "-1",
      }),
    ).toEqual({ ok: false, error: "invalid" })

    expect(
      await saveSettings(fakeContainer(), {
        egpRate: 48.5,
        coinIndexCapPercent: 500,
        p2pRateEgp: "48.755",
      }),
    ).toEqual({ ok: false, error: "invalid" })

    expect(
      await saveSettings(fakeContainer(), {
        egpRate: 48.5,
        coinIndexCapPercent: 500,
        p2pRateEgp: "abc",
      }),
    ).toEqual({ ok: false, error: "invalid" })
  })
})

describe("saveP2pSettings", () => {
  it("writes window, interval, and sigma keys", async () => {
    const set = vi.fn(async () => {})
    const container = fakeContainer({
      settings: { get: async () => null, set, delete: async () => {}, all: async () => ({}) },
    })
    expect(await saveP2pSettings(container, { windowHours: 168, syncIntervalSeconds: 10_800, outlierSigma: 3 })).toEqual({ ok: true })
    expect(set).toHaveBeenCalledWith("rate:usdt:p2p:window_hours", "168")
    expect(set).toHaveBeenCalledWith("rate:usdt:p2p:sync_interval_seconds", "10800")
    expect(set).toHaveBeenCalledWith("p2p:outlier_sigma", "3")
  })

  it("rejects out-of-range values", async () => {
    expect(await saveP2pSettings(fakeContainer(), { windowHours: 0, syncIntervalSeconds: 10_800, outlierSigma: 2 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveP2pSettings(fakeContainer(), { windowHours: 721, syncIntervalSeconds: 10_800, outlierSigma: 2 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveP2pSettings(fakeContainer(), { windowHours: 1.5, syncIntervalSeconds: 10_800, outlierSigma: 2 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveP2pSettings(fakeContainer(), { windowHours: 24, syncIntervalSeconds: 299, outlierSigma: 2 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveP2pSettings(fakeContainer(), { windowHours: 24, syncIntervalSeconds: 10_801, outlierSigma: 2 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveP2pSettings(fakeContainer(), { windowHours: 24, syncIntervalSeconds: 10_800, outlierSigma: 0 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveP2pSettings(fakeContainer(), { windowHours: 24, syncIntervalSeconds: 10_800, outlierSigma: 6 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveP2pSettings(fakeContainer(), { windowHours: 24, syncIntervalSeconds: 10_800, outlierSigma: 2.5 })).toEqual({
      ok: false,
      error: "invalid",
    })
  })
})

describe("saveVipLevels", () => {
  it("persists a valid 3-level set with percent rounded from percent", async () => {
    const set = vi.fn(async () => {})
    const container = fakeContainer({
      settings: { get: async () => null, set, delete: async () => {}, all: async () => ({}) },
    })

    expect(
      await saveVipLevels(container, {
        levels: [
          { key: "epic", coins: 0, percent: 20, title: "Epic", icon: "shield", color: "sky" },
          { key: "mythic", coins: 1000, percent: 15, title: "Mythic", icon: "gem", color: "gold" },
          { key: "immortal", coins: 5000, percent: 10, title: "Immortal", icon: "flame", color: "ember" },
        ],
      }),
    ).toEqual({ ok: true })

    expect(set).toHaveBeenCalledWith(
      "markup:vip:mlbb",
      JSON.stringify({
        levels: [
          { key: "epic", coins: 0, percent: 2000, title: "Epic", icon: "shield", color: "sky" },
          { key: "mythic", coins: 1000, percent: 1500, title: "Mythic", icon: "gem", color: "gold" },
          { key: "immortal", coins: 5000, percent: 1000, title: "Immortal", icon: "flame", color: "ember" },
        ],
      }),
    )
  })

  it("accepts numeric strings for coins and percent", async () => {
    const set = vi.fn(async () => {})
    const container = fakeContainer({
      settings: { get: async () => null, set, delete: async () => {}, all: async () => ({}) },
    })

    expect(
      await saveVipLevels(container, {
        levels: [
          { key: "epic", coins: "0", percent: "20", title: "Epic", icon: "shield", color: "sky" },
          { key: "mythic", coins: "1000", percent: "15.5", title: "Mythic", icon: "gem", color: "gold" },
          { key: "immortal", coins: "5000", percent: "10", title: "Immortal", icon: "flame", color: "ember" },
        ],
      }),
    ).toEqual({ ok: true })

    expect(set).toHaveBeenCalledWith(
      "markup:vip:mlbb",
      JSON.stringify({
        levels: [
          { key: "epic", coins: 0, percent: 2000, title: "Epic", icon: "shield", color: "sky" },
          { key: "mythic", coins: 1000, percent: 1550, title: "Mythic", icon: "gem", color: "gold" },
          { key: "immortal", coins: 5000, percent: 1000, title: "Immortal", icon: "flame", color: "ember" },
        ],
      }),
    )
  })

  it("rejects each invalid shape with the Arabic error and writes nothing", async () => {
    const invalid = { ok: false, error: "مستويات VIP مش صالحة" }

    const expectInvalid = async (levels: unknown[]) => {
      const set = vi.fn(async () => {})
      const container = fakeContainer({
        settings: { get: async () => null, set, delete: async () => {}, all: async () => ({}) },
      })
      await expect(saveVipLevels(container, { levels })).resolves.toEqual(invalid)
      expect(set).not.toHaveBeenCalled()
    }

    // fewer than 2 levels
    await expectInvalid([])
    await expectInvalid([
      { key: "epic", coins: 0, percent: 20, title: "Epic", icon: "shield", color: "sky" },
    ])

    // duplicate keys
    await expectInvalid([
      { key: "epic", coins: 0, percent: 20, title: "Epic", icon: "shield", color: "sky" },
      { key: "epic", coins: 1000, percent: 10, title: "Copy", icon: "gem", color: "gold" },
    ])

    // first coins != 0
    await expectInvalid([
      { key: "epic", coins: 100, percent: 20, title: "Epic", icon: "shield", color: "sky" },
      { key: "mythic", coins: 1000, percent: 10, title: "Mythic", icon: "gem", color: "gold" },
    ])

    // increasing margins (percent must not increase)
    await expectInvalid([
      { key: "epic", coins: 0, percent: 10, title: "Epic", icon: "shield", color: "sky" },
      { key: "mythic", coins: 1000, percent: 20, title: "Mythic", icon: "gem", color: "gold" },
    ])

    // unknown icon
    await expectInvalid([
      { key: "epic", coins: 0, percent: 20, title: "Epic", icon: "unknown", color: "sky" },
      { key: "mythic", coins: 1000, percent: 10, title: "Mythic", icon: "gem", color: "gold" },
    ])

    // unknown colour
    await expectInvalid([
      { key: "epic", coins: 0, percent: 20, title: "Epic", icon: "shield", color: "pink" },
      { key: "mythic", coins: 1000, percent: 10, title: "Mythic", icon: "gem", color: "gold" },
    ])

    // non-numeric coins
    await expectInvalid([
      { key: "epic", coins: "abc", percent: 20, title: "Epic", icon: "shield", color: "sky" },
      { key: "mythic", coins: 1000, percent: 10, title: "Mythic", icon: "gem", color: "gold" },
    ])

    // non-numeric percent
    await expectInvalid([
      { key: "epic", coins: 0, percent: "abc", title: "Epic", icon: "shield", color: "sky" },
      { key: "mythic", coins: 1000, percent: 10, title: "Mythic", icon: "gem", color: "gold" },
    ])
  })
})

describe("adjustWallet", () => {
  it("credits a wallet", async () => {
    const credit = vi.fn(async () => ({ clientId: "c1", coinBalance: 10 }))
    const container = fakeContainer({
      wallets: {
        credit,
        debit: async () => true,
        getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }),
        listEntries: async () => [],
        findEntryByReference: async () => null,
        reverseDebit: async () => {},
        debitOnce: async () => "debited" as const,
        creditOnce: async () => "credited" as const,
      },
    })

    const outcome = await adjustWallet(container, {
      clientId: "c1",
      accountId: "a1",
      amount: 10,
      direction: "credit",
      reason: "gift",
    })

    expect(outcome).toEqual({ ok: true, accountId: "a1" })
    expect(credit).toHaveBeenCalledWith("c1", 10, "gift")
  })

  it("reports insufficient funds on debit", async () => {
    const container = fakeContainer({
      wallets: {
        credit: async () => ({ clientId: "c1", coinBalance: 0 }),
        debit: async () => false,
        getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }),
        listEntries: async () => [],
        findEntryByReference: async () => null,
        reverseDebit: async () => {},
        debitOnce: async () => "insufficient" as const,
        creditOnce: async () => "credited" as const,
      },
    })

    expect(
      await adjustWallet(container, {
        clientId: "c1",
        accountId: "a1",
        amount: 10,
        direction: "debit",
        reason: "spend",
      }),
    ).toEqual({ ok: false, error: "insufficient", accountId: "a1" })
  })

  it("rejects an invalid direction and a non-positive amount", async () => {
    expect(
      await adjustWallet(fakeContainer(), { clientId: "c1", accountId: "a1", amount: 1, direction: "give", reason: "x" }),
    ).toEqual({ ok: false, error: "invalid", accountId: "a1" })

    expect(
      await adjustWallet(fakeContainer(), { clientId: "c1", accountId: "a1", amount: 0, direction: "credit", reason: "x" }),
    ).toEqual({ ok: false, error: "amount", accountId: "a1" })
  })
})

describe("searchOrders", () => {
  it("maps the repository rows to DTOs", async () => {
    const page = await searchOrders(fakeContainer(), {
      status: null,
      from: null,
      to: null,
      q: null,
      skip: 0,
      take: 50,
    })

    expect(page.total).toBe(1)
    expect(page.rows[0]).toEqual({
      id: "o1",
      token: "t1",
      user: { id: null, username: null, email: null },
      profile: { game: "mlbb", userId: "1", serverId: "2" },
      productName: "86",
      player: { userId: "1", serverId: "2" },
      price: money(1200, "USD"),
      discountValue: null,
      costValue: null,
      costUsdtValue: 1377,
      coinsCharged: null,
      status: "PAID",
      source: "STOREFRONT",
      checkout: null,
      checkoutId: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    })
  })
})

describe("readAdminStats", () => {
  it("reads P2P from the persisted last-known price without calling p2pRate.read", async () => {
    const fetchedAt = "2024-06-01T12:00:00.000Z"
    const readP2p = vi.fn(async () => {
      throw new Error("should not read")
    })
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 900000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      p2pRate: { read: readP2p },
      treasury: {
        snapshot: async () => ({ usdtValue: 700000, basisEgpValue: 0, wacEgpValue: 5100 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 10 },
      settings: {
        get: async (key: string) => (key === P2P_RATE_LAST_KEY ? JSON.stringify({ value: 52000, at: fetchedAt }) : null),
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })

    const stats = await readAdminStats(container)

    expect(stats.p2pEgpPerUsdtValue).toBe(52000)
    expect(readP2p).not.toHaveBeenCalled()
  })

  it("uses available USDT while keeping live balance displayed", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 900000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      p2pRate: {
        read: async () => ({
          egpPerUsdtValue: 52000,
          source: "binance-p2p",
          fetchedAt: "2024-06-01T12:00:00.000Z",
          stale: false,
        }),
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 700000, basisEgpValue: 0, wacEgpValue: 5100 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 10 },
      settings: { get: async () => "true", set: async () => {}, delete: async () => {}, all: async () => ({}) },
    })

    const stats = await readAdminStats(container)

    expect(stats.balanceUsdtValue).toBe(900000)
    expect(stats.p2pEgpPerUsdtValue).toBe(52000)
    expect(stats.wacEgpValue).toBe(5100)
    expect(stats.availableUsdtValue).toBe(699900)
    expect(stats.balanceError).toBe(false)
    expect(stats.updatedAt).toEqual(expect.any(String))
    expect(Number.isNaN(Date.parse(stats.updatedAt))).toBe(false)
  })

  it("live balance failure keeps display fields null/error but available USDT uses recorded funds", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => {
          throw new Error("offline")
        },
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      p2pRate: {
        read: async () => ({
          egpPerUsdtValue: 52000,
          source: "binance-p2p",
          fetchedAt: "2024-06-01T12:00:00.000Z",
          stale: false,
        }),
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 700000, basisEgpValue: 0, wacEgpValue: 5100 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 10 },
    })

    const stats = await readAdminStats(container)

    expect(stats.balanceUsdtValue).toBeNull()
    expect(stats.balanceError).toBe(true)
    expect(stats.availableUsdtValue).toBe(699900)
    expect(stats.p2pEgpPerUsdtValue).toBe(52000)
    expect(stats.wacEgpValue).toBe(5100)
  })

  it("p2p failure degrades to null without failing available USDT", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 900000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      p2pRate: {
        read: async () => {
          throw new Error("p2p down")
        },
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 700000, basisEgpValue: 0, wacEgpValue: 5100 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 0 },
      settings: { get: async () => "true", set: async () => {}, delete: async () => {}, all: async () => ({}) },
    })

    const stats = await readAdminStats(container)

    expect(stats.balanceUsdtValue).toBe(900000)
    expect(stats.p2pEgpPerUsdtValue).toBeNull()
    expect(stats.wacEgpValue).toBe(5100)
    expect(stats.availableUsdtValue).toBe(700000)
    expect(stats.balanceError).toBe(false)
  })

  it("treasury snapshot failure degrades to null", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 700000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      p2pRate: {
        read: async () => ({
          egpPerUsdtValue: 52000,
          source: "binance-p2p",
          fetchedAt: "2024-06-01T12:00:00.000Z",
          stale: false,
        }),
      },
      treasury: {
        snapshot: async () => { throw new Error("wac down") },
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 0 },
      settings: { get: async () => "true", set: async () => {}, delete: async () => {}, all: async () => ({}) },
    })

    const stats = await readAdminStats(container)

    expect(stats.balanceUsdtValue).toBe(700000)
    expect(stats.p2pEgpPerUsdtValue).toBe(52000)
    expect(stats.wacEgpValue).toBeNull()
    expect(stats.availableUsdtValue).toBeNull()
    expect(stats.balanceError).toBe(false)
  })
})

describe("listProducts", () => {
  it("maps products with available USDT and change/yesterday windows from tracking", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-11-13T12:00:00.000Z"))
    try {
      const readSeriesWindows = vi.fn(async () => [
        {
          seriesKey: "product-cost",
          subjectKey: "aff",
          windowStart: new Date("2026-11-11T12:00:00.000Z"),
          windowSeconds: 21600,
          minValue: 900,
          maxValue: 1100,
          avgValue: 1000,
          currentValue: 1000,
          sampleCount: 1,
          sampleWeight: 1,
          metadata: null,
          updatedAt: new Date("2026-11-11T12:05:00.000Z"),
        },
        {
          seriesKey: "product-cost",
          subjectKey: "aff",
          windowStart: new Date("2026-11-12T18:00:00.000Z"),
          windowSeconds: 21600,
          minValue: 1000,
          maxValue: 1200,
          avgValue: 1100,
          currentValue: 1100,
          sampleCount: 1,
          sampleWeight: 1,
          metadata: null,
          updatedAt: new Date("2026-11-12T18:05:00.000Z"),
        },
        {
          seriesKey: "product-cost",
          subjectKey: "aff",
          windowStart: new Date("2026-11-13T06:00:00.000Z"),
          windowSeconds: 21600,
          minValue: 1100,
          maxValue: 1300,
          avgValue: 1200,
          currentValue: 1200,
          sampleCount: 1,
          sampleWeight: 1,
          metadata: null,
          updatedAt: new Date("2026-11-13T06:05:00.000Z"),
        },
        {
          seriesKey: "product-cost",
          subjectKey: "short",
          windowStart: new Date("2026-11-13T06:00:00.000Z"),
          windowSeconds: 21600,
          minValue: 2500,
          maxValue: 2500,
          avgValue: 2500,
          currentValue: 2500,
          sampleCount: 1,
          sampleWeight: 1,
          metadata: null,
          updatedAt: new Date("2026-11-13T06:10:00.000Z"),
        },
      ])
      const result = await listProductsForManagement(
        fakeContainer({
          tracking: {
            getSeries: async () => null,
            listSeries: async () => [],
            updateSeries: async () => { throw new Error("unused") },
            recordSample: async () => { throw new Error("unused") },
            readWindows: async () => [],
            readSeriesWindows,
            latestWindow: async () => null,
          } as any,
          products: {
            listActive: async () => [],
            listAll: async () => [
              product({ id: "aff", distributorId: "d1", name: "affordable", cost: money(100, "USD"), game: "mlbb", active: true }),
              product({ id: "short", distributorId: "d2", name: "shortfall", cost: money(250, "USD"), game: "mlbb", active: true }),
              product({ id: "off", distributorId: "d3", name: "inactive", cost: money(50, "USD"), game: "mlbb", active: false, syncedAt: new Date("2026-11-10T00:00:00.000Z") }),
            ],
            findByIds: async () => [],
            upsertMany: async (products) => [...products],
            deactivateExcept: async () => 0,
            appendCostHistory: async () => {},
          },
          treasury: {
            snapshot: async () => ({ usdtValue: 1000, basisEgpValue: 0, wacEgpValue: 0 }),
            recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

            consumeForOrder: async () => { throw new Error("unused") },

          } as any,
        }),
      )

      expect(readSeriesWindows).toHaveBeenCalledWith({
        seriesKey: "product-cost",
        from: new Date("2026-11-11T12:00:00.000Z"),
        to: new Date("2026-11-13T12:00:00.000Z"),
      })

      expect(result.products).toEqual([
        expect.objectContaining({
          id: "aff",
          name: "affordable",
          cost: money(100, "USD"),
          active: true,
          syncedAt: null,
          buyable: true,
          fundingGapValue: 0,
          unavailableReason: null,
          costValue: 1200,
          sampledAt: "2026-11-13T06:05:00.000Z",
          change: { basis: "raw", percent: 909, deltaValue: 100},
          changeYesterday: { basis: "raw", percent: 909, deltaValue: 100},
        }),
        expect.objectContaining({
          id: "short",
          name: "shortfall",
          cost: money(250, "USD"),
          active: true,
          syncedAt: null,
          buyable: false,
          fundingGapValue: 150,
          unavailableReason: "insufficient_funds",
          costValue: 2500,
          sampledAt: "2026-11-13T06:10:00.000Z",
          change: null,
          changeYesterday: null,
        }),
        expect.objectContaining({
          id: "off",
          name: "inactive",
          cost: money(50, "USD"),
          active: false,
          syncedAt: "2026-11-10T00:00:00.000Z",
          buyable: false,
          fundingGapValue: 0,
          unavailableReason: "inactive",
          costValue: 500,
          sampledAt: "2026-11-10T00:00:00.000Z",
          change: null,
          changeYesterday: null,
        }),
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it("maps products with available USDT: affordable, shortfall gap, inactive, unknown snapshot (legacy buyability)", async () => {
    const result = await listProductsForManagement(
      fakeContainer({
        products: {
          listActive: async () => [],
          listAll: async () => [
            product({ id: "aff", distributorId: "d1", name: "affordable", cost: money(100, "USD"), game: "mlbb", active: true }),
            product({ id: "short", distributorId: "d2", name: "shortfall", cost: money(250, "USD"), game: "mlbb", active: true }),
            product({ id: "off", distributorId: "d3", name: "inactive", cost: money(50, "USD"), game: "mlbb", active: false }),
          ],
          findByIds: async () => [],
          upsertMany: async (products: readonly import("@/catalogue").Product[]) => [...products],
          deactivateExcept: async () => 0,
          appendCostHistory: async () => {},
        },
        treasury: {
          snapshot: async () => ({ usdtValue: 1000, basisEgpValue: 0, wacEgpValue: 0 }),
          recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

          consumeForOrder: async () => { throw new Error("unused") },
        } as any,
      }),
    )

    expect(result.products).toEqual([
      expect.objectContaining({
        id: "aff",
        name: "affordable",
        cost: money(100, "USD"),
        active: true,
        syncedAt: null,
        buyable: true,
        fundingGapValue: 0,
        unavailableReason: null,
      }),
      expect.objectContaining({
        id: "short",
        name: "shortfall",
        cost: money(250, "USD"),
        active: true,
        syncedAt: null,
        buyable: false,
        fundingGapValue: 150,
        unavailableReason: "insufficient_funds",
      }),
      expect.objectContaining({
        id: "off",
        name: "inactive",
        cost: money(50, "USD"),
        active: false,
        syncedAt: null,
        buyable: false,
        fundingGapValue: 0,
        unavailableReason: "inactive",
      }),
    ])
  })

  it("marks all products unknown when treasury snapshot is unavailable", async () => {
    const result = await listProductsForManagement(
      fakeContainer({
        products: {
          listActive: async () => [],
          listAll: async () => [
            product({ id: "p1", distributorId: "d1", name: "cheap", cost: money(50, "USD"), game: "mlbb", active: true }),
          ],
          findByIds: async () => [],
          upsertMany: async (products: readonly import("@/catalogue").Product[]) => [...products],
          deactivateExcept: async () => 0,
          appendCostHistory: async () => {},
        },
        treasury: {
          snapshot: async () => { throw new Error("offline") },
          recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

          consumeForOrder: async () => { throw new Error("unused") },
        } as any,
      }),
    )

    expect(result.products).toEqual([
      expect.objectContaining({
        id: "p1",
        name: "cheap",
        cost: money(50, "USD"),
        active: true,
        syncedAt: null,
        buyable: false,
        fundingGapValue: 0,
        unavailableReason: "unknown_balance",
      }),
    ])
  })

  it("reduces management products sellable amount by per-product reserve bucket total", async () => {
    const result = await listProductsForManagement(
      fakeContainer({
        products: {
          listActive: async () => [],
          listAll: async () => [
            product({ id: "aff", distributorId: "d1", name: "affordable", cost: money(100, "USD"), game: "mlbb", active: true }),
            product({ id: "short", distributorId: "d2", name: "shortfall", cost: money(250, "USD"), game: "mlbb", active: true }),
          ],
          findByIds: async () => [],
          upsertMany: async (products) => [...products],
          deactivateExcept: async () => 0,
          appendCostHistory: async () => {},
        },
        treasury: {
          snapshot: async () => ({ usdtValue: 1000, basisEgpValue: 0, wacEgpValue: 0 }),
          recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
          consumeForOrder: async () => { throw new Error("unused") },
        } as any,
        productReserves: { totalBalance: async () => 920 } as any,
      }),
    )

    expect(result.products).toEqual([
      expect.objectContaining({ id: "aff", buyable: false, fundingGapValue: 92, unavailableReason: "insufficient_funds" }),
      expect.objectContaining({ id: "short", buyable: false, fundingGapValue: 242, unavailableReason: "insufficient_funds" }),
    ])
  })

  it("treats negative available USDT as zero buyable funds", () => {
    const p = product({ id: "p1", distributorId: "d1", name: "cheap", cost: money(50, "USD"), game: "mlbb", active: true })
    const dto = presentAdminProduct(p, -135)

    expect(dto.buyable).toBe(false)
    expect(dto.unavailableReason).toBe("insufficient_funds")
  })
})

describe("readDashboard", () => {
  it("computes the live balance display and uses available USDT", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 1000000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 700000, basisEgpValue: 0, wacEgpValue: 0 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 10 },
    })

    const dashboard = await readDashboard(container)

    expect(dashboard.balance).toEqual({ usdValue: 1000000, egpValue: 4850000 })
    expect(dashboard.balanceError).toBe(false)
    expect(dashboard.unfulfillableCount).toBe(1)
    expect(dashboard.showWarning).toBe(false)
    expect(dashboard.treasury.availableUsdtValue).toBe(699900)
    expect(dashboard.treasury.recordedUsdtValue).toBe(700000)
    expect(dashboard.treasury.freeUsdtValue).toBe(300000)
    expect(dashboard.pricing.baseMarkupPercent).toBe(2000)
    expect(dashboard.pricing.vipCurve).toEqual([
      { coins: 0, percent: 2000 },
      { coins: 1000, percent: 1500 },
      { coins: 5000, percent: 1000 },
    ])
  })

  it("reports a balance read failure", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => {
          throw new Error("offline")
        },
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
    })

    const dashboard = await readDashboard(container)
    expect(dashboard.balance).toBeNull()
    expect(dashboard.balanceError).toBe(true)
    expect(dashboard.balanceAt).toBeNull()
    expect(dashboard.treasury.recordedUsdtValue).toBe(0)
    expect(dashboard.treasury.freeUsdtValue).toBe(0)
    expect(dashboard.treasury.availableUsdtValue).toBe(0)
  })

  it("uses available USDT even when live balance fetch fails", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => {
          throw new Error("offline")
        },
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 40000, basisEgpValue: 0, wacEgpValue: 0 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 50 },
    })

    const dashboard = await readDashboard(container)

    expect(dashboard.balance).toBeNull()
    expect(dashboard.balanceError).toBe(true)
    expect(dashboard.treasury.availableUsdtValue).toBe(39500)
    expect(dashboard.treasury.availableCoins).toBe(3950)
    expect(dashboard.treasury.recordedUsdtValue).toBe(40000)
    expect(dashboard.treasury.freeUsdtValue).toBe(0)
  })

  it("pending does not affect free or available in the dashboard", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 1000000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 700000, basisEgpValue: 0, wacEgpValue: 0 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
    })

    const dashboard = await readDashboard(container)
    expect(dashboard.treasury.recordedUsdtValue).toBe(700000)
    expect(dashboard.treasury.freeUsdtValue).toBe(300000)
    expect(dashboard.treasury.availableUsdtValue).toBe(700000)
  })

  it("reduces dashboard available USDT by per-product reserve bucket total", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 1000000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 700000, basisEgpValue: 0, wacEgpValue: 0 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 10 },
      productReserves: { totalBalance: async () => 50000 } as any,
    })

    const dashboard = await readDashboard(container)
    expect(dashboard.treasury.availableUsdtValue).toBe(649900)
  })

  it("reads persisted P2P for the dashboard without calling p2pRate.read or appending history", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2024-06-01T12:00:00.000Z"))
    try {
      const fetchedAt = "2024-06-01T11:59:00.000Z"
      const readP2p = vi.fn(async () => {
        throw new Error("should not read")
      })
      const container = fakeContainer({
        p2pRate: { read: readP2p },
        settings: {
          get: async (key: string) => {
            if (key === P2P_RATE_LAST_KEY) return JSON.stringify({ value: 52000, at: fetchedAt })
            return null
          },
          set: async () => {},
          delete: async () => {},
          all: async () => ({}),
        },
        tracking: {
          getSeries: async () => null,
          listSeries: async () => [],
          updateSeries: async () => { throw new Error("unused") },
          recordSample: async () => { throw new Error("unused") },
          latestWindow: async () => null,
          readSeriesWindows: async () => [
            { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-06-01T11:00:00.000Z"), windowSeconds: 3600, minValue: 48000, maxValue: 54000, avgValue: 50700, currentValue: 52000, sampleCount: 1, sampleWeight: 10, metadata: { offerCount: 10, priceSumValue: 507000 }, updatedAt: new Date("2024-06-01T11:59:00.000Z") },
          ],
        } as any,
      })

      const dashboard = await readDashboard(container)
      expect(dashboard.p2p).toEqual({
        egpPerUsdtValue: 52000,
        source: "binance-p2p",
        fetchedAt,
        stale: false,
        bankTransferEgpPerUsdtValue: null,
        vodafoneEgpPerUsdtValue: null,
        range: {
          minEgpPerUsdtValue: 48000,
          avgEgpPerUsdtValue: 50700,
          maxEgpPerUsdtValue: 54000,
          adCount: 10,
          stdDevEgpPerUsdtValue: null,
          outlierCount: 0,
        },
      })
      expect(readP2p).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it("marks persisted P2P stale when last-known is older than 2x the sync interval", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2024-06-01T12:00:00.000Z"))
    try {
      const container = fakeContainer({
        p2pRate: {
          read: vi.fn(async () => {
            throw new Error("should not read")
          }),
        },
        settings: {
          get: async (key: string) => {
            if (key === P2P_RATE_LAST_KEY) return JSON.stringify({ value: 52000, at: "2024-06-01T11:48:00.000Z" })
            if (key === "rate:usdt:p2p:sync_interval_seconds") return "300"
            return null
          },
          set: async () => {},
          delete: async () => {},
          all: async () => ({}),
        },
      })

      const dashboard = await readDashboard(container)
      expect(dashboard.p2p?.stale).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it("maps per-method P2P fields from the rate reader", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2024-06-01T12:00:00.000Z"))
    try {
      const fetchedAt = "2024-06-01T11:59:00.000Z"
      const container = fakeContainer({
        p2pRate: {
          read: async () => ({
            egpPerUsdtValue: 52000,
            source: "binance-p2p",
            fetchedAt,
            stale: false,
            bankTransferEgpPerUsdtValue: 5200,
            vodafoneEgpPerUsdtValue: 4900,
            range: { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000, adCount: 10 },
          }),
        },
        tracking: {
          getSeries: async () => null,
          listSeries: async () => [],
          updateSeries: async () => { throw new Error("unused") },
          recordSample: async () => { throw new Error("unused") },
          latestWindow: async () => null,
          readSeriesWindows: async () => [
            { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-06-01T11:00:00.000Z"), windowSeconds: 3600, minValue: 48000, maxValue: 54000, avgValue: 50700, currentValue: 52000, sampleCount: 1, sampleWeight: 10, metadata: { offerCount: 10, priceSumValue: 507000 }, updatedAt: new Date(fetchedAt) },
          ],
        } as any,
      })

      const dashboard = await readDashboard(container)
      expect(dashboard.p2p).toEqual({
        egpPerUsdtValue: 52000,
        source: "binance-p2p",
        fetchedAt,
        stale: false,
        bankTransferEgpPerUsdtValue: 5200,
        vodafoneEgpPerUsdtValue: 4900,
        range: {
          minEgpPerUsdtValue: 48000,
          avgEgpPerUsdtValue: 50700,
          maxEgpPerUsdtValue: 54000,
          adCount: 10,
          stdDevEgpPerUsdtValue: null,
          outlierCount: 0,
        },
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it("dashboard p2p.range aggregates the configured window, not the single quote", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2024-06-01T12:00:00.000Z"))
    try {
      const fetchedAt = "2024-06-01T12:00:00.000Z"
      const windows48 = [
        { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-05-31T00:00:00.000Z"), windowSeconds: 3600, minValue: 48000, maxValue: 50000, avgValue: 49000, currentValue: 50000, sampleCount: 1, sampleWeight: 2, metadata: { offerCount: 2, priceSumValue: 98000 }, updatedAt: new Date(fetchedAt) },
        { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-06-01T11:00:00.000Z"), windowSeconds: 3600, minValue: 49000, maxValue: 53000, avgValue: 50000, currentValue: 52000, sampleCount: 1, sampleWeight: 2, metadata: { offerCount: 2, priceSumValue: 100000 }, updatedAt: new Date(fetchedAt) },
      ]
      const container = fakeContainer({
        p2pRate: {
          read: async () => ({
            egpPerUsdtValue: 52000,
            source: "binance-p2p" as const,
            fetchedAt,
            stale: false,
            bankTransferEgpPerUsdtValue: 5200,
            vodafoneEgpPerUsdtValue: 5100,
            range: { minEgpPerUsdtValue: 4900, avgEgpPerUsdtValue: 5000, maxEgpPerUsdtValue: 53000, adCount: 2 },
          }),
        },
        settings: {
          get: async (key: string) => {
            if (key === "rate:usdt:p2p:window_hours") return "48"
            return null
          },
          set: async () => {},
          delete: async () => {},
          all: async () => ({}),
        },
        tracking: {
          getSeries: async () => null,
          listSeries: async () => [],
          updateSeries: async () => { throw new Error("unused") },
          recordSample: async () => { throw new Error("unused") },
          latestWindow: async () => null,
          readSeriesWindows: async () => windows48,
        } as any,
      })
      const dashboard = await readDashboard(container)
      // window 48h: min 4800, max 5300, count 4, sum 19800, avg 4950
      expect(dashboard.p2p?.range).toEqual({
        minEgpPerUsdtValue: 48000,
        avgEgpPerUsdtValue: 49500,
        maxEgpPerUsdtValue: 53000,
        adCount: 4,
        stdDevEgpPerUsdtValue: null,
        outlierCount: 0,
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it("dashboard uses tracking windows for P2P history and range in fallback branch without writing history settings", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2024-06-01T12:00:00.000Z"))
    try {
      const store: Record<string, string> = {}
      const set = vi.fn(async (key: string, value: string) => { store[key] = value })
      const fetchedAt = "2024-06-01T12:00:00.000Z"
      const container = fakeContainer({
        p2pRate: {
          read: async () => ({
            egpPerUsdtValue: 52000,
            source: "binance-p2p" as const,
            fetchedAt,
            stale: false,
            bankTransferEgpPerUsdtValue: 5200,
            vodafoneEgpPerUsdtValue: 4900,
            range: { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000, adCount: 10, priceSumValue: 507000, stdDevEgpPerUsdtValue: 1900, outlierCount: 2 },
          }),
        },
        settings: {
          get: async (key: string) => (key in store ? store[key] : null),
          set,
          delete: async (key: string) => { delete store[key] },
          all: async () => ({ ...store }),
        },
        tracking: {
          getSeries: async () => null,
          listSeries: async () => [],
          updateSeries: async () => { throw new Error("unused") },
          recordSample: async () => { throw new Error("unused") },
          latestWindow: async () => null,
          readSeriesWindows: async () => [
            { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-06-01T12:00:00.000Z"), windowSeconds: 3600, minValue: 48000, maxValue: 54000, avgValue: 50700, currentValue: 52000, sampleCount: 1, sampleWeight: 10, metadata: { offerCount: 10, priceSumValue: 507000, stdDevEgpPerUsdtValue: 1900, outlierCount: 2 }, updatedAt: new Date(fetchedAt) },
          ],
        } as any,
      })
      const dashboard = await readDashboard(container)
      expect(dashboard.history.p2p).toEqual([
        { day: "2024-06-01", hour: "2024-06-01T12:00:00.000Z", egpPerUsdtValue: 52000, minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000 },
      ])
      expect(dashboard.p2p?.range).toEqual({
        minEgpPerUsdtValue: 48000,
        avgEgpPerUsdtValue: 50700,
        maxEgpPerUsdtValue: 54000,
        adCount: 10,
        stdDevEgpPerUsdtValue: 1900,
        outlierCount: 2,
      })
      expect(set).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it("reads dashboard P2P from readP2pLatestRate branch using tracking windows for range", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2024-06-01T12:00:00.000Z"))
    try {
      const fetchedAt = "2024-06-01T11:50:00.000Z"
      const container = fakeContainer({
        p2pRate: { read: vi.fn(async () => { throw new Error("should not read") }) },
        settings: {
          get: async (key: string) => {
            if (key === P2P_RATE_LAST_KEY) return JSON.stringify({ value: 51000, at: fetchedAt })
            if (key === "rate:usdt:p2p:sync_interval_seconds") return "300"
            return null
          },
          set: async () => {},
          delete: async () => {},
          all: async () => ({}),
        },
        tracking: {
          getSeries: async () => null,
          listSeries: async () => [],
          updateSeries: async () => { throw new Error("unused") },
          recordSample: async () => { throw new Error("unused") },
          latestWindow: async () => null,
          readSeriesWindows: async () => [
            { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-06-01T11:00:00.000Z"), windowSeconds: 3600, minValue: 50000, maxValue: 52000, avgValue: 51000, currentValue: 51500, sampleCount: 1, sampleWeight: 5, metadata: { offerCount: 5, priceSumValue: 255000, outlierCount: 1 }, updatedAt: new Date(fetchedAt) },
          ],
        } as any,
      })
      const dashboard = await readDashboard(container)
      expect(dashboard.p2p).toEqual({
        egpPerUsdtValue: 51000,
        source: "binance-p2p",
        fetchedAt,
        stale: false,
        bankTransferEgpPerUsdtValue: null,
        vodafoneEgpPerUsdtValue: null,
        range: {
          minEgpPerUsdtValue: 50000,
          avgEgpPerUsdtValue: 51000,
          maxEgpPerUsdtValue: 52000,
          adCount: 5,
          stdDevEgpPerUsdtValue: null,
          outlierCount: 1,
        },
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it("dashboard exposes p2pSettings with defaults and configured values", async () => {
    const defaults = await readDashboard(fakeContainer())
    expect(defaults.p2pSettings).toEqual({
      windowHours: 24,
      minWindowHours: 1,
      maxWindowHours: 720,
      syncIntervalSeconds: 300,
      minSyncIntervalSeconds: 300,
      maxSyncIntervalSeconds: 10_800,
      recommendedSyncIntervalSeconds: 300,
      outlierSigma: 2,
      minOutlierSigma: 1,
      maxOutlierSigma: 5,
    })

    const configured = await readDashboard(
      fakeContainer({
        settings: {
          get: async (key: string) => {
            if (key === "rate:usdt:p2p:window_hours") return "168"
            if (key === "rate:usdt:p2p:sync_interval_seconds") return "600"
            if (key === "p2p:outlier_sigma") return "4"
            return null
          },
          set: async () => {},
          delete: async () => {},
          all: async () => ({}),
        },
      }),
    )
    expect(configured.p2pSettings).toEqual({
      windowHours: 168,
      minWindowHours: 1,
      maxWindowHours: 720,
      syncIntervalSeconds: 600,
      minSyncIntervalSeconds: 300,
      maxSyncIntervalSeconds: 10_800,
      recommendedSyncIntervalSeconds: 300,
      outlierSigma: 4,
      minOutlierSigma: 1,
      maxOutlierSigma: 5,
    })
  })

  it("maps treasury coin index and average coin funding cost fields", async () => {
    const container = fakeContainer({
      deposits: {
        append: async () => {},
        list: async () => [],
        listByClient: async () => [],
        listRecent: async () => [],
        listSince: async () => [],
        coinWacEgpValue: async () => 1234,
      },
    })
    const dashboard = await readDashboard(container)
    expect(dashboard.treasury.averageCoinFundingCostEgpValue).toBe(1234)
    expect(dashboard.treasury.coinIndex).toBe(1)
    expect(dashboard.treasury.coinValueUsdValue).toBe(1)
    expect(dashboard.treasury.coinIndexCapPercent).toBe(500)
    expect(dashboard.treasury.coinIndexUpdatedAt).toBeNull()
    expect(dashboard.treasury.coinIndexLastMovePercent).toBeNull()
    expect(dashboard.treasury.coinIndexCapped).toBe(false)
  })

  it("maps coin index last move and capped from coin:index_last_run", async () => {
    const container = fakeContainer({
      settings: {
        get: async (key: string) =>
          key === "coin:index_last_run"
            ? JSON.stringify({
                fromIndexMicro: 1_000_000,
                toIndexMicro: 1_050_000,
                meanRatioPercent: 10_500,
                capped: true,
                products: 3,
                at: "2024-06-01T00:00:00.000Z",
              })
            : null,
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })
    const dashboard = await readDashboard(container)
    expect(dashboard.treasury.coinIndexLastMovePercent).toBe(500)
    expect(dashboard.treasury.coinIndexCapped).toBe(true)
  })

  it("returns history.p2p and history.wac from fakes", async () => {
    const container = fakeContainer({
      settings: {
        get: async () => null,
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
      tracking: {
        getSeries: async () => null,
        listSeries: async () => [],
        updateSeries: async () => { throw new Error("unused") },
        recordSample: async () => { throw new Error("unused") },
        latestWindow: async () => null,
        readSeriesWindows: async () => [
          { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-06-01T00:00:00.000Z"), windowSeconds: 3600, minValue: 48750, maxValue: 48750, avgValue: 48750, currentValue: 48750, sampleCount: 1, sampleWeight: 1, metadata: null, updatedAt: new Date("2024-06-01T00:00:00.000Z") },
        ],
      } as any,
      orderReport: {
        summarySince: async () => ({ deliveredCount: 0, revenueUsdValue: 0, marginUsdValue: 0 }),
        dailySeriesSince: async () => [],
        wacSeriesSince: async () => [{ day: "2024-06-01", wacEgpValue: 5000 }],
        clientSummarySince: async () => [],
        productDailyMarginsSince: async () => [],
      },
    })
    const dashboard = await readDashboard(container)
    expect(dashboard.history.p2p).toEqual([{ day: "2024-06-01", hour: "2024-06-01T00:00:00.000Z", egpPerUsdtValue: 48750, minEgpPerUsdtValue: 48750, avgEgpPerUsdtValue: 48750, maxEgpPerUsdtValue: 48750 }])
    expect(dashboard.history.wac).toEqual([{ day: "2024-06-01", wacEgpValue: 5000 }])
  })

  it("returns history.p2p range through to the dashboard", async () => {
    const container = fakeContainer({
      settings: {
        get: async () => null,
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
      tracking: {
        getSeries: async () => null,
        listSeries: async () => [],
        updateSeries: async () => { throw new Error("unused") },
        recordSample: async () => { throw new Error("unused") },
        latestWindow: async () => null,
        readSeriesWindows: async () => [
          { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-06-01T00:00:00.000Z"), windowSeconds: 3600, minValue: 48000, maxValue: 54000, avgValue: 50700, currentValue: 52000, sampleCount: 1, sampleWeight: 1, metadata: null, updatedAt: new Date("2024-06-01T00:00:00.000Z") },
          { seriesKey: "p2p:usdt", subjectKey: "", windowStart: new Date("2024-06-02T00:00:00.000Z"), windowSeconds: 3600, minValue: 48750, maxValue: 48750, avgValue: 48750, currentValue: 48750, sampleCount: 1, sampleWeight: 1, metadata: null, updatedAt: new Date("2024-06-02T00:00:00.000Z") },
        ],
      } as any,
      orderReport: {
        summarySince: async () => ({ deliveredCount: 0, revenueUsdValue: 0, marginUsdValue: 0 }),
        dailySeriesSince: async () => [],
        wacSeriesSince: async () => [],
        clientSummarySince: async () => [],
        productDailyMarginsSince: async () => [],
      },
    })
    const dashboard = await readDashboard(container)
    expect(dashboard.history.p2p).toEqual([
      { day: "2024-06-01", hour: "2024-06-01T00:00:00.000Z", egpPerUsdtValue: 52000, minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000 },
      { day: "2024-06-02", hour: "2024-06-02T00:00:00.000Z", egpPerUsdtValue: 48750, minEgpPerUsdtValue: 48750, avgEgpPerUsdtValue: 48750, maxEgpPerUsdtValue: 48750 },
    ])
  })

  it("summary.series spans 90 days", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2024-06-30T12:00:00.000Z"))
    try {
      const container = fakeContainer()
      const dashboard = await readDashboard(container)
      expect(dashboard.summary.series).toHaveLength(90)
      expect(dashboard.summary.series[0].day).toBe("2024-04-02")
      expect(dashboard.summary.series[89].day).toBe("2024-06-30")
    } finally {
      vi.useRealTimers()
    }
  })

  it("returns productWeeklyMargins rolled up from daily margins in the same window", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2024-06-30T12:00:00.000Z"))
    try {
      const productDailyMarginsSince = vi.fn(async () => [
        { productId: "p1", productName: "Product 1", day: "2024-06-03", marginUsdValue: 100 }, // Mon
        { productId: "p1", productName: "Product 1", day: "2024-06-05", marginUsdValue: 50 },  // Wed same week
        { productId: "p2", productName: "Product 2", day: "2024-06-04", marginUsdValue: 25 },  // Tue same week
        { productId: "p1", productName: "Product 1", day: "2024-06-10", marginUsdValue: 70 },  // next week Mon
      ])
      const container = fakeContainer({
        orderReport: {
          summarySince: async () => ({ deliveredCount: 0, revenueUsdValue: 0, marginUsdValue: 0 }),
          dailySeriesSince: async () => [],
          wacSeriesSince: async () => [],
          clientSummarySince: async () => [],
          productDailyMarginsSince,
        },
      })
      const dashboard = await readDashboard(container)

      expect(productDailyMarginsSince).toHaveBeenCalledWith("2024-04-02T12:00:00.000Z")
      expect(dashboard.productWeeklyMargins).toEqual([
        { productId: "p1", productName: "Product 1", weekStart: "2024-06-03", marginUsdValue: 150 },
        { productId: "p2", productName: "Product 2", weekStart: "2024-06-03", marginUsdValue: 25 },
        { productId: "p1", productName: "Product 1", weekStart: "2024-06-10", marginUsdValue: 70 },
      ])
      // existing fields unchanged
      expect(dashboard.summary.series).toHaveLength(90)
      expect(dashboard.summary.tradingMargin).toEqual({ sevenDaysValue: 0, thirtyDaysValue: 0 })
    } finally {
      vi.useRealTimers()
    }
  })

  it("returns empty productWeeklyMargins when there are no daily margins", async () => {
    const container = fakeContainer()
    const dashboard = await readDashboard(container)
    expect(dashboard.productWeeklyMargins).toEqual([])
  })

  it("computes projections with known sums", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 700000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 700000, basisEgpValue: 0, wacEgpValue: 0 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),

        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 10 },
      consumptions: {
        append: async () => {},
        totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
        findByOrder: async () => null,
        sumUsdtSince: async () => 14000,
        listRecent: async () => [],
      },
      orders: {
        listRecent: async () => [placed],
        search: async () => ({ rows: [placed], total: 1 }),
        save: async () => {},
        findById: async () => placed,
        findByToken: async () => placed,
        update: async () => {},
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        listFailedUnrefundedCoinOrders: async () => [],
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        sumCoinsChargedSince: async () => 70,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
      },
      p2pRate: {
        read: async () => ({
          egpPerUsdtValue: 52000,
          source: "binance-p2p",
          fetchedAt: "2024-06-01T12:00:00.000Z",
          stale: false,
          bankTransferEgpPerUsdtValue: 5200,
          vodafoneEgpPerUsdtValue: 4900,
        }),
      },
      settings: { get: async () => "true", set: async () => {}, delete: async () => {}, all: async () => ({}) },
    })
    const dashboard = await readDashboard(container)
    // available = 699900 milli; avgDailyConsumption = 14000/7 = 2000 milli; runway = floor(699900/2000)=349
    expect(dashboard.projections.treasuryRunwayDays).toBe(349)
    // availableCoins = 69990; avgDailyCoins = 70/7 = 10; runway = floor(69990/10)=6999
    expect(dashboard.projections.coinRunwayDays).toBe(6999)
    // availableUsdtEgpValue = floor((699900 * 52000) / 1000) = 36394800 (milli-EGP)
    expect(dashboard.projections.availableUsdtEgpValue).toBe(36394800)
  })

  it("projections when balance fails: availableUsdtEgpValue null, availableCoins 0", async () => {
    const container = fakeContainer({
      distributor: {
        getBalance: async () => {
          throw new Error("offline")
        },
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      coinSupply: { totalCoins: async () => 50 },
      consumptions: {
        append: async () => {},
        totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
        findByOrder: async () => null,
        sumUsdtSince: async () => 700,
        listRecent: async () => [],
      },
      orders: {
        listRecent: async () => [placed],
        search: async () => ({ rows: [placed], total: 1 }),
        save: async () => {},
        findById: async () => placed,
        findByToken: async () => placed,
        update: async () => {},
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        listFailedUnrefundedCoinOrders: async () => [],
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        sumCoinsChargedSince: async () => 70,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
      },
      p2pRate: {
        read: async () => ({
          egpPerUsdtValue: 52000,
          source: "binance-p2p",
          fetchedAt: "2024-06-01T12:00:00.000Z",
          stale: false,
        }),
      },
      settings: { get: async () => "true", set: async () => {}, delete: async () => {}, all: async () => ({}) },
    })
    const dashboard = await readDashboard(container)
    expect(dashboard.projections.availableUsdtEgpValue).toBeNull()
    expect(dashboard.treasury.availableCoins).toBe(0)
  })
})

describe("users", () => {
  it("lists accounts", async () => {
    const container = fakeContainer({
      accounts: {
        list: async () => ({
          rows: [{ id: "a1", clientId: "c1", username: "user1", email: "a@b.c", coinBalance: 5, createdAt: "2026" }],
          total: 1,
        }),
        findById: async () => null,
        findByEmail: async () => null,
        create: async () => ({ id: "", clientId: "", email: "", username: "", avatar: null, passwordHash: "" }),
        listPreferences: async () => ({}),
        setPreference: async () => {},
        updateUsername: async () => {},
        updateAvatar: async () => {},
      },
    })

    const page = await listUsers(container, 0, 20)
    expect(page.rows[0].email).toBe("a@b.c")
    expect(page.rows[0].username).toBe("user1")
    expect(page.rows[0].coinBalance).toBe(5)
    expect("clientType" in page.rows[0]).toBe(false)
  })

  it("reads a user with wallet, entries, and base VIP fields", async () => {
    const placedWithAccount = order({
      id: "o1",
      token: "t1",
      profileId: "p1",
      client: client("c1"),
      clientAccount: { id: "a1", username: "u1", email: "a@b.c" },
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(1000, "USD"), game: "mlbb" }),
      player: player("1", "2"),
      price: money(1200, "USD"),
      status: "PAID",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      markupPercent: 0,
    })
    const listByClient = vi.fn(async () => [
      {
        id: "gp1",
        clientId: "c1",
        accountId: "a1",
        userId: "123",
        serverId: "45",
        game: "mlbb",
        playerName: "PlayerOne",
        createdAt: "2026-01-02T00:00:00.000Z",
      },
    ])
    const container = fakeContainer({
      accounts: {
        list: async () => ({ rows: [], total: 0 }),
        findById: async () => ({ id: "a1", clientId: "c1", email: "a@b.c", username: "u1", avatar: null, passwordHash: "" }),
        findByEmail: async () => null,
        create: async () => ({ id: "", clientId: "", email: "", username: "", avatar: null, passwordHash: "" }),
        listPreferences: async () => ({}),
        setPreference: async () => {},
        updateUsername: async () => {},
        updateAvatar: async () => {},
      },
      wallets: {
        credit: async () => ({ clientId: "c1", coinBalance: 0 }),
        debit: async () => true,
        getOrCreate: async () => ({ clientId: "c1", coinBalance: 42 }),
        listEntries: async () => [{ id: "e1", amount: 2, reason: "gift", reference: null, createdAt: "2026" }],
        findEntryByReference: async () => null,
        reverseDebit: async () => {},
        debitOnce: async () => "debited" as const,
        creditOnce: async () => "credited" as const,
      },
      activity: { sumQualifiedVolumeSince: async (clientId: string) => (clientId === "c1" ? 1200 : 0) },
      gamingProfiles: {
        listByAccount: async () => [],
        findByClientAndPlayer: async () => null,
        listByClient,
        add: async (input: any) => input as any,
        remove: async () => {},
      },
      orders: {
        listRecent: async () => [placedWithAccount],
        search: async () => ({ rows: [placedWithAccount], total: 1 }),
        save: async () => {},
        findById: async () => placedWithAccount,
        findByToken: async () => placedWithAccount,
        update: async () => {},
        listByClient: async () => [placedWithAccount],
        countByClient: async () => 1,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 1, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
        listFailedUnrefundedCoinOrders: async () => [],
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
      },
    })

    const user = await readUser(container, "a1")
    expect(user?.account.email).toBe("a@b.c")
    expect(user?.account.username).toBe("u1")
    expect("clientType" in (user ?? {})).toBe(false)
    expect(user?.wallet.coinBalance).toBe(42)
    expect(user?.entries[0].createdAt).toBe("2026")
    expect(user?.coinsConsumed30d).toBe(1200)
    expect(user?.markupPercent).toBe(
      resolveMarkupPercent(levelsToCurve(defaultLevelsFor(2000)), 1200),
    )
    expect(user?.nextBreakpoint).toEqual({ coins: 5000, percent: 1000 })
    expect(user?.override).toBeNull()
    expect(user?.orders).toEqual([
      {
        token: "t1",
        status: "PAID",
        productName: "86",
        game: "mlbb",
        userId: "1",
        serverId: "2",
        price: money(1200, "USD"),
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ])
    expect(user?.profiles).toEqual([
      {
        id: "gp1",
        game: "mlbb",
        userId: "123",
        serverId: "45",
        playerName: "PlayerOne",
        createdAt: "2026-01-02T00:00:00.000Z",
      },
    ])
    expect(listByClient).toHaveBeenCalledWith("c1")
  })

  it("reads VIP fields from the MLBB curve", async () => {
    const curve = JSON.stringify({
      breakpoints: [
        { coins: 0, percent: 2000 },
        { coins: 10000, percent: 1000 },
      ],
    })
    const container = fakeContainer({
      accounts: {
        list: async () => ({ rows: [], total: 0 }),
        findById: async () => ({ id: "a1", clientId: "c1", email: "a@b.c", username: "u1", avatar: null, passwordHash: "" }),
        findByEmail: async () => null,
        create: async () => ({ id: "", clientId: "", email: "", username: "", avatar: null, passwordHash: "" }),
        listPreferences: async () => ({}),
        setPreference: async () => {},
        updateUsername: async () => {},
        updateAvatar: async () => {},
      },
      activity: { sumQualifiedVolumeSince: async () => 5000 },
      gamingProfiles: {
        listByAccount: async () => [],
        findByClientAndPlayer: async () => null,
        listByClient: async () => [],
        add: async (input: any) => input as any,
        remove: async () => {},
      },
      orders: {
        listRecent: async () => [placed],
        search: async () => ({ rows: [placed], total: 1 }),
        save: async () => {},
        findById: async () => placed,
        findByToken: async () => placed,
        update: async () => {},
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), listFailedUnrefundedCoinOrders: async () => [],
      },
      settings: {
        get: async (key: string) => (key === "markup:vip:mlbb" ? curve : null),
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })

    const user = await readUser(container, "a1")
    expect(user?.coinsConsumed30d).toBe(5000)
    expect(user?.markupPercent).toBe(1500)
    expect(user?.nextBreakpoint).toEqual({ coins: 10000, percent: 1000 })
    expect(user?.override).toBeNull()
    expect(user?.profiles).toEqual([])
  })

  it("reads an active markup override", async () => {
    const curve = JSON.stringify({
      breakpoints: [
        { coins: 0, percent: 2000 },
        { coins: 10000, percent: 1000 },
      ],
    })
    const override = JSON.stringify({ percent: 700, note: "VIP", updatedAt: "2026-01-02T00:00:00.000Z" })
    const container = fakeContainer({
      accounts: {
        list: async () => ({ rows: [], total: 0 }),
        findById: async () => ({ id: "a1", clientId: "c1", email: "a@b.c", username: "u1", avatar: null, passwordHash: "" }),
        findByEmail: async () => null,
        create: async () => ({ id: "", clientId: "", email: "", username: "", avatar: null, passwordHash: "" }),
        listPreferences: async () => ({}),
        setPreference: async () => {},
        updateUsername: async () => {},
        updateAvatar: async () => {},
      },
      activity: { sumQualifiedVolumeSince: async () => 5000 },
      gamingProfiles: {
        listByAccount: async () => [],
        findByClientAndPlayer: async () => null,
        listByClient: async () => [],
        add: async (input: any) => input as any,
        remove: async () => {},
      },
      orders: {
        listRecent: async () => [placed],
        search: async () => ({ rows: [placed], total: 1 }),
        save: async () => {},
        findById: async () => placed,
        findByToken: async () => placed,
        update: async () => {},
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), listFailedUnrefundedCoinOrders: async () => [],
      },
      settings: {
        get: async (key: string) => {
          if (key === "markup:vip:mlbb") return curve
          if (key === "markup:override:c1") return override
          return null
        },
        set: async () => {},
        delete: async () => {},
        all: async () => ({}),
      },
    })

    const user = await readUser(container, "a1")
    expect(user?.markupPercent).toBe(700)
    expect(user?.nextBreakpoint).toEqual({ coins: 10000, percent: 1000 })
    expect(user?.override).toEqual({ percent: 700, note: "VIP", updatedAt: "2026-01-02T00:00:00.000Z" })
    expect(user?.profiles).toEqual([])
  })

  it("returns null for an unknown user", async () => {
    expect(await readUser(fakeContainer(), "missing")).toBeNull()
  })
})

describe("recordDeposit", () => {
  it("maps a successful deposit outcome", async () => {
    const recordDepositFn = vi.fn(async () => ({
      ok: true as const,
      deposit: {
        id: "d1",
        clientId: "c1",
        currency: "EGP" as const,
        amountValue: 10000,
        rateValue: 5000,
        coins: 2,
        wacEgpValue: 5000,
        egpValue: 10000,
        createdAt: "now",
      },
      wallet: { clientId: "c1", coinBalance: 2 },
    }))
    const container = fakeContainer({ recordDeposit: recordDepositFn })
    const result = await recordDeposit(container, { clientId: "c1", currency: "EGP", amountValue: 10000 })
    expect(result).toEqual({
      ok: true,
      deposit: {
        id: "d1",
        currency: "EGP",
        amountValue: 10000,
        rateValue: 5000,
        coins: 2,
        wacEgpValue: 5000,
        egpValue: 10000,
        createdAt: "now",
      },
      wallet: { clientId: "c1", coinBalance: 2 },
    })
    expect(recordDepositFn).toHaveBeenCalledWith({ clientId: "c1", currency: "EGP", amountValue: 10000 })
  })
})

describe("recordFunding", () => {
  it("records a valid funding and maps the fields", async () => {
    const recordFundingFn = vi.fn(async () => ({
      id: "f1",
      egpPaidValue: 10100,
      usdtValue: 2000,
      createdAt: "now",
    }))
    const container = fakeContainer({
      treasury: {
        recordFunding: recordFundingFn,
        snapshot: async () => ({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 }),
        consumeForOrder: async () => {
          throw new Error("unused")
        },
      } as any,
    })
    const result = await recordFunding(container, {
      egpPaidValue: 10100,
      usdtValue: 2000,
    })
    expect(result).toEqual({
      ok: true,
      funding: {
        id: "f1",
        egpPaidValue: 10100,
        usdtValue: 2000,
        createdAt: "now",
      },
    })
    expect(recordFundingFn).toHaveBeenCalledWith({
      egpPaidValue: 10100,
      usdtValue: 2000,
    })
  })

  it("maps a RangeError from invalid amounts to ok:false invalid", async () => {
    const recordFundingFn = vi.fn(async () => {
      throw new RangeError()
    })
    const container = fakeContainer({
      treasury: {
        recordFunding: recordFundingFn,
        snapshot: async () => ({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 }),
        consumeForOrder: async () => {
          throw new Error("unused")
        },
      } as any,
    })
    const result = await recordFunding(container, {
      egpPaidValue: 0,
      usdtValue: 2000,
    })
    expect(result).toEqual({ ok: false, error: "invalid" })
  })

  it("succeeds when usdtValue is at or below free USDT", async () => {
    const recordFundingFn = vi.fn(async () => ({
      id: "f1",
      egpPaidValue: 10100,
      usdtValue: 6000,
      createdAt: "now",
    }))
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 10000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      treasury: {
        recordFunding: recordFundingFn,
        snapshot: async () => ({ usdtValue: 4000, basisEgpValue: 0, wacEgpValue: 0 }),
        consumeForOrder: async () => {
          throw new Error("unused")
        },
      } as any,
    })
    const result = await recordFunding(container, {
      egpPaidValue: 10100,
      usdtValue: 6000,
    })
    expect(result.ok).toBe(true)
    expect(recordFundingFn).toHaveBeenCalledTimes(1)
  })

  it("rejects with exceeds_free when usdtValue is above free USDT and appends nothing", async () => {
    const recordFundingFn = vi.fn(async () => ({
      id: "f1",
      egpPaidValue: 10100,
      usdtValue: 6010,
      createdAt: "now",
    }))
    const container = fakeContainer({
      distributor: {
        getBalance: async () => ({ balanceValue: 10000 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      treasury: {
        recordFunding: recordFundingFn,
        snapshot: async () => ({ usdtValue: 4000, basisEgpValue: 0, wacEgpValue: 0 }),
        consumeForOrder: async () => {
          throw new Error("unused")
        },
      } as any,
    })
    const result = await recordFunding(container, {
      egpPaidValue: 10100,
      usdtValue: 6010,
    })
    expect(result).toEqual({ ok: false, error: "exceeds_free" })
    expect(recordFundingFn).not.toHaveBeenCalled()
  })

  it("fails closed with exceeds_free when the distributor balance read throws", async () => {
    const recordFundingFn = vi.fn(async () => ({
      id: "f1",
      egpPaidValue: 10100,
      usdtValue: 2000,
      createdAt: "now",
    }))
    const container = fakeContainer({
      distributor: {
        getBalance: async () => {
          throw new Error("offline")
        },
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      },
      treasury: {
        recordFunding: recordFundingFn,
        snapshot: async () => ({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 }),
        consumeForOrder: async () => {
          throw new Error("unused")
        },
      } as any,
    })
    const result = await recordFunding(container, {
      egpPaidValue: 10100,
      usdtValue: 2000,
    })
    expect(result).toEqual({ ok: false, error: "exceeds_free" })
    expect(recordFundingFn).not.toHaveBeenCalled()
  })
})

describe("markup override actions", () => {
  it("rejects an invalid percentage", async () => {
    expect(await saveMarkupOverride(fakeContainer(), { clientId: "c1", markupPercent: -1 })).toEqual({
      ok: false,
      error: "invalid",
    })
    expect(await saveMarkupOverride(fakeContainer(), { clientId: "c1", markupPercent: Number.NaN })).toEqual({
      ok: false,
      error: "invalid",
    })
  })

  it("writes the override key with percent, note and timestamp", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-03-04T05:06:07.000Z"))
    try {
      const set = vi.fn(async () => {})
      const container = fakeContainer({
        settings: { get: async () => null, set, delete: async () => {}, all: async () => ({}) },
      })

      expect(await saveMarkupOverride(container, { clientId: "c1", markupPercent: 7.5, note: "  خاص " })).toEqual({
        ok: true,
      })
      expect(set).toHaveBeenCalledWith(
        "markup:override:c1",
        JSON.stringify({ percent: 750, note: "خاص", updatedAt: "2026-03-04T05:06:07.000Z" }),
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it("clears the override key", async () => {
    const del = vi.fn(async () => {})
    const container = fakeContainer({
      settings: { get: async () => null, set: async () => {}, delete: del, all: async () => ({}) },
    })

    expect(await clearMarkupOverride(container, "c1")).toEqual({ ok: true })
    expect(del).toHaveBeenCalledWith("markup:override:c1")
  })
})

describe("rollbackFunding", () => {
  it("success calls remove and returns {ok:true}", async () => {
    const remove = vi.fn(async () => true)
    const lot = { id: "f1", egpPaidValue: 5000, usdtValue: 1000, createdAt: "2026-01-01T00:00:00.000Z" }
    const container = fakeContainer({
      fundings: {
        append: async () => {},
        totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
        listRecent: async () => [],
        findById: async () => lot,
        remove,
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 10000, basisEgpValue: 50000, wacEgpValue: 5000 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 0 },
    })

    await expect(rollbackFunding(container, "f1")).resolves.toEqual({ ok: true })
    expect(remove).toHaveBeenCalledWith("f1")
  })

  it("missing -> not_found", async () => {
    const remove = vi.fn(async () => true)
    const container = fakeContainer({
      fundings: {
        append: async () => {},
        totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
        listRecent: async () => [],
        findById: async () => null,
        remove,
      },
    })

    await expect(rollbackFunding(container, "missing")).resolves.toEqual({ ok: false, error: "not_found" })
    expect(remove).not.toHaveBeenCalled()
  })

  it("rejects empty id with invalid", async () => {
    await expect(rollbackFunding(fakeContainer(), "")).resolves.toEqual({ ok: false, error: "invalid" })
  })

  it("recordedAfter < reserved -> locked, no remove", async () => {
    const remove = vi.fn(async () => true)
    const lot = { id: "f1", egpPaidValue: 5000, usdtValue: 9000, createdAt: "2026-01-01T00:00:00.000Z" }
    const container = fakeContainer({
      fundings: {
        append: async () => {},
        totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
        listRecent: async () => [],
        findById: async () => lot,
        remove,
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 10000, basisEgpValue: 50000, wacEgpValue: 5000 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      // coinValue defaults to 1 (1 cent), so 200 coins = 200 reserved
      // recordedAfter = 1000 - 900 = 100 < 200 -> locked
      coinSupply: { totalCoins: async () => 200 },
    })

    await expect(rollbackFunding(container, "f1")).resolves.toEqual({ ok: false, error: "locked" })
    expect(remove).not.toHaveBeenCalled()
  })

  it("basisAfter < 0 -> locked", async () => {
    const remove = vi.fn(async () => true)
    const lot = { id: "f1", egpPaidValue: 60000, usdtValue: 1000, createdAt: "2026-01-01T00:00:00.000Z" }
    const container = fakeContainer({
      fundings: {
        append: async () => {},
        totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
        listRecent: async () => [],
        findById: async () => lot,
        remove,
      },
      treasury: {
        snapshot: async () => ({ usdtValue: 10000, basisEgpValue: 50000, wacEgpValue: 5000 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 0 },
    })

    await expect(rollbackFunding(container, "f1")).resolves.toEqual({ ok: false, error: "locked" })
    expect(remove).not.toHaveBeenCalled()
  })
})

describe("achievements", () => {
  const sampleInput = {
    title: "First",
    description: "Do one thing",
    icon: "star",
    color: "gold",
    type: "TOTAL_ORDERS" as const,
    target: 1,
    active: true,
    sortOrder: 0,
  }

  it("lists achievements", async () => {
    const listAll = vi.fn(async () => [
      {
        id: "a1",
        title: "First",
        description: "Do one thing",
        icon: "star",
        color: "gold",
        type: "TOTAL_ORDERS" as const,
        target: 1,
        active: true,
        sortOrder: 0,
      },
    ])
    const container = fakeContainer({
      achievements: {
        listAll,
        listActive: async () => [],
        create: async (input) => input as any,
        update: async (_id, input) => ({ id: _id, ...input } as any),
        remove: async () => {},
        listProgress: async () => [],
        upsertProgress: async () => {},
      },
    })

    await expect(listAchievements(container)).resolves.toEqual([
      {
        id: "a1",
        title: "First",
        description: "Do one thing",
        icon: "star",
        color: "gold",
        type: "TOTAL_ORDERS",
        target: 1,
        active: true,
        sortOrder: 0,
      },
    ])
    expect(listAll).toHaveBeenCalled()
  })

  it("creates an achievement", async () => {
    const create = vi.fn(async (input) => input as any)
    const container = fakeContainer({
      achievements: {
        listAll: async () => [],
        listActive: async () => [],
        create,
        update: async (_id, input) => ({ id: _id, ...input } as any),
        remove: async () => {},
        listProgress: async () => [],
        upsertProgress: async () => {},
      },
    })

    const result = await createAchievement(container, sampleInput, () => "new-id")
    expect(result).toEqual({ id: "new-id", ...sampleInput })
    expect(create).toHaveBeenCalledWith({ id: "new-id", ...sampleInput })
  })

  it("rejects invalid target on create", async () => {
    const container = fakeContainer()
    await expect(createAchievement(container, { ...sampleInput, target: 0 }, () => "id")).rejects.toThrow(RangeError)
    await expect(createAchievement(container, { ...sampleInput, target: -1 }, () => "id")).rejects.toThrow(RangeError)
    await expect(createAchievement(container, { ...sampleInput, target: 1.5 }, () => "id")).rejects.toThrow(RangeError)
  })

  it("updates and removes an achievement", async () => {
    const update = vi.fn(async (id, input) => ({ id, ...input } as any))
    const remove = vi.fn(async () => {})
    const container = fakeContainer({
      achievements: {
        listAll: async () => [],
        listActive: async () => [],
        create: async (input) => input as any,
        update,
        remove,
        listProgress: async () => [],
        upsertProgress: async () => {},
      },
    })

    await expect(updateAchievement(container, "a1", sampleInput)).resolves.toEqual({ id: "a1", ...sampleInput })
    expect(update).toHaveBeenCalledWith("a1", sampleInput)

    await expect(removeAchievement(container, "a1")).resolves.toBeUndefined()
    expect(remove).toHaveBeenCalledWith("a1")
  })
})


describe("createManualOrder", () => {
  it("creates a valid manual order in AWAITING_PAYMENT without debiting wallet", async () => {
    const prod = product({ id: "p1", distributorId: "d1", name: "86", cost: money(1000, "USD"), game: "mlbb" })
    const placedManual = order({
      id: "om",
      token: "tm",
      profileId: "p1",
      client: client("c1"),
      product: prod,
      player: player("1", "2"),
      price: money(1200, "USD"),
      status: "CREATED",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      markupPercent: 2000,
      coinValue: 100,
      coinsConsumed: 12,
      source: "MANUAL",
      playerName: "Player",
    })
    const awaitingManual = order({ ...placedManual, status: "AWAITING_PAYMENT" } as any)
    let stored: any = awaitingManual
    const placeOrderFn = vi.fn(async () => ({ order: placedManual, promoError: null }))
    const requestOrderPaymentFn = vi.fn(async () => awaitingManual)
    const debitOnce = vi.fn(async () => "debited" as const)
    const container = fakeContainer({
      clients: { findById: async (id: string) => (id === "c1" ? client("c1") : null), save: async () => {} },
      products: {
        ...fakeContainer().products, findByIds: async () => [],
        listActive: async () => [prod],
      },
      liveReady: false,
      distributor: {
        getBalance: async () => ({ balanceValue: 100000 }),
        checkPlayer: async () => ({ valid: true, name: "Player" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      } as any,
      wallets: {
        ...fakeContainer().wallets,
        debitOnce,
      },
      placeOrder: placeOrderFn as any,
      requestOrderPayment: requestOrderPaymentFn as any,
      orders: {
        ...fakeContainer().orders,
        listByClient: async () => [stored],
      },
    })

    const result = await createManualOrder(container, {
      clientId: "c1",
      productId: "p1",
      userId: "1",
      serverId: "2",
    })

    expect(result.ok).toBe(true)
    expect(placeOrderFn).toHaveBeenCalledWith(
      expect.objectContaining({ promoCode: null, source: "MANUAL" }),
    )
    expect(debitOnce).not.toHaveBeenCalled()
    expect(result.ok && result.order.status).toBe("AWAITING_PAYMENT")
    expect(result.ok && result.order.user.id).toBeNull()
    expect(result.ok && result.order.token).toBe("tm")

    const byClient = await container.orders.listByClient("c1", 10)
    expect(byClient.map((o) => o.id)).toContain("om")
  })

  it("rejects unknown client, unknown/ineligible product, and failing checkPlayer", async () => {
    const prod = product({ id: "p1", distributorId: "d1", name: "86", cost: money(1000, "USD"), game: "mlbb", active: true })
    const base = fakeContainer({
      clients: { findById: async () => null, save: async () => {} },
      products: { ...fakeContainer().products, findByIds: async () => [], listActive: async () => [prod] },
      liveReady: false,
    })
    expect(await createManualOrder(base, { clientId: "x", productId: "p1", userId: "1", serverId: "2" })).toEqual({ ok: false, error: "client-not-found" })

    const unknownProd = fakeContainer({
      clients: { findById: async () => client("c1"), save: async () => {} },
      products: { ...fakeContainer().products, findByIds: async () => [], listActive: async () => [] },
      liveReady: false,
    })
    expect(await createManualOrder(unknownProd, { clientId: "c1", productId: "nope", userId: "1", serverId: "2" })).toEqual({ ok: false, error: "product-not-found" })

    const ineligible = fakeContainer({
      clients: { findById: async () => client("c1"), save: async () => {} },
      products: { ...fakeContainer().products, findByIds: async () => [], listActive: async () => [prod] },
      liveReady: true,
      distributor: {
        getBalance: async () => ({ balanceValue: 0 }),
        checkPlayer: async () => ({ valid: true, name: "P" }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      } as any,
      treasury: {
        snapshot: async () => ({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
        consumeForOrder: async () => { throw new Error("unused") },
      } as any,
      coinSupply: { totalCoins: async () => 0 },
    })
    expect(await createManualOrder(ineligible, { clientId: "c1", productId: "p1", userId: "1", serverId: "2" })).toEqual({ ok: false, error: "unavailable" })

    const badPlayer = fakeContainer({
      clients: { findById: async () => client("c1"), save: async () => {} },
      products: { ...fakeContainer().products, findByIds: async () => [], listActive: async () => [prod] },
      liveReady: false,
      distributor: {
        getBalance: async () => ({ balanceValue: 100000 }),
        checkPlayer: async () => ({ valid: false, name: null }),
        placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }),
      } as any,
    })
    expect(await createManualOrder(badPlayer, { clientId: "c1", productId: "p1", userId: "1", serverId: "2" })).toEqual({ ok: false, error: "player" })
  })
})

describe("orderAction", () => {
  function baseOrder(status: any, source: "MANUAL" | "STOREFRONT" = "MANUAL") {
    return order({
      id: "o1",
      token: "t1",
      profileId: "p1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(1000, "USD"), game: "mlbb" }),
      player: player("1", "2"),
      price: money(1200, "USD"),
      status,
      markupPercent: 0,
      coinValue: 100,
      coinsConsumed: 12,
      source,
    } as any)
  }

  it("confirm-payment on MANUAL calls payWithCoins; on STOREFRONT returns source", async () => {
    const payWithCoinsFn = vi.fn(async () => ({ ok: true as const, order: baseOrder("PAID") }))
    const manual = fakeContainer({
      orders: { ...fakeContainer().orders, findById: async () => baseOrder("AWAITING_PAYMENT", "MANUAL") },
      payWithCoins: payWithCoinsFn as any,
    })
    expect(await orderAction(manual, { orderId: "o1", action: "confirm-payment" })).toEqual({ ok: true })
    expect(payWithCoinsFn).toHaveBeenCalledWith({ orderId: "o1" })

    const store = fakeContainer({
      orders: { ...fakeContainer().orders, findById: async () => baseOrder("AWAITING_PAYMENT", "STOREFRONT") },
      payWithCoins: payWithCoinsFn as any,
    })
    expect(await orderAction(store, { orderId: "o1", action: "confirm-payment" })).toEqual({ ok: false, error: "source" })
  })

  it("expire on AWAITING_PAYMENT with no COINS payment expires; with COINS payment returns payment-exists", async () => {
    const updates: any[] = []
    const noPayment = fakeContainer({
      orders: {
        ...fakeContainer().orders,
        findById: async () => baseOrder("AWAITING_PAYMENT"),
        update: async (o: any, expected?: any) => { updates.push({ status: o.status, expected }) },
      },
      payments: {
        save: async () => {},
        findByProviderReference: async () => null,
        markStatus: async () => {},
      } as any,
    })
    expect(await orderAction(noPayment, { orderId: "o1", action: "expire" })).toEqual({ ok: true })
    expect(updates).toEqual([{ status: "EXPIRED", expected: "AWAITING_PAYMENT" }])

    const hasPayment = fakeContainer({
      orders: { ...fakeContainer().orders, findById: async () => baseOrder("AWAITING_PAYMENT") },
      payments: {
        save: async () => {},
        findByProviderReference: async () => ({ id: "p", orderId: "o1", provider: "COINS", providerReference: "coins:o1", amount: money(1200, "USD"), status: "PAID" } as any),
        markStatus: async () => {},
      } as any,
    })
    expect(await orderAction(hasPayment, { orderId: "o1", action: "expire" })).toEqual({ ok: false, error: "payment-exists" })
  })

  it("dispatches fulfil/sync/refund to the matching application service by status", async () => {
    const fulfilOrderFn = vi.fn(async (o: any) => o)
    const syncFulfilmentFn = vi.fn(async (o: any) => o)
    const refundOrderFn = vi.fn(async (o: any) => o)

    const paidC = fakeContainer({
      orders: { ...fakeContainer().orders, findById: async () => baseOrder("PAID") },
      fulfilOrder: fulfilOrderFn as any,
    })
    expect(await orderAction(paidC, { orderId: "o1", action: "fulfil" })).toEqual({ ok: true })
    expect(fulfilOrderFn).toHaveBeenCalled()

    const fulfillingC = fakeContainer({
      orders: { ...fakeContainer().orders, findById: async () => baseOrder("FULFILLING") },
      syncFulfilment: syncFulfilmentFn as any,
    })
    expect(await orderAction(fulfillingC, { orderId: "o1", action: "sync" })).toEqual({ ok: true })
    expect(syncFulfilmentFn).toHaveBeenCalled()

    const failedC = fakeContainer({
      orders: { ...fakeContainer().orders, findById: async () => baseOrder("FAILED") },
      refundOrder: refundOrderFn as any,
    })
    expect(await orderAction(failedC, { orderId: "o1", action: "refund" })).toEqual({ ok: true })
    expect(refundOrderFn).toHaveBeenCalled()
  })

  it("rejects wrong status, unknown action, and missing order", async () => {
    const awaiting = fakeContainer({ orders: { ...fakeContainer().orders, findById: async () => baseOrder("AWAITING_PAYMENT") } })
    expect(await orderAction(awaiting, { orderId: "o1", action: "fulfil" })).toEqual({ ok: false, error: "status" })
    expect(await orderAction(awaiting, { orderId: "o1", action: "sync" })).toEqual({ ok: false, error: "status" })
    expect(await orderAction(awaiting, { orderId: "o1", action: "refund" })).toEqual({ ok: false, error: "status" })
    expect(await orderAction(awaiting, { orderId: "o1", action: "nope" })).toEqual({ ok: false, error: "invalid-action" })

    const missing = fakeContainer({ orders: { ...fakeContainer().orders, findById: async () => null } })
    expect(await orderAction(missing, { orderId: "o1", action: "expire" })).toEqual({ ok: false, error: "not-found" })
  })
})

describe("listProducts options", () => {
  it("returns active products as id and name only", async () => {
    const container = fakeContainer({
      products: {
        ...fakeContainer().products, findByIds: async () => [],
        listActive: async () => [
          product({ id: "p1", distributorId: "d1", name: "cheap", cost: money(50000, "USD"), game: "mlbb" }),
        ],
      },
    })
    expect(await listProducts(container)).toEqual([{ id: "p1", name: "cheap" }])
  })
})

describe("readProductSellPrices", () => {
  it("returns 404-style null when product missing", async () => {
    const container = fakeContainer({
      products: { ...fakeContainer().products, findByIds: async () => [], listAll: async () => [] },
      sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} } as any,
      settings: { ...fakeContainer().settings, get: async () => null },
    })
    const { readProductSellPrices } = await import("./admin")
    expect(await readProductSellPrices(container as any, "missing")).toBeNull()
  })

  it("returns cost, currency and confirmed prices for existing levels", async () => {
    const vipLevels = JSON.stringify({ levels: [
      { key: "epic", coins: 0, percent: 2000, title: "Epic", icon: "shield", color: "sky" },
      { key: "mythic", coins: 1000, percent: 1500, title: "Mythic", icon: "gem", color: "gold" },
    ] })
    const rows = [
      { productId: "p1", levelKey: "epic", reservePercent: 500, profitPercent: 2000, currency: "USD", confirmedAt: "2026-01-01T00:00:00.000Z" },
      { productId: "p1", levelKey: "unknown", reservePercent: 100, profitPercent: 100, currency: "USD", confirmedAt: "2026-01-02T00:00:00.000Z" },
    ]
    const container = fakeContainer({
      products: { ...fakeContainer().products, findByIds: async () => [], listAll: async () => [product({ id: "p1", distributorId: "d1", name: "86", cost: money(1000, "USD"), game: "mlbb" })] },
      sellPrices: { listByProduct: async () => rows, get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} } as any,
      settings: { ...fakeContainer().settings, get: async (key: string) => (key === "markup:vip:mlbb" ? vipLevels : null) },
    })
    const { readProductSellPrices } = await import("./admin")
    expect(await readProductSellPrices(container as any, "p1")).toEqual({
      costValue: 1000,
      currency: "USD",
      prices: [{
        levelKey: "epic",
        costValue: 1000,
        reservePercent: 500,
        profitPercent: 2000,
        reserveValue: 50,
        profitValue: 200,
        priceValue: 1250,
        currency: "USD",
        confirmedAt: "2026-01-01T00:00:00.000Z",
      }],
    })
  })
})

describe("readProductStats", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("maps repository result into the DTO using the Cairo month start", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-11-13T15:42:00.000Z"))
    const summarizeByProduct = vi.fn(async () => ({
      lifetime: { orders: 5, cogsValue: 100, profitValue: 20, cogsEgpValue: 4800, profitEgpValue: 960 },
      thisMonth: { orders: 2, cogsValue: 40, profitValue: 8, cogsEgpValue: 1920, profitEgpValue: 384 },
    }))
    const container = fakeContainer({
      products: { ...fakeContainer().products, findByIds: async () => [], listAll: async () => [product({ id: "p1", distributorId: "d1", name: "86", cost: money(500, "USD"), game: "mlbb" })] },
      orders: { ...fakeContainer().orders, summarizeByProduct } as any,
    })
    const { readProductStats } = await import("./admin")

    await expect(readProductStats(container as any, "p1")).resolves.toEqual({
      productId: "p1",
      currency: "USD",
      monthStart: "2026-10-31T22:00:00.000Z",
      lifetime: { orders: 5, cogsValue: 100, profitValue: 20, cogsEgpValue: 4800, profitEgpValue: 960 },
      thisMonth: { orders: 2, cogsValue: 40, profitValue: 8, cogsEgpValue: 1920, profitEgpValue: 384 },
    })
    expect(summarizeByProduct).toHaveBeenCalledWith("p1", "2026-10-31T22:00:00.000Z")
  })

  it("returns null for a missing product", async () => {
    const summarizeByProduct = vi.fn(async () => ({
      lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 },
      thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 },
    }))
    const container = fakeContainer({
      products: { ...fakeContainer().products, findByIds: async () => [], listAll: async () => [] },
      orders: { ...fakeContainer().orders, summarizeByProduct } as any,
    })
    const { readProductStats } = await import("./admin")

    await expect(readProductStats(container as any, "missing")).resolves.toBeNull()
    expect(summarizeByProduct).not.toHaveBeenCalled()
  })
})

describe("saveProductSellPrices", () => {
  const levels = JSON.stringify({ levels: [
    { key: "epic", coins: 0, percent: 2000, title: "Epic", icon: "shield", color: "sky" },
    { key: "mythic", coins: 1000, percent: 1500, title: "Mythic", icon: "gem", color: "gold" },
  ] })
  function container(replaceAll: (id: string, prices: readonly unknown[]) => Promise<void> = async () => {}) {
    return fakeContainer({
      products: { ...fakeContainer().products, findByIds: async () => [], listAll: async () => [product({ id: "p1", distributorId: "d1", name: "86", cost: money(500, "USD"), game: "mlbb" })] },
      sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll, deleteForProduct: async () => {} } as any,
      settings: { ...fakeContainer().settings, get: async (key: string) => (key === "markup:vip:mlbb" ? levels : null) },
    })
  }

  it("rejects unknown level key", async () => {
    const { saveProductSellPrices } = await import("./admin")
    expect(await saveProductSellPrices(container() as any, "p1", { prices: [
      { levelKey: "nope", reservePercent: 100, profitPercent: 2000, currency: "USD" },
    ] as any })).toEqual({ ok: false, error: "unknown_level_key" })
  })

  it("rejects a negative profit percent", async () => {
    const { saveProductSellPrices } = await import("./admin")
    expect(await saveProductSellPrices(container() as any, "p1", { prices: [
      { levelKey: "epic", reservePercent: 100, profitPercent: -1, currency: "USD" },
    ] as any })).toEqual({ ok: false, error: "invalid" })
  })

  it("rejects duplicate level keys", async () => {
    const { saveProductSellPrices } = await import("./admin")
    expect(await saveProductSellPrices(container() as any, "p1", { prices: [
      { levelKey: "epic", reservePercent: 100, profitPercent: 2000, currency: "USD" },
      { levelKey: "epic", reservePercent: 200, profitPercent: 3000, currency: "USD" },
    ] as any })).toEqual({ ok: false, error: "duplicate_level_key" })
  })

  it("replaces all and allows clearing", async () => {
    const calls: unknown[] = []
    const replaceAll = vi.fn(async (_id: string, prices: readonly unknown[]) => { calls.push(prices) })
    const c = container(replaceAll)
    const { saveProductSellPrices } = await import("./admin")
    expect(await saveProductSellPrices(c as any, "p1", { prices: [
      { levelKey: "epic", reservePercent: 100, profitPercent: 2000, currency: "USD" },
    ] as any })).toEqual({ ok: true })
    expect(replaceAll).toHaveBeenCalledWith("p1", expect.any(Array))
    expect(await saveProductSellPrices(c as any, "p1", { prices: [] as any })).toEqual({ ok: true })
    expect(replaceAll).toHaveBeenLastCalledWith("p1", [])
  })

  it("returns not_found for missing product", async () => {
    const c = fakeContainer({
      products: { ...fakeContainer().products, findByIds: async () => [], listAll: async () => [] },
      sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} } as any,
    })
    const { saveProductSellPrices } = await import("./admin")
    expect(await saveProductSellPrices(c as any, "missing", { prices: [] as any })).toEqual({ ok: false, error: "not_found" })
  })

  it("appends PRICE_PUBLISHED on successful save", async () => {
    const append = vi.fn(async () => {})
    const replaceAll = vi.fn(async () => {})
    const c = fakeContainer({
      products: { ...fakeContainer().products, findByIds: async () => [], listAll: async () => [product({ id: "p1", distributorId: "d1", name: "86", cost: money(500, "USD"), game: "mlbb" })] },
      sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll, deleteForProduct: async () => {} } as any,
      settings: { ...fakeContainer().settings, get: async (key: string) => (key === "markup:vip:mlbb" ? levels : null) },
      productActivity: { append, listByProduct: async () => [] } as any,
    })
    const { saveProductSellPrices } = await import("./admin")
    await saveProductSellPrices(c as any, "p1", { prices: [{ levelKey: "epic", reservePercent: 100, profitPercent: 2000, currency: "USD" }] as any })
    expect(append).toHaveBeenCalledWith([{ productId: "p1", kind: "PRICE_PUBLISHED", createdAt: expect.any(String) }])
  })
})


describe("priceAllProducts", () => {
  const levels = JSON.stringify({ levels: [
    { key: "epic", coins: 0, percent: 2000, title: "Epic", icon: "shield", color: "sky" },
    { key: "mythic", coins: 1000, percent: 1500, title: "Mythic", icon: "gem", color: "gold" },
  ] })

  it("prices every product and level and returns summary counts", async () => {
    const replaceAll = vi.fn(async () => {})
    const c = fakeContainer({
      products: {
        ...fakeContainer().products, findByIds: async () => [],
        listAll: async () => [
          product({ id: "p1", distributorId: "d1", name: "A", cost: money(1000, "USD"), game: "mlbb" }),
          product({ id: "p2", distributorId: "d2", name: "B", cost: money(2000, "USD"), game: "mlbb" }),
        ],
      },
      sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll, deleteForProduct: async () => {} } as any,
      settings: { ...fakeContainer().settings, get: async (key: string) => (key === "markup:vip:mlbb" ? levels : key === EGP_RATE_KEY ? "48.5" : null) },
      treasury: { snapshot: async () => ({ usdtValue: 100000, basisEgpValue: 5000000, wacEgpValue: 5000 }) } as any,
      productPricing: { get: async () => null, save: async () => {} } as any,
    })

    const result = await priceAllProducts(c as any)
    expect(result).toEqual({ products: 2, levels: 4, skipped: 0 })
    expect(replaceAll).toHaveBeenCalledTimes(2)
    const p1Prices = (replaceAll.mock.calls as any[]).find((call) => call[0] === "p1")?.[1] as Array<{ reservePercent: number; profitPercent: number }>
    expect(p1Prices).toEqual(expect.arrayContaining([
      expect.objectContaining({ productId: "p1", levelKey: "epic", currency: "USD", reservePercent: expect.any(Number), profitPercent: expect.any(Number) }),
      expect.objectContaining({ productId: "p1", levelKey: "mythic", currency: "USD", reservePercent: expect.any(Number), profitPercent: expect.any(Number) }),
    ]))
    for (const p of p1Prices) {
      expect(typeof p.reservePercent).toBe("number")
      expect(typeof p.profitPercent).toBe("number")
    }
  })

  it("skips no-level games and prices others", async () => {
    const replaceAll = vi.fn(async () => {})
    const c = fakeContainer({
      products: {
        ...fakeContainer().products, findByIds: async () => [],
        listAll: async () => [
          product({ id: "p1", distributorId: "d1", name: "A", cost: money(1000, "USD"), game: "mlbb" }),
        ],
      },
      sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll, deleteForProduct: async () => {} } as any,
      settings: {
        ...fakeContainer().settings,
        get: async (key: string) => {
          if (key === "markup:vip:mlbb") return levels
          if (key === EGP_RATE_KEY) return "48.5"
          return null
        },
      },
      treasury: { snapshot: async () => ({ usdtValue: 100000, basisEgpValue: 5000000, wacEgpValue: 5000 }) } as any,
      productPricing: { get: async () => null, save: async () => {} } as any,
    })

    const result = await priceAllProducts(c as any)
    expect(result).toEqual({ products: 1, levels: 2, skipped: 0 })
    expect(replaceAll).toHaveBeenCalledTimes(1)
  })

  it("prices using rule-derived reserve/profit percentages (legacy guard surcharge no longer applied)", async () => {
    const replaceAll = vi.fn(async () => {})
    const c = fakeContainer({
      products: {
        ...fakeContainer().products, findByIds: async () => [],
        listAll: async () => [product({ id: "p1", distributorId: "d1", name: "A", cost: money(1000, "USD"), game: "mlbb" })],
      },
      sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll, deleteForProduct: async () => {} } as any,
      settings: {
        ...fakeContainer().settings,
        get: async (key: string) => {
          if (key === "markup:vip:mlbb") return levels
          if (key === EGP_RATE_KEY) return "48.5"
          if (key === "guard:pass-through-percent") return "10000"
          if (key === "guard:cap-percent") return "1000"
          if (key === "guard:floor-percent") return "1000"
          return null
        },
      },
      p2pRate: { read: async () => ({ egpPerUsdtValue: 4000, source: "settings:manual", fetchedAt: null, stale: false } as any) } as any,
      treasury: { snapshot: async () => ({ usdtValue: 100000, basisEgpValue: 5000000, wacEgpValue: 5000 }) } as any,
      productPricing: { get: async () => null, save: async () => {} } as any,
    })

    await priceAllProducts(c as any)
    expect(replaceAll).toHaveBeenCalledTimes(1)
    const prices = (replaceAll.mock.calls[0] as any[])[1] as Array<{ levelKey: string; reservePercent: number; profitPercent: number }>
    expect(prices).toEqual(expect.arrayContaining([
      expect.objectContaining({ levelKey: "epic", reservePercent: 500, profitPercent: 2000 }),
      expect.objectContaining({ levelKey: "mythic", reservePercent: 500, profitPercent: 1500 }),
    ]))
  })

  it("appends PRICE_PUBLISHED per published product", async () => {
    const replaceAll = vi.fn(async () => {})
    const append = vi.fn(async () => {})
    const c = fakeContainer({
      products: {
        ...fakeContainer().products, findByIds: async () => [],
        listAll: async () => [
          product({ id: "p1", distributorId: "d1", name: "A", cost: money(1000, "USD"), game: "mlbb" }),
          product({ id: "p2", distributorId: "d2", name: "B", cost: money(2000, "USD"), game: "mlbb" }),
        ],
      },
      sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll, deleteForProduct: async () => {} } as any,
      settings: { ...fakeContainer().settings, get: async (key: string) => (key === "markup:vip:mlbb" ? levels : key === EGP_RATE_KEY ? "48.5" : null) },
      treasury: { snapshot: async () => ({ usdtValue: 100000, basisEgpValue: 5000000, wacEgpValue: 5000 }) } as any,
      productPricing: { get: async () => null, save: async () => {} } as any,
      productActivity: { append, listByProduct: async () => [] } as any,
    })
    await priceAllProducts(c as any)
    expect(append).toHaveBeenCalledTimes(2)
  })
})


describe("admin workers", () => {
  it("readWorkers maps series and ISO dates", async () => {
    const c = fakeContainer({
      workers: {
        ...fakeContainer().workers,
        list: async () => [
          {
            key: "p2p",
            label: "P2P",
            intervalSeconds: 300,
            enabled: true,
            config: null,
            lastRunAt: new Date("2026-01-01T00:00:00.000Z"),
            lastStatus: "ok",
            lastDurationMs: 10,
            lastError: null,
            nextRunAt: new Date("2026-01-01T00:05:00.000Z"),
          },
          {
            key: "no-series",
            label: "No series",
            intervalSeconds: 60,
            enabled: false,
            config: null,
            lastRunAt: null,
            lastStatus: null,
            lastDurationMs: null,
            lastError: "boom",
            nextRunAt: null,
          },
        ],
      } as any,
      tracking: {
        ...fakeContainer().tracking,
        listSeries: async () => [
          { key: "p2p:usdt", kind: "gauge", windowSeconds: 3600, retentionSeconds: 86400, enabled: true },
        ],
      } as any,
    })

    await expect(readWorkers(c)).resolves.toEqual([
      {
        key: "p2p",
        label: "P2P",
        intervalSeconds: 300,
        enabled: true,
        lastRunAt: "2026-01-01T00:00:00.000Z",
        lastStatus: "ok",
        lastDurationMs: 10,
        lastError: null,
        nextRunAt: "2026-01-01T00:05:00.000Z",
        series: { key: "p2p:usdt", windowSeconds: 3600, retentionSeconds: 86400, enabled: true },
      },
      {
        key: "no-series",
        label: "No series",
        intervalSeconds: 60,
        enabled: false,
        lastRunAt: null,
        lastStatus: null,
        lastDurationMs: null,
        lastError: "boom",
        nextRunAt: null,
        series: null,
      },
    ])
  })

  it("readWorker returns detail with latest run logs and unknown worker error", async () => {
    const listLogs = vi.fn(async () => [{ id: "l1", runId: "r1", at: new Date("2026-01-01T00:00:01.000Z"), level: "info", message: "hi", context: { a: 1 } }])
    const c = fakeContainer({
      workers: {
        ...fakeContainer().workers,
        get: async (key: string) => key === "p2p" ? ({
          key: "p2p", label: "P2P", intervalSeconds: 300, enabled: true, config: null,
          lastRunAt: null, lastStatus: null, lastDurationMs: null, lastError: null, nextRunAt: null,
        }) : null,
        listRuns: async () => [{ id: "r1", workerKey: "p2p", startedAt: new Date("2026-01-01T00:00:00.000Z"), finishedAt: null, status: "running", durationMs: null, summary: { x: 1 }, error: null }],
        listLogs,
      } as any,
      tracking: { ...fakeContainer().tracking, getSeries: async () => ({ key: "p2p:usdt", kind: "gauge", windowSeconds: 3600, retentionSeconds: 86400, enabled: true }) } as any,
    })

    const detail = await readWorker(c, "p2p")
    expect(detail.worker.series?.key).toBe("p2p:usdt")
    expect(detail.runs).toEqual([{ id: "r1", startedAt: "2026-01-01T00:00:00.000Z", finishedAt: null, status: "running", durationMs: null, summary: { x: 1 }, error: null }])
    expect(detail.logs).toEqual([{ id: "l1", at: "2026-01-01T00:00:01.000Z", level: "info", message: "hi", context: { a: 1 } }])
    expect(listLogs).toHaveBeenCalledWith("r1", 200)

    await expect(readWorker(fakeContainer(), "missing")).rejects.toThrow("unknown_worker")
  })

  it("saveWorkerSettings validates bounds, updates worker and series atomically, and syncs enabled", async () => {
    let stored = { key: "p2p", label: "P2P", intervalSeconds: 300, enabled: true, config: null, lastRunAt: null, lastStatus: null, lastDurationMs: null, lastError: null, nextRunAt: null }
    let storedSeries = { key: "p2p:usdt", kind: "gauge", windowSeconds: 3600, retentionSeconds: 86400, enabled: true }
    const saveSettings = vi.fn(async ({ key, worker, series }: any) => {
      if (key !== "p2p") throw new Error("unknown_worker")
      stored = { ...stored, ...worker }
      if (series) {
        storedSeries = {
          ...storedSeries,
          ...(series.windowSeconds !== undefined ? { windowSeconds: series.windowSeconds } : {}),
          ...(series.retentionSeconds !== undefined ? { retentionSeconds: series.retentionSeconds } : {}),
          enabled: series.enabled,
        }
      }
    })
    const c = fakeContainer({
      workers: {
        ...fakeContainer().workers,
        get: async (key: string) => key === "p2p" ? stored : null,
        saveSettings,
      } as any,
      tracking: { ...fakeContainer().tracking, getSeries: async () => storedSeries } as any,
    })

    await expect(saveWorkerSettings(c, "p2p", { intervalSeconds: 29, enabled: true })).rejects.toThrow("Invalid worker intervalSeconds")
    await expect(saveWorkerSettings(c, "p2p", { intervalSeconds: 60, enabled: true, windowSeconds: 59 })).rejects.toThrow("Invalid windowSeconds")
    await expect(
      saveWorkerSettings(c, "p2p", { intervalSeconds: 60, enabled: true, windowSeconds: 172800, retentionSeconds: 86400 }),
    ).rejects.toThrow("Invalid retentionSeconds")
    await expect(saveWorkerSettings(c, "missing", { intervalSeconds: 60, enabled: true })).rejects.toThrow("unknown_worker")

    const dto = await saveWorkerSettings(c, "p2p", { intervalSeconds: 120, enabled: false, windowSeconds: 7200, retentionSeconds: 172800 })
    expect(saveSettings).toHaveBeenCalledWith({
      key: "p2p",
      worker: { intervalSeconds: 120, enabled: false },
      series: { key: "p2p:usdt", windowSeconds: 7200, retentionSeconds: 172800, enabled: false },
    })
    expect(dto).toMatchObject({ key: "p2p", intervalSeconds: 120, enabled: false, series: { key: "p2p:usdt", enabled: false, windowSeconds: 7200, retentionSeconds: 172800 } })

    const c2 = fakeContainer({
      workers: {
        ...fakeContainer().workers,
        get: async () => stored,
        saveSettings,
      } as any,
      tracking: { ...fakeContainer().tracking, getSeries: async () => storedSeries } as any,
    })
    await saveWorkerSettings(c2, "p2p", { intervalSeconds: 90, enabled: true })
    expect(saveSettings).toHaveBeenLastCalledWith({
      key: "p2p",
      worker: { intervalSeconds: 90, enabled: true },
      series: { key: "p2p:usdt", enabled: true },
    })
  })

  it("saveWorkerSettings updates only worker when not series-backed", async () => {
    let stored = { key: "plain", label: "Plain", intervalSeconds: 60, enabled: true, config: null, lastRunAt: null, lastStatus: null, lastDurationMs: null, lastError: null, nextRunAt: null }
    const saveSettings = vi.fn(async ({ worker }: any) => { stored = { ...stored, ...worker } })
    const c = fakeContainer({
      workers: {
        ...fakeContainer().workers,
        get: async (key: string) => key === "plain" ? stored : null,
        saveSettings,
      } as any,
    })
    const dto = await saveWorkerSettings(c, "plain", { intervalSeconds: 90, enabled: false })
    expect(saveSettings).toHaveBeenCalledWith({ key: "plain", worker: { intervalSeconds: 90, enabled: false } })
    expect(dto).toMatchObject({ key: "plain", intervalSeconds: 90, enabled: false, series: null })
  })
})



describe("product reserve admin", () => {
  function productReserveContainer(overrides: Partial<Container> = {}): Container {
    const base = fakeContainer()
    const product = {
      id: "p1",
      distributorId: "d1",
      name: "86 Diamonds",
      game: "mlbb",
      cost: { value: 500, currency: "USD" },
      costValue: 500,
      active: true,
      buyable: true,
      sortIndex: 0,
      min: 1,
      max: 1,
      step: 1,
    } as any
    return fakeContainer({
      products: {
        listActive: async () => [],
        listAll: async () => [product],
        findByDistributorId: async () => null,
                findByIds: async () => [],
upsertMany: async () => {},
        findStaleActive: async () => [],
        deactivateByDistributorIds: async () => 0,
      } as any,
      productReserves: {
        getBucket: async () => null,
        upsertBucket: async () => ({ productId: "p1", currency: "USD", ceilingValue: null }),
        setCeiling: async () => {},
        appendMovement: async () => {},
        findMovement: async () => null,
        balance: async () => 0,
        overflowTotal: async () => 0,
        totalBalance: async () => 0,
        listMovements: async () => [],
        listRecent: async () => [],
      } as any,
      productReserveLedger: {
        allocateOrderEarnings: async () => null,
        manualAdjust: async () => ({ appliedValue: 0, rejectedValue: 0 }),
        setCeiling: async () => {},
        snapshot: async () => null,
        snapshotAll: async () => [],
        listMovements: async () => [],
        listRecent: async () => [],
      } as any,
      ...overrides,
    })
  }

  it("returns default view when no bucket", async () => {
    const view = await readProductReserveView(productReserveContainer(), "p1")
    expect(view).toEqual({
      productId: "p1",
      currency: "USD",
      ceilingValue: 1000,
      defaultCeilingValue: 1000,
      isCustomCeiling: false,
      balanceValue: 0,
      headroomValue: 1000,
      overflowTotalValue: 0,
      movements: [],
    })
  })

  it("returns snapshot values and mapped movements for existing bucket", async () => {
    const bucket = { productId: "p1", currency: "USD", ceilingValue: 1500 }
    const movements = [
      {
        id: "m1",
        productId: "p1",
        orderId: "o1",
        kind: "RESERVE_IN" as const,
        value: 200,
        currency: "USD",
        note: "n",
        actor: "admin",
        createdAt: "2026-01-02T00:00:00.000Z",
      },
    ]
    const listMovements = vi.fn(async () => movements)
    const c = productReserveContainer({
      productReserves: {
        getBucket: async () => bucket,
        upsertBucket: async () => bucket,
        setCeiling: async () => {},
        appendMovement: async () => {},
        findMovement: async () => null,
        balance: async () => 200,
        overflowTotal: async () => 50,
        totalBalance: async () => 200,
        listMovements: async () => movements,
        listRecent: async () => movements,
      } as any,
      productReserveLedger: {
        allocateOrderEarnings: async () => null,
        manualAdjust: async () => ({ appliedValue: 0, rejectedValue: 0 }),
        setCeiling: async () => {},
        snapshot: async () => ({
          productId: "p1",
          currency: "USD",
          ceilingValue: 1500,
          balanceValue: 200,
          headroomValue: 1300,
          overflowTotalValue: 50,
        }),
        snapshotAll: async () => [],
        listMovements,
        listRecent: async () => [],
      } as any,
    })
    const view = await readProductReserveView(c, "p1")
    expect(view).toMatchObject({
      productId: "p1",
      currency: "USD",
      ceilingValue: 1500,
      defaultCeilingValue: 1000,
      isCustomCeiling: true,
      balanceValue: 200,
      headroomValue: 1300,
      overflowTotalValue: 50,
    })
    expect(view?.movements).toEqual([
      {
        id: "m1",
        kind: "RESERVE_IN",
        value: 200,
        currency: "USD",
        orderId: "o1",
        note: "n",
        actor: "admin",
        createdAt: "2026-01-02T00:00:00.000Z",
      },
    ])
    expect(listMovements).toHaveBeenCalledWith("p1", 50)
  })

  it("saveProductReserveCeiling validates product and input, accepts null and positive integer", async () => {
    const setCeiling = vi.fn(async () => {})
    const c = productReserveContainer({
      productReserveLedger: {
        allocateOrderEarnings: async () => null,
        manualAdjust: async () => ({ appliedValue: 0, rejectedValue: 0 }),
        setCeiling,
        snapshot: async () => null,
        snapshotAll: async () => [],
        listMovements: async () => [],
        listRecent: async () => [],
      } as any,
    })
    expect(await saveProductReserveCeiling(productReserveContainer(), "missing", { ceilingValue: 1 })).toEqual({ ok: false, error: "not_found" })
    expect(await saveProductReserveCeiling(c, "p1", { ceilingValue: -1 })).toEqual({ ok: false, error: "invalid_ceiling" })
    expect(await saveProductReserveCeiling(c, "p1", { ceilingValue: 1.5 })).toEqual({ ok: false, error: "invalid_ceiling" })
    expect(setCeiling).not.toHaveBeenCalled()

    await expect(saveProductReserveCeiling(c, "p1", { ceilingValue: null })).resolves.toEqual({ ok: true })
    expect(setCeiling).toHaveBeenCalledWith({ productId: "p1", currency: "USD", ceilingValue: null })
    await expect(saveProductReserveCeiling(c, "p1", { ceilingValue: 1200 })).resolves.toEqual({ ok: true })
    expect(setCeiling).toHaveBeenCalledWith({ productId: "p1", currency: "USD", ceilingValue: 1200 })
  })

  it("saveProductReserveCeiling appends CEILING_SET/CEILING_RESET", async () => {
    const setCeiling = vi.fn(async () => {})
    const append = vi.fn(async () => {})
    const c = productReserveContainer({
      productReserveLedger: {
        allocateOrderEarnings: async () => null,
        manualAdjust: async () => ({ appliedValue: 0, rejectedValue: 0 }),
        setCeiling,
        snapshot: async () => null,
        snapshotAll: async () => [],
        listMovements: async () => [],
        listRecent: async () => [],
      } as any,
      productActivity: { append, listByProduct: async () => [] } as any,
    })
    await saveProductReserveCeiling(c, "p1", { ceilingValue: null })
    expect(append).toHaveBeenLastCalledWith([{ productId: "p1", kind: "CEILING_RESET", createdAt: expect.any(String) }])
    await saveProductReserveCeiling(c, "p1", { ceilingValue: 1200 })
    expect(append).toHaveBeenLastCalledWith([{ productId: "p1", kind: "CEILING_SET", value: 1200, currency: "USD", createdAt: expect.any(String) }])
  })

  it("adjustProductReserve validates, forwards costValue and actor, returns result", async () => {
    const manualAdjust = vi.fn(async () => ({ appliedValue: 30, rejectedValue: 10 }))
    const c = productReserveContainer({
      productReserveLedger: {
        allocateOrderEarnings: async () => null,
        manualAdjust,
        setCeiling: async () => {},
        snapshot: async () => null,
        snapshotAll: async () => [],
        listMovements: async () => [],
        listRecent: async () => [],
      } as any,
    })
    expect(await adjustProductReserve(c, "p1", { action: "bad", value: 1 })).toEqual({ ok: false, error: "invalid_action" })
    expect(await adjustProductReserve(c, "p1", { action: "reserve", value: 0 })).toEqual({ ok: false, error: "invalid_value" })
    expect(await adjustProductReserve(c, "p1", { action: "reserve", value: -5 })).toEqual({ ok: false, error: "invalid_value" })
    expect(manualAdjust).not.toHaveBeenCalled()

    await expect(adjustProductReserve(c, "p1", { action: "reserve", value: 40, note: "  topup " })).resolves.toEqual({ ok: true, appliedValue: 30, rejectedValue: 10 })
    expect(manualAdjust).toHaveBeenCalledWith({
      productId: "p1",
      currency: "USD",
      costValue: 500,
      action: "reserve",
      value: 40,
      note: "topup",
      actor: "admin",
    })
  })
})

describe("readProductActivity", () => {
  it("merges sources, maps kinds, prefixes ids, sorts desc, slices limit", async () => {
    const activityRows = [
      { id: "a1", productId: "p1", kind: "AVAILABLE", createdAt: "2026-01-03T00:00:00.000Z" },
    ]
    const movements = [
      { id: "m1", productId: "p1", kind: "RESERVE_IN", value: 10, currency: "USD", orderId: "o1", note: "n", actor: "u", createdAt: "2026-01-02T00:00:00.000Z" },
    ]
    const orders = [
      { id: "o2", status: "DELIVERED", price: { value: 200, currency: "USD" }, createdAt: "2026-01-04T00:00:00.000Z" },
      { id: "o1", status: "PAID", price: { value: 100, currency: "USD" }, createdAt: "2026-01-01T00:00:00.000Z" },
    ]
    const costRows = [
      { id: "c1", costValue: 50, recordedAt: "2026-01-02T12:00:00.000Z" },
    ]

    const c = fakeContainer({
      productActivity: { append: async () => {}, listByProduct: async () => activityRows as any } as any,
      productReserves: { totalBalance: async () => 0, listMovements: async () => movements as any } as any,
      orders: {
        listRecent: async () => [],
        search: async () => ({ rows: [], total: 0 }),
        save: async () => {},
        findById: async () => null,
        findByToken: async () => null,
        update: async () => {},
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        listFailedUnrefundedCoinOrders: async () => [],
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
        listRecentByProduct: async () => orders as any,
      } as any,
      costHistory: { listCostChangesSince: async () => [], latestCostRecordedAt: async () => null, listByProduct: async () => costRows as any } as any,
    })

    const result = await readProductActivity(c, "p1", 3)
    expect(result.productId).toBe("p1")
    expect(result.items).toHaveLength(3)
    expect(result.items[0]!.kind).toBe("ORDER_DELIVERED")
    expect(result.items[0]!.id).toBe("order:o2")
    expect(result.items[1]!.kind).toBe("AVAILABLE")
    expect(result.items[1]!.id).toBe("activity:a1")
    // ensure prefixes present
    const ids = result.items.map((i) => i.id)
    expect(ids.some((x) => x.startsWith("movement:"))).toBe(false) // sliced out maybe
  })

  it("empty sources yield empty items", async () => {
    const c = fakeContainer()
    const result = await readProductActivity(c, "p1", 10)
    expect(result.items).toEqual([])
  })
})

describe("readProductPricingView", () => {
  function pricingContainer(wacEgpValue: number) {
    const product = {
      id: "p1",
      distributorId: "d1",
      name: "86",
      game: "mlbb",
      cost: { value: 1000, currency: "USD" },
      costValue: 1000,
      active: true,
      buyable: true,
      sortIndex: 0,
      min: 1,
      max: 1,
      step: 1,
    } as any
    return fakeContainer({
      products: {
        listActive: async () => [],
        listAll: async () => [product],
        findByIds: async () => [],
        upsertMany: async () => {},
        deactivateExcept: async () => 0,
        appendCostHistory: async () => {},
      } as any,
      productPricing: { get: async () => null, save: async () => {} } as any,
      treasury: { snapshot: async () => ({ usdtValue: 0, basisEgpValue: 0, wacEgpValue }) } as any,
      p2pRate: { read: async () => null } as any,
    })
  }

  it("uses WAC to compute server cost EGP, not a float rate", async () => {
    const view = await readProductPricingView(pricingContainer(4850), "p1")
    expect(view?.costEgp).toEqual({ value: 49000, currency: "EGP" })
    expect("egpRate" in (view as object)).toBe(false)
  })

  it("throws when WAC is unavailable", async () => {
    await expect(readProductPricingView(pricingContainer(0), "p1")).rejects.toThrow()
  })
})

describe("previewProductSellPriceEgp", () => {
  it("converts USD amounts to whole EGP using WAC and allows zero", async () => {
    const c = fakeContainer({
      treasury: { snapshot: async () => ({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 4850 }) } as any,
    })
    await expect(previewProductSellPriceEgp(c, [1000, 0, 2500])).resolves.toEqual([
      { value: 49000, currency: "EGP" },
      { value: 0, currency: "EGP" },
      { value: 122000, currency: "EGP" },
    ])
  })

  it("returns null when WAC is invalid or unavailable", async () => {
    const zero = fakeContainer({
      treasury: { snapshot: async () => ({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 }) } as any,
    })
    await expect(previewProductSellPriceEgp(zero, [1000])).resolves.toBeNull()

    const failing = fakeContainer({
      treasury: { snapshot: async () => { throw new Error("down") } } as any,
    })
    await expect(previewProductSellPriceEgp(failing, [1000])).resolves.toBeNull()
  })
})
