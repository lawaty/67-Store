import { describe, expect, it } from "vitest"
import { funding } from "./funding"
import {
  consume,
  availableOverTotalUsdtValue,
  availableUsdtValue,
  cogsEgpValue,
  emptyTreasury,
  freeUsdtValue,
  fund,
  headroomUsdtValue,
  proRataBasisEgpValue,
  sellableUsdtValue,
  wacEgpValue,
} from "./wac"

describe("wac", () => {
  it("wacEgpValue(emptyTreasury) === 0", () => {
    expect(wacEgpValue(emptyTreasury)).toBe(0)
  })

  it("worked example", () => {
    const lot1 = funding({
      id: "l1",
      egpPaidValue: 2500000,
      usdtValue: 500000,
      createdAt: "now",
    })
    let state = fund(emptyTreasury, lot1)
    expect(state).toEqual({ usdtValue: 500000, basisEgpValue: 2500000 })
    expect(wacEgpValue(state)).toBe(5000)

    state = consume(state, 200000)
    expect(wacEgpValue(state)).toBe(5000)

    const lot2 = funding({
      id: "l2",
      egpPaidValue: 5500000,
      usdtValue: 1000000,
      createdAt: "now",
    })
    state = fund(state, lot2)
    expect(wacEgpValue(state)).toBe(5385)
    state = consume(state, 300000)
    expect(wacEgpValue(state)).toBe(5385)
  })

  it("cogsEgpValue half-up rounding", () => {
    expect(cogsEgpValue(10, 5000)).toBe(50) // 10*5000/1000 = 50
    expect(cogsEgpValue(30, 5000)).toBe(150)
    // half-up: 10 * 333 / 1000 = 3.33 -> 3
    expect(cogsEgpValue(10, 333)).toBe(3)
    // 10 * 335 / 1000 = 3.35 -> 3 (floor of 3.85? 3350/1000=3.35)
    expect(cogsEgpValue(10, 335)).toBe(3)
    expect(cogsEgpValue(10, 100)).toBe(1) // 10*100/1000=1
    expect(cogsEgpValue(10, 105)).toBe(1) // 10*105/1000=1.05 -> 1
    // 10*150/1000=1.5 -> 2 (half-up)
    expect(cogsEgpValue(10, 150)).toBe(2)
  })

  it("proRataBasisEgpValue debits the exact pro-rata share with one rounding", () => {
    const state = { usdtValue: 54310, basisEgpValue: 294976 }
    expect(proRataBasisEgpValue(17190, state)).toBe(93365)
    expect(proRataBasisEgpValue(54310, state)).toBe(294976) // draining is exact
    expect(() => proRataBasisEgpValue(54320, state)).toThrow(RangeError)
    expect(() => proRataBasisEgpValue(0, state)).toThrow(RangeError)
  })

  it("proRataBasisEgpValue rounds half-up at the tie", () => {
    expect(proRataBasisEgpValue(10, { usdtValue: 20, basisEgpValue: 3 })).toBe(2)
    expect(proRataBasisEgpValue(10, { usdtValue: 30, basisEgpValue: 100 })).toBe(33)
  })

  it("spending at the live WAC keeps the displayed WAC stable and drains to zero basis", () => {
    let state = { usdtValue: 54310, basisEgpValue: 294976 }
    expect(wacEgpValue(state)).toBe(5431) // 54.31 EGP/USDT

    for (const cost of [17190, 17190, 17210]) {
      state = consume(state, cost)
      expect(wacEgpValue(state)).toBe(5431)
    }
    expect(state).toEqual({ usdtValue: 2720, basisEgpValue: 14773 })

    state = consume(state, state.usdtValue)
    expect(state).toEqual({ usdtValue: 0, basisEgpValue: 0 })
  })

  it("consume throws when spending more than held", () => {
    const lot = funding({
      id: "l1",
      egpPaidValue: 2500000,
      usdtValue: 500000,
      createdAt: "now",
    })
    const state = fund(emptyTreasury, lot)
    expect(() => consume(state, 600000)).toThrow(RangeError)
  })

  it("availableUsdtValue negative when coins outstanding exceed balance", () => {
    expect(availableUsdtValue(1000, 1500)).toBe(-500)
  })

  it("freeUsdtValue returns 0 when live balance is null", () => {
    expect(freeUsdtValue(null, 29980)).toBe(0)
  })

  it("freeUsdtValue returns 0 when live balance is below recorded", () => {
    expect(freeUsdtValue(4990, 29980)).toBe(0)
  })

  it("freeUsdtValue returns live minus recorded when live is above recorded", () => {
    expect(freeUsdtValue(32980, 29980)).toBe(3000)
  })

  it("fund throws if sum not safe integer", () => {
    const lot = funding({
      id: "l1",
      egpPaidValue: 5,
      usdtValue: 100,
      createdAt: "now",
    })
    const state = { usdtValue: Number.MAX_SAFE_INTEGER, basisEgpValue: 0 }
    expect(() => fund(state, lot)).toThrow(RangeError)
  })

  it("sellableUsdtValue caps available at a lower live total", () => {
    expect(sellableUsdtValue(100, 150)).toBe(100)
  })

  it("sellableUsdtValue keeps available when the live total is higher", () => {
    expect(sellableUsdtValue(200, 150)).toBe(150)
  })

  it("sellableUsdtValue falls back to available when the live total is null", () => {
    expect(sellableUsdtValue(null, 150)).toBe(150)
  })

  it("availableOverTotalUsdtValue reports the excess", () => {
    expect(availableOverTotalUsdtValue(100, 150)).toBe(50)
    expect(availableOverTotalUsdtValue(200, 150)).toBe(0)
    expect(availableOverTotalUsdtValue(null, 150)).toBe(0)
  })

  describe("headroomUsdtValue", () => {
    it("returns available headroom clamped to 0", () => {
      expect(headroomUsdtValue(1000, 200, 300)).toBe(500)
      expect(headroomUsdtValue(500, 200, 300)).toBe(0)
      expect(headroomUsdtValue(100, 60, 60)).toBe(0)
    })

    it("throws RangeError for negative or invalid inputs", () => {
      expect(() => headroomUsdtValue(-1, 0, 0)).toThrow(RangeError)
      expect(() => headroomUsdtValue(0, -1, 0)).toThrow(RangeError)
      expect(() => headroomUsdtValue(0, 0, -1)).toThrow(RangeError)
      expect(() => headroomUsdtValue(1.5, 0, 0)).toThrow(RangeError)
    })
  })
})
