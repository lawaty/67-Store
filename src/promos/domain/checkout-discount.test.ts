import { describe, it, expect } from "vitest"
import type { PromoCode } from "../promo-code"
import { allocateCheckoutDiscount, type CheckoutDiscountLine } from "./checkout-discount"

function percentPromo(overrides: Partial<PromoCode> = {}): PromoCode {
  return {
    id: "p1",
    code: "SAVE10",
    kind: "PERCENT",
    percent: 1000,
    amountValue: null,
    maxUses: null,
    uses: 0,
    active: true,
    expiresAt: null,
    ...overrides,
  }
}

function fixedPromo(overrides: Partial<PromoCode> = {}): PromoCode {
  return {
    id: "p2",
    code: "FIXED",
    kind: "FIXED",
    percent: null,
    amountValue: 1000,
    maxUses: null,
    uses: 0,
    active: true,
    expiresAt: null,
    ...overrides,
  }
}

describe("allocateCheckoutDiscount", () => {
  it("allocates percentage discount per line using discountFor behavior", () => {
    const lines: CheckoutDiscountLine[] = [
      { priceValue: 10000, costValue: 6000 },
      { priceValue: 5000, costValue: 1000 },
    ]
    const result = allocateCheckoutDiscount({
      promo: percentPromo({ percent: 1000 }), // 10%
      lines,
      currency: "USD",
    })
    expect(result).toEqual({
      ok: true,
      discounts: [1000, 500],
      totalDiscount: 1500,
    })
  })

  it("keeps percentage per-line cap from discountFor (never below cost)", () => {
    const lines: CheckoutDiscountLine[] = [
      { priceValue: 10000, costValue: 9500 },
      { priceValue: 10000, costValue: 0 },
    ]
    const result = allocateCheckoutDiscount({
      promo: percentPromo({ percent: 9000 }), // 90%
      lines,
      currency: "USD",
    })
    expect(result).toEqual({
      ok: true,
      discounts: [500, 9000],
      totalDiscount: 9500,
    })
  })

  it("splits fixed amount proportionally by price", () => {
    const result = allocateCheckoutDiscount({
      promo: fixedPromo({ amountValue: 1000 }),
      lines: [
        { priceValue: 3000, costValue: 0 },
        { priceValue: 7000, costValue: 0 },
      ],
      currency: "USD",
    })
    expect(result).toEqual({
      ok: true,
      discounts: [300, 700],
      totalDiscount: 1000,
    })
  })

  it("floors proportional shares and gives remainder to last line with capacity", () => {
    const result = allocateCheckoutDiscount({
      promo: fixedPromo({ amountValue: 10 }),
      lines: [
        { priceValue: 10, costValue: 0 },
        { priceValue: 10, costValue: 0 },
        { priceValue: 10, costValue: 0 },
      ],
      currency: "USD",
    })
    expect(result).toEqual({
      ok: true,
      discounts: [3, 3, 4],
      totalDiscount: 10,
    })
  })

  it("redistributes remainder when a line cap is hit", () => {
    const result = allocateCheckoutDiscount({
      promo: fixedPromo({ amountValue: 100 }),
      lines: [
        { priceValue: 100, costValue: 90 }, // cap 10
        { priceValue: 100, costValue: 0 }, // cap 100
      ],
      currency: "USD",
    })
    expect(result).toEqual({
      ok: true,
      discounts: [10, 90],
      totalDiscount: 100,
    })
  })

  it("returns cap error when total capacity is insufficient for fixed amount", () => {
    const result = allocateCheckoutDiscount({
      promo: fixedPromo({ amountValue: 100 }),
      lines: [
        { priceValue: 100, costValue: 80 }, // cap 20
        { priceValue: 100, costValue: 50 }, // cap 50
      ],
      currency: "USD",
    })
    expect(result).toEqual({ ok: false, reason: "cap" })
  })

  it("returns currency error when fixed promo currency differs from input currency", () => {
    const promo = { ...fixedPromo({ amountValue: 100 }), currency: "EGP" } as PromoCode & { currency: string }
    const result = allocateCheckoutDiscount({
      promo,
      lines: [{ priceValue: 1000, costValue: 0 }],
      currency: "USD",
    })
    expect(result).toEqual({ ok: false, reason: "currency" })
  })

  it("handles a zero-price line", () => {
    const result = allocateCheckoutDiscount({
      promo: fixedPromo({ amountValue: 100 }),
      lines: [
        { priceValue: 0, costValue: 0 },
        { priceValue: 1000, costValue: 0 },
      ],
      currency: "USD",
    })
    expect(result).toEqual({
      ok: true,
      discounts: [0, 100],
      totalDiscount: 100,
    })
  })

  it("handles a single line", () => {
    const result = allocateCheckoutDiscount({
      promo: fixedPromo({ amountValue: 250 }),
      lines: [{ priceValue: 1000, costValue: 100 }],
      currency: "USD",
    })
    expect(result).toEqual({
      ok: true,
      discounts: [250],
      totalDiscount: 250,
    })
  })

  it("handles cost >= price as zero-cap line", () => {
    const result = allocateCheckoutDiscount({
      promo: fixedPromo({ amountValue: 50 }),
      lines: [
        { priceValue: 100, costValue: 100 },
        { priceValue: 100, costValue: 0 },
      ],
      currency: "USD",
    })
    expect(result).toEqual({
      ok: true,
      discounts: [0, 50],
      totalDiscount: 50,
    })
  })

  it("rejects empty lines as invalid", () => {
    const result = allocateCheckoutDiscount({
      promo: fixedPromo(),
      lines: [],
      currency: "USD",
    })
    expect(result).toEqual({ ok: false, reason: "invalid" })
  })

  it("rejects invalid values", () => {
    const base = { promo: fixedPromo(), currency: "USD" as const }
    const badLines: CheckoutDiscountLine[][] = [
      [{ priceValue: -1, costValue: 0 }],
      [{ priceValue: 0, costValue: -1 }],
      [{ priceValue: 1.5, costValue: 0 }],
      [{ priceValue: 0, costValue: 1.5 }],
      [{ priceValue: Number.NaN, costValue: 0 }],
      [{ priceValue: 0, costValue: Number.POSITIVE_INFINITY }],
      [{ priceValue: Number.MAX_SAFE_INTEGER + 1, costValue: 0 }],
    ]
    for (const lines of badLines) {
      expect(allocateCheckoutDiscount({ ...base, lines })).toEqual({ ok: false, reason: "invalid" })
    }

    expect(allocateCheckoutDiscount({ promo: fixedPromo(), lines: [{ priceValue: 1, costValue: 0 }], currency: "US" })).toEqual({ ok: false, reason: "invalid" })
    expect(allocateCheckoutDiscount({ promo: fixedPromo(), lines: [{ priceValue: 1, costValue: 0 }], currency: "usd" })).toEqual({ ok: false, reason: "invalid" })
    expect(allocateCheckoutDiscount({ promo: percentPromo({ percent: null }), lines: [{ priceValue: 1, costValue: 0 }], currency: "USD" })).toEqual({ ok: false, reason: "invalid" })
    expect(allocateCheckoutDiscount({ promo: fixedPromo({ amountValue: 0 }), lines: [{ priceValue: 1, costValue: 0 }], currency: "USD" })).toEqual({ ok: false, reason: "invalid" })
  })

  it("returns a frozen discounts array and does not mutate inputs", () => {
    const promo = fixedPromo({ amountValue: 100 })
    const lines: CheckoutDiscountLine[] = [
      { priceValue: 200, costValue: 0 },
      { priceValue: 200, costValue: 0 },
    ]
    const promoSnapshot = structuredClone(promo)
    const linesSnapshot = structuredClone(lines)

    const result = allocateCheckoutDiscount({ promo, lines, currency: "USD" })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(Object.isFrozen(result.discounts)).toBe(true)
    }
    expect(promo).toEqual(promoSnapshot)
    expect(lines).toEqual(linesSnapshot)
  })

  it("ensures fixed discounts sum to amount and never exceed cap or price", () => {
    const lines = [
      { priceValue: 1000, costValue: 700 },
      { priceValue: 500, costValue: 0 },
      { priceValue: 300, costValue: 250 },
    ]
    const result = allocateCheckoutDiscount({
      promo: fixedPromo({ amountValue: 550 }),
      lines,
      currency: "USD",
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.totalDiscount).toBe(550)
      expect(result.discounts.reduce((s, d) => s + d, 0)).toBe(550)
      result.discounts.forEach((d, i) => {
        expect(d).toBeGreaterThanOrEqual(0)
        expect(d).toBeLessThanOrEqual(lines[i].priceValue)
        expect(d).toBeLessThanOrEqual(Math.max(0, lines[i].priceValue - lines[i].costValue))
      })
    }
  })
})
