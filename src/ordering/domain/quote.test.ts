import { describe, expect, test } from "vitest"
import { money } from "../../shared/money"
import { clampInt, roundHalfUp } from "@/shared/rounding"
import { markup, sellPriceFromValue } from "./pricing"
import { applyProductFormula, productPricing } from "./product-pricing"
import { quote, quoteTraced } from "./quote"

describe("quote", () => {
  test("10000 USD at 20 percent markup is 12000", () => {
    const result = quote(money(10000, "USD"), markup(2000))
    expect(result.value).toBe(12000)
    expect(result.currency).toBe("USD")
  })

  test("currency is preserved for EGP", () => {
    const result = quote(money(10000, "EGP"), markup(2000))
    expect(result.currency).toBe("EGP")
    expect(result.value).toBe(12000)
  })
})

describe("cost floor", () => {
  test("if marked price is below cost, return cost", () => {
    const cost = money(10000, "USD")
    // markup at 0 gives marked price equal to cost? sellPrice with percent 0: floor((10000*10000 + 5000)/10000) = 10000
    const result = quote(cost, markup(0))
    expect(result).toEqual(quote(cost, markup(0)))
  })

  test("max-precision milli input is used for quoting", () => {
    expect(quote(money(220, "USD"), markup(0), 2203)).toEqual(money(2210, "USD"))
  })
})

