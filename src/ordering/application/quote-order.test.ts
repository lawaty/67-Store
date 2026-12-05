import { describe, expect, test } from "vitest"
import { money } from "../../shared/money"
import { product } from "@/catalogue"
import { markup } from "../domain/pricing"
import { DEFAULT_PRODUCT_PRICING } from "../domain/product-pricing"
import type { PromoCode } from "@/promos"
import { quoteOrder } from "./quote-order"

describe("quote-order", () => {
  const baseProduct = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })

  test("legacy pricing (no pricing, no confirmed sell price) with no promo", () => {
    const res = quoteOrder({
      product: baseProduct,
      markup: markup(2000),
      promo: null,
    })
    expect(res.finalPrice.value).toBe(12000)
    expect(res.finalPrice.currency).toBe("USD")
    expect(res.discountValue).toBeUndefined()
    expect(res.promoCodeId).toBeNull()
    expect(res.pricingTrace).toBeNull()
    expect(res.guardSurchargeValue).toBeNull()
  })

  test("confirmed sell price without pricing", () => {
    const res = quoteOrder({
      product: baseProduct,
      markup: markup(2000),
      promo: null,
      confirmedSellPrice: {
        levelKey: "vip",
        priceValue: 12345,
        reserveValue: 100,
        profitValue: 200,
        currency: "USD",
      },
    })
    expect(res.finalPrice.value).toBe(12345)
    expect(res.finalPrice.currency).toBe("USD")
    expect(res.discountValue).toBeUndefined()
    expect(res.promoCodeId).toBeNull()
    expect(res.pricingTrace).toBeNull()
    expect(res.guardSurchargeValue).toBeNull()
  })

  test("percentage promo applies discount (rounding preserved)", () => {
    const promo: PromoCode = {
      id: "promo1",
      code: "PCT10",
      kind: "PERCENT",
      percent: 1000, // 10%
      amountValue: null,
      maxUses: null,
      uses: 0,
      active: true,
      expiresAt: null,
    }
    const res = quoteOrder({
      product: baseProduct,
      markup: markup(2000),
      promo,
    })
    // price 12000, 10% => floor((12000*1000+5000)/10000)=floor(12050000/10000)=1205
    expect(res.finalPrice.value).toBe(12000 - 1200)
    expect(res.discountValue).toBe(1200)
    expect(res.promoCodeId).toBe("promo1")
  })

  test("fixed promo applies discount", () => {
    const promo: PromoCode = {
      id: "promo2",
      code: "FIX500",
      kind: "FIXED",
      percent: null,
      amountValue: 500,
      maxUses: null,
      uses: 0,
      active: true,
      expiresAt: null,
    }
    const res = quoteOrder({
      product: baseProduct,
      markup: markup(2000),
      promo,
    })
    expect(res.finalPrice.value).toBe(12000 - 500)
    expect(res.discountValue).toBe(500)
    expect(res.promoCodeId).toBe("promo2")
  })

  test("no promo", () => {
    const res = quoteOrder({
      product: baseProduct,
      markup: markup(0),
      promo: null,
    })
    expect(res.finalPrice.value).toBe(10000)
    expect(res.discountValue).toBeUndefined()
    expect(res.promoCodeId).toBeNull()
  })

  test("discount cap: fixed promo capped so final price does not go below cost", () => {
    const promo: PromoCode = {
      id: "promo3",
      code: "BIG",
      kind: "FIXED",
      percent: null,
      amountValue: 999999,
      maxUses: null,
      uses: 0,
      active: true,
      expiresAt: null,
    }
    const res = quoteOrder({
      product: baseProduct,
      markup: markup(2000),
      promo,
    })
    // discountFor also caps to (price.value - cost.value) when cost is provided
    expect(res.finalPrice.value).toBe(10000)
    expect(res.discountValue).toBe(2000)
    expect(res.promoCodeId).toBe("promo3")
  })

  test("override sets discount/final price/promoCodeId", () => {
    const res = quoteOrder({
      product: baseProduct,
      markup: markup(2000),
      promo: null,
      discountOverride: { value: 500, promoCodeId: "promo-alloc" },
    })
    expect(res.finalPrice.value).toBe(11500)
    expect(res.discountValue).toBe(500)
    expect(res.promoCodeId).toBe("promo-alloc")
  })

  test("0 discount override is applied", () => {
    const res = quoteOrder({
      product: baseProduct,
      markup: markup(2000),
      promo: null,
      discountOverride: { value: 0, promoCodeId: "promo-zero" },
    })
    expect(res.finalPrice.value).toBe(12000)
    expect(res.discountValue).toBe(0)
    expect(res.promoCodeId).toBe("promo-zero")
  })

  test("override > price throws", () => {
    expect(() =>
      quoteOrder({
        product: baseProduct,
        markup: markup(2000),
        promo: null,
        discountOverride: { value: 12001, promoCodeId: "promo-over" },
      }),
    ).toThrow()
  })

  test("negative/non-integer override throws", () => {
    expect(() =>
      quoteOrder({
        product: baseProduct,
        markup: markup(2000),
        promo: null,
        discountOverride: { value: -1, promoCodeId: "promo-neg" },
      }),
    ).toThrow()
    expect(() =>
      quoteOrder({
        product: baseProduct,
        markup: markup(2000),
        promo: null,
        discountOverride: { value: 1.5, promoCodeId: "promo-float" },
      }),
    ).toThrow()
  })

  test("promo + override throws", () => {
    const promo: PromoCode = {
      id: "promo1",
      code: "PCT10",
      kind: "PERCENT",
      percent: 1000,
      amountValue: null,
      maxUses: null,
      uses: 0,
      active: true,
      expiresAt: null,
    }
    expect(() =>
      quoteOrder({
        product: baseProduct,
        markup: markup(2000),
        promo,
        discountOverride: { value: 100, promoCodeId: "promo-alloc" },
      }),
    ).toThrow()
  })
})
