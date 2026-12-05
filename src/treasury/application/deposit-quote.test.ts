import { describe, expect, it } from "vitest"
import { createQuoteDeposit, depositFromQuote, DepositQuote } from "./deposit-quote"
import { TreasuryService } from "./service"
import { CoinSupplyRepository } from "@/wallet"
import { SettingsRepository } from "@/shared/settings-repository"

function createSettings(initial: Record<string, string> = {}): SettingsRepository {
  const store = new Map<string, string>(Object.entries(initial))
  return {
    get: async (key: string) => (store.has(key) ? store.get(key)! : null),
    set: async (key: string, value: string) => {
      store.set(key, value)
    },
    delete: async (key: string) => {
      store.delete(key)
    },
    all: async () => Object.fromEntries(store.entries()),
  }
}

function createQuote(overrides: {
  settings?: SettingsRepository
  wacEgpValue?: number
  coinSupply?: CoinSupplyRepository
  recordedUsdt?: () => Promise<number>
  coinValue?: () => Promise<number>
  liveUsdtValue?: () => Promise<number | null>
} = {}) {
  return createQuoteDeposit({
    treasury: {
      snapshot: async () => ({
        usdtValue: 0,
        basisEgpValue: 0,
        wacEgpValue: overrides.wacEgpValue ?? 5000,
      }),
    } as Pick<TreasuryService, "snapshot">,
    coinSupply: overrides.coinSupply ?? { totalCoins: async () => 0 },
    recordedUsdt: overrides.recordedUsdt ?? (async () => 10000),
    liveUsdtValue: overrides.liveUsdtValue ?? (async () => null),
    settings: overrides.settings ?? createSettings(),
    coinValue: overrides.coinValue ?? (async () => 100),
  })
}

