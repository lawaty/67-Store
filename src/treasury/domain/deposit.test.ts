import { describe, expect, it } from "vitest"
import { deposit, coinsForDeposit, fxResultEgpValue } from "./deposit"

describe("deposit", () => {
  it("coinsForDeposit exact division", () => {
    expect(coinsForDeposit(1000, 10)).toBe(100)
  })

  it("remainder rounds down", () => {
    expect(coinsForDeposit(1005, 10)).toBe(100)
  })

  it("USD deposit of 200 value at rate 1 issues 200 coins", () => {
    expect(coinsForDeposit(200, 1)).toBe(200)
  })

  it("zero coins for amount below one rate", () => {
    expect(coinsForDeposit(5, 10)).toBe(0)
  })

  it("fxResult positive and negative", () => {
    expect(fxResultEgpValue({ coins: 10, wacEgpValue: 5, egpValue: 100 })).toBe(50)
    expect(fxResultEgpValue({ coins: 10, wacEgpValue: 15, egpValue: 100 })).toBe(-50)
  })

  it("deposit validates and freezes", () => {
    const base = { id: "d1", clientId: "c1", currency: "EGP" as const, amountValue: 100, rateValue: 10, coins: 10, wacEgpValue: 5, egpValue: 100, createdAt: "now" }
    const r = deposit(base)
    expect(r).not.toBe(base)
    expect(Object.isFrozen(r)).toBe(true)
    expect(() => deposit({ ...base, id: "   " })).toThrow(RangeError)
    expect(() => deposit({ ...base, clientId: "   " })).toThrow(RangeError)
    expect(() => deposit({ ...base, createdAt: "   " })).toThrow(RangeError)
    expect(() => deposit({ ...base, amountValue: 0 })).toThrow(RangeError)
    expect(() => deposit({ ...base, rateValue: 0 })).toThrow(RangeError)
    expect(() => deposit({ ...base, coins: 0 })).toThrow(RangeError)
    expect(() => deposit({ ...base, wacEgpValue: -1 })).toThrow(RangeError)
    expect(() => deposit({ ...base, egpValue: -1 })).toThrow(RangeError)
  })

  it("coinsForDeposit throws on bad inputs", () => {
    expect(() => coinsForDeposit(0, 10)).toThrow(RangeError)
    expect(() => coinsForDeposit(10, 0)).toThrow(RangeError)
    expect(() => coinsForDeposit(10.5, 10)).toThrow(RangeError)
  })

  it("fxResult throws if result not safe integer", () => {
    expect(() => fxResultEgpValue({ coins: Number.MAX_SAFE_INTEGER, wacEgpValue: 2, egpValue: 0 })).toThrow(RangeError)
  })
})
