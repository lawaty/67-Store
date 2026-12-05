import { describe, expect, test } from "vitest"
import { productAvailability } from "./product-availability"

describe("productAvailability", () => {
  test("inactive product is not buyable regardless of funds", () => {
    expect(productAvailability({ active: false, costValue: 100, sellableUsdtValue: 999 })).toEqual({
      buyable: false,
      fundingGapValue: 0,
      unavailableReason: "inactive",
    })
  })

  test("unknown available balance marks product unknown", () => {
    expect(productAvailability({ active: true, costValue: 100, sellableUsdtValue: null })).toEqual({
      buyable: false,
      fundingGapValue: 0,
      unavailableReason: "unknown_balance",
    })
  })

  test("affordable active product is buyable", () => {
    expect(productAvailability({ active: true, costValue: 100, sellableUsdtValue: 100 })).toEqual({
      buyable: true,
      fundingGapValue: 0,
      unavailableReason: null,
    })
    expect(productAvailability({ active: true, costValue: 100, sellableUsdtValue: 150 })).toEqual({
      buyable: true,
      fundingGapValue: 0,
      unavailableReason: null,
    })
  })

  test("shortfall returns insufficient funds gap", () => {
    expect(productAvailability({ active: true, costValue: 250, sellableUsdtValue: 100 })).toEqual({
      buyable: false,
      fundingGapValue: 150,
      unavailableReason: "insufficient_funds",
    })
  })
})
