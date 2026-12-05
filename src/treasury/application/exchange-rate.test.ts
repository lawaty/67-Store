import { describe, expect, it, test } from "vitest"
import { SettingsRepository } from "@/shared/settings-repository"
import { DEFAULT_EGP_RATE, EGP_RATE_KEY, egpRateFromWac, readEgpRate } from "./exchange-rate"
import { money, toEgp, toWholeEgpCeil } from "@/shared/money"

function createInMemorySettingsRepository(initial: Record<string, string> = {}): SettingsRepository {
  const store = new Map<string, string>(Object.entries(initial))
  return {
    async get(key: string): Promise<string | null> {
      const v = store.get(key)
      if (v === undefined) return null
      return v
    },
    async set(key: string, value: string): Promise<void> {
      store.set(key, value)
    },
    async delete(key: string): Promise<void> {
      store.delete(key)
    },
    async all(): Promise<Record<string, string>> {
      const result: Record<string, string> = {}
      for (const [k, v] of store.entries()) result[k] = v
      return result
    },
  }
}

describe("exchange-rate", () => {
  test("returns stored value", async () => {
    const settings = createInMemorySettingsRepository({ [EGP_RATE_KEY]: "50" })
    expect(await readEgpRate(settings)).toBe(50)
  })
  test("falls back default when absent", async () => {
    const settings = createInMemorySettingsRepository()
    expect(await readEgpRate(settings)).toBe(DEFAULT_EGP_RATE)
  })
  test("falls back when invalid", async () => {
    for (const v of ["abc", "0", "-3"]) {
      const settings = createInMemorySettingsRepository({ [EGP_RATE_KEY]: v })
      expect(await readEgpRate(settings)).toBe(DEFAULT_EGP_RATE)
    }
  })
  test("toEgp basic", () => {
    expect(toEgp(money(12000, "USD"), 50)).toEqual(money(600000, "EGP"))
  })
  test("toEgp rounds", () => {
    expect(toEgp(money(100, "USD"), 48.5)).toEqual(money(4850, "EGP"))
  })
  test("toEgp throws", () => {
    expect(() => toEgp(money(100, "USD"), 0)).toThrow(RangeError)
    expect(() => toEgp(money(100, "USD"), NaN)).toThrow(RangeError)
    expect(() => toEgp(money(100, "USD"), Infinity)).toThrow(RangeError)
  })
})

describe("egpRateFromWac", () => {
  test("4850 -> 48.5", () => {
    expect(egpRateFromWac(4850)).toBe(48.5)
  })
  test("0 -> null", () => {
    expect(egpRateFromWac(0)).toBeNull()
  })
  test("-1 -> null", () => {
    expect(egpRateFromWac(-1)).toBeNull()
  })
  test("1.5 -> null", () => {
    expect(egpRateFromWac(1.5)).toBeNull()
  })
})


describe("toWholeEgpCeil", () => {
  test("exact whole, unchanged", () => {
    expect(toWholeEgpCeil(money(12000, "USD"), 50)).toEqual(money(600000, "EGP"))
  })
  test("4850 rounds up to 5.000", () => {
    expect(toWholeEgpCeil(money(100, "USD"), 48.5)).toEqual(money(5000, "EGP"))
  })
  test("606250 -> 607.000", () => {
    expect(toWholeEgpCeil(money(12500, "USD"), 48.5)).toEqual(money(607000, "EGP"))
  })
  test("571330 -> 572.000", () => {
    expect(toWholeEgpCeil(money(11780, "USD"), 48.5)).toEqual(money(572000, "EGP"))
  })
  test("throws RangeError for invalid rate", () => {
    expect(() => toWholeEgpCeil(money(100, "USD"), 0)).toThrow(RangeError)
    expect(() => toWholeEgpCeil(money(100, "USD"), NaN)).toThrow(RangeError)
    expect(() => toWholeEgpCeil(money(100, "USD"), Infinity)).toThrow(RangeError)
  })
})