describe("quoteDeposit", () => {
  it("EGP amount -> correct rate/coins/egpValue", async () => {
    const quote = createQuote()
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome).toEqual({
      ok: true,
      quote: {
        currency: "EGP",
        amountValue: 10000,
        rateValue: 5000,
        coins: 2,
        wacEgpValue: 5000,
        egpValue: 10000,
        coinValue: 100,
      },
    })
  })

  it("USD amount -> correct rate/coins and EGP book value from the manual rate", async () => {
    const quote = createQuote()
    const outcome = await quote({ currency: "USD", amountValue: 200 })
    expect(outcome).toEqual({
      ok: true,
      quote: {
        currency: "USD",
        amountValue: 200,
        rateValue: 100,
        coins: 2,
        wacEgpValue: 5000,
        egpValue: 9700,
        coinValue: 100,
      },
    })
  })

  it("SAR deposit records EGP value from reserved coin USDT and EGP rate", async () => {
    const quote = createQuote({ settings: createSettings({ "rate:egp": "50" }) })
    const outcome = await quote({ currency: "SAR", amountValue: 375 })
    expect(outcome).toEqual({
      ok: true,
      quote: {
        currency: "SAR",
        amountValue: 375,
        rateValue: 375,
        coins: 1,
        wacEgpValue: 5000,
        egpValue: 5000,
        coinValue: 100,
      },
    })
  })

  it("remainder rounds down and can yield 0 coins -> amount", async () => {
    const quote = createQuote()
    const outcome = await quote({ currency: "EGP", amountValue: 1000 })
    expect(outcome).toEqual({ ok: false, error: "amount" })
  })

  it("amount <= 0/non-integer -> amount", async () => {
    const quote = createQuote()
    expect(await quote({ currency: "EGP", amountValue: 0 })).toEqual({ ok: false, error: "amount" })
    expect(await quote({ currency: "EGP", amountValue: -100 })).toEqual({ ok: false, error: "amount" })
    expect(await quote({ currency: "EGP", amountValue: 100.5 })).toEqual({ ok: false, error: "amount" })
    expect(await quote({ currency: "EGP", amountValue: NaN })).toEqual({ ok: false, error: "amount" })
  })

  it("invalid currency -> amount", async () => {
    const quote = createQuote()
    const outcome = await quote({ currency: "EUR" as any, amountValue: 10000 })
    expect(outcome).toEqual({ ok: false, error: "amount" })
  })

  it("rate error", async () => {
    // Force readDepositRate to throw RangeError by making wacEgpValue NaN via treasury snapshot
    const quote = createQuote({ wacEgpValue: NaN as any })
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome).toEqual({ ok: false, error: "rate" })
  })

  it("coinValue RangeError -> rate", async () => {
    const quote = createQuote({
      coinValue: async () => {
        throw new RangeError()
      },
    })
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome).toEqual({ ok: false, error: "rate" })
  })

  it("recordedUsdt throws -> balance", async () => {
    const quote = createQuote({
      recordedUsdt: async () => {
        throw new Error("snapshot down")
      },
    })
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome).toEqual({ ok: false, error: "balance" })
  })

  it("coinSupply.totalCoins throws -> balance", async () => {
    const quote = createQuote({
      coinSupply: {
        totalCoins: async () => {
          throw new Error("db down")
        },
      },
    })
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome).toEqual({ ok: false, error: "balance" })
  })

  it("insufficient coverage -> coverage", async () => {
    const quote = createQuote({ recordedUsdt: async () => 0 })
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome).toEqual({ ok: false, error: "coverage" })
  })

  it("rejects a quote that exceeds available USDT even if live balance would fit", async () => {
    const quote = createQuote({ recordedUsdt: async () => 100 })
    // 10000 EGP at 5000/coin => 2 coins = 200 USDT value, available 100 => rejected
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome).toEqual({ ok: false, error: "coverage" })
  })

  it("accepts a quote within available USDT", async () => {
    const quote = createQuote()
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome.ok).toBe(true)
    if (outcome.ok) {
      expect(outcome.quote.coins).toBe(2)
    }
  })

  it("rejects a quote when available exceeds the live total", async () => {
    const quote = createQuote({ recordedUsdt: async () => 1000, liveUsdtValue: async () => 100 })
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome).toEqual({ ok: false, error: "coverage" })
  })

  it("accepts a quote when the live total covers it", async () => {
    const quote = createQuote({ recordedUsdt: async () => 10000, liveUsdtValue: async () => 10000 })
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome.ok).toBe(true)
  })

  it("falls back to available when the live balance read fails", async () => {
    const quote = createQuote({
      recordedUsdt: async () => 10000,
      liveUsdtValue: async () => {
        throw new Error("live down")
      },
    })
    const outcome = await quote({ currency: "EGP", amountValue: 10000 })
    expect(outcome.ok).toBe(true)
  })
})

describe("depositFromQuote", () => {
  it("produces the exact Deposit", () => {
    const quote: DepositQuote = {
      currency: "EGP",
      amountValue: 10000,
      rateValue: 5000,
      coins: 2,
      wacEgpValue: 5000,
      egpValue: 10000,
      coinValue: 100,
    }
    const d = depositFromQuote({ id: "d1", clientId: "c1", createdAt: "now", quote })
    expect(d).toEqual({
      id: "d1",
      clientId: "c1",
      currency: "EGP",
      amountValue: 10000,
      rateValue: 5000,
      coins: 2,
      wacEgpValue: 5000,
      egpValue: 10000,
      createdAt: "now",
    })
  })

  it("validates via the domain factory", () => {
    const quote: DepositQuote = {
      currency: "EGP",
      amountValue: 10000,
      rateValue: 5000,
      coins: 2,
      wacEgpValue: 5000,
      egpValue: 10000,
      coinValue: 100,
    }
    expect(() => depositFromQuote({ id: "", clientId: "c1", createdAt: "now", quote })).toThrow(RangeError)
    expect(() => depositFromQuote({ id: "d1", clientId: "  ", createdAt: "now", quote })).toThrow(RangeError)
    expect(() =>
      depositFromQuote({
        id: "d1",
        clientId: "c1",
        createdAt: "now",
        quote: { ...quote, coins: 0 },
      }),
    ).toThrow(RangeError)
  })
})