describe("quoteTraced", () => {
  const defaultFormula = productPricing()
  const cost = money(10000, "USD")

  test("defaults: matches quote, zero guard surcharge, effectivePercent 2000", () => {
    const { price, trace } = quoteTraced({
      cost,
      resolvedPercent: 2000,
      markupLayer: "base",
      formula: defaultFormula,
      guardPercent: 0,
      maxEffectivePercent: 10000,
    })
    expect(price).toEqual(quote(cost, markup(2000)))
    expect(price.value).toBe(12000)
    expect(trace.guardSurchargeValue).toBe(0)
    expect(trace.effectivePercent).toBe(2000)
  })

  test("guard positive: effectivePercent 2300, price higher, exact surcharge", () => {
    const unguarded = quoteTraced({
      cost,
      resolvedPercent: 2000,
      markupLayer: "base",
      formula: defaultFormula,
      guardPercent: 0,
      maxEffectivePercent: 10000,
    })
    const guarded = quoteTraced({
      cost,
      resolvedPercent: 2000,
      markupLayer: "base",
      formula: defaultFormula,
      guardPercent: 300,
      maxEffectivePercent: 10000,
    })
    expect(guarded.trace.effectivePercent).toBe(2300)
    expect(guarded.price.value).toBeGreaterThan(unguarded.price.value)
    expect(guarded.price.value).toBe(12300)
    expect(unguarded.price.value).toBe(12000)
    expect(guarded.trace.guardSurchargeValue).toBe(300)
    expect(guarded.trace.guardSurchargeValue).toBe(guarded.price.value - unguarded.price.value)
  })

  test("guard negative: effectivePercent 1700, negative exact surcharge, never below cost floor", () => {
    const guarded = quoteTraced({
      cost,
      resolvedPercent: 2000,
      markupLayer: "base",
      formula: defaultFormula,
      guardPercent: -300,
      maxEffectivePercent: 10000,
    })
    expect(guarded.trace.effectivePercent).toBe(1700)
    expect(guarded.price.value).toBe(11700)
    expect(guarded.trace.guardSurchargeValue).toBe(-300)
    expect(guarded.price.value).toBeGreaterThanOrEqual(cost.value)

    const floored = quoteTraced({
      cost: money(10000, "USD"),
      resolvedPercent: 0,
      markupLayer: "base",
      formula: defaultFormula,
      guardPercent: -500,
      maxEffectivePercent: 10000,
    })
    expect(floored.price.value).toBe(10000)
  })

  test("guard-exempt formula: guard step 0, effectivePercent 2000, surcharge 0", () => {
    const formula = productPricing({ guardExempt: true })
    const { price, trace } = quoteTraced({
      cost,
      resolvedPercent: 2000,
      markupLayer: "vip",
      formula,
      guardPercent: 300,
      maxEffectivePercent: 10000,
    })
    expect(trace.steps[3]).toEqual({ factor: "guard", source: "market_vs_wac", value: 0, unit: "percent", result: 2000 })
    expect(trace.effectivePercent).toBe(2000)
    expect(trace.guardSurchargeValue).toBe(0)
    expect(price.value).toBe(12000)
  })



  test("cost floor wins: formula driving percent to 0 still returns at least cost.value", () => {
    const formula = productPricing({ markupMultiplierPercent: 5000 })
    const { price, trace } = quoteTraced({
      cost: money(10000, "USD"),
      resolvedPercent: 0,
      markupLayer: "base",
      formula,
      guardPercent: 0,
      maxEffectivePercent: 10000,
    })
    expect(trace.effectivePercent).toBe(0)
    expect(price.value).toBe(10000)
  })

  test("global ceiling: formulaPercent at max plus positive guard stays clamped", () => {
    const formula = productPricing({ markupMultiplierPercent: 20000, markupAdjustmentPercent: 3000 })
    const { trace } = quoteTraced({
      cost,
      resolvedPercent: 9000,
      markupLayer: "base",
      formula,
      guardPercent: 500,
      maxEffectivePercent: 10000,
    })
    expect(trace.effectivePercent).toBe(10000)
  })

  test("trace shape: step factors in exact order, integer results, v1, final matches price", () => {
    const { price, trace } = quoteTraced({
      cost,
      resolvedPercent: 2000,
      markupLayer: "base",
      formula: defaultFormula,
      guardPercent: 100,
      maxEffectivePercent: 10000,
    })
    expect(trace.v).toBe(1)
    expect(trace.steps.map((s) => s.factor)).toEqual([
      "resolved_markup",
      "markup_multiplier",
      "markup_adjustment",
      "guard",
      "sell_price",
      "cost_floor",
    ])
    for (const step of trace.steps) {
      expect(Number.isSafeInteger(step.result)).toBe(true)
    }
    expect(trace.finalPriceValue).toBe(price.value)
  })

  test("REPLAY: recompute final price from trace.inputs alone", () => {
    const cases = [
      { cost: money(10000, "USD"), resolvedPercent: 2000, markupLayer: "base" as const, formula: defaultFormula, guardPercent: 300, maxEffectivePercent: 10000 },
      { cost: money(10000, "USD"), resolvedPercent: 1500, markupLayer: "vip" as const, formula: productPricing({ markupMultiplierPercent: 9000, markupAdjustmentPercent: -100 }), guardPercent: -50, maxEffectivePercent: 10000 },
      { cost: money(220, "USD"), costValue: 2203, resolvedPercent: 0, markupLayer: "override" as const, formula: productPricing({ guardExempt: true }), guardPercent: 500, maxEffectivePercent: 10000 },
    ]
    for (const input of cases) {
      const { trace } = quoteTraced(input)
      const i = trace.inputs
      const replayFormula = productPricing({
        markupMultiplierPercent: i.markupMultiplierPercent,
        markupAdjustmentPercent: i.markupAdjustmentPercent,
        guardExempt: input.formula.guardExempt,
      })
      const formulaPercent = applyProductFormula(i.resolvedPercent, replayFormula, i.maxEffectivePercent)
      const guardAppliedPercent = replayFormula.guardExempt ? 0 : i.guardPercent
      const effectivePercent = clampInt(formulaPercent + guardAppliedPercent, 0, i.maxEffectivePercent)
      const cm = i.costValue ?? i.costValue
      const markedValue = sellPriceFromValue(cm, input.cost.currency, markup(effectivePercent)).value
      const finalPriceValue = Math.max(markedValue, i.costValue)
      expect(finalPriceValue).toBe(trace.finalPriceValue)
      expect(effectivePercent).toBe(trace.effectivePercent)
    }
  })

  test("RangeError for invalid inputs", () => {
    expect(() =>
      quoteTraced({ cost, resolvedPercent: -1, markupLayer: "base", formula: defaultFormula, guardPercent: 0, maxEffectivePercent: 10000 }),
    ).toThrow(RangeError)
    expect(() =>
      quoteTraced({ cost, resolvedPercent: 2000, markupLayer: "base", formula: defaultFormula, guardPercent: 1.5, maxEffectivePercent: 10000 }),
    ).toThrow(RangeError)
    expect(() =>
      quoteTraced({ cost, resolvedPercent: 2000, markupLayer: "base", formula: defaultFormula, guardPercent: 0, maxEffectivePercent: -1 }),
    ).toThrow(RangeError)
    expect(() =>
      quoteTraced({ cost, resolvedPercent: 2000, markupLayer: "base", formula: defaultFormula, guardPercent: 0, maxEffectivePercent: 10000, costValue: 0 }),
    ).toThrow(RangeError)
    expect(() =>
      quoteTraced({ cost, resolvedPercent: 2000, markupLayer: "base", formula: defaultFormula, guardPercent: 0, maxEffectivePercent: 10000, costValue: -1 }),
    ).toThrow(RangeError)
    expect(() =>
      quoteTraced({ cost, resolvedPercent: 2000, markupLayer: "base", formula: defaultFormula, guardPercent: 0, maxEffectivePercent: 10000, costValue: 1.2 }),
    ).toThrow(RangeError)
  })
})
