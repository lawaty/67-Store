/**
 * Allocates a promo discount across checkout lines in integer milli units.
 * Percentage promos reuse `discountFor` per line; fixed promos split
 * proportionally by price with per-line cost caps and deterministic remainder.
 */
import { discountFor, type PromoCode } from "../promo-code"
import { isCurrencyCode, money, type CurrencyCode } from "../../shared/money"

export type CheckoutDiscountLine = { priceValue: number; costValue: number }

export type CheckoutDiscountResult =
  | { ok: true; discounts: readonly number[]; totalDiscount: number }
  | { ok: false; reason: "invalid" | "currency" | "cap" }

function isNonNegativeSafeInt(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0
}

function isThreeLetterCode(value: string): boolean {
  return /^[A-Z]{3}$/.test(value)
}

function isValidPromo(promo: PromoCode): boolean {
  if (promo.kind === "PERCENT") {
    return promo.percent !== null && Number.isSafeInteger(promo.percent) && promo.percent >= 1 && promo.percent <= 10000
  }
  if (promo.kind === "FIXED") {
    return promo.amountValue !== null && Number.isSafeInteger(promo.amountValue) && promo.amountValue > 0
  }
  return false
}

function invalidResult(): CheckoutDiscountResult {
  return { ok: false, reason: "invalid" }
}

export function allocateCheckoutDiscount(input: {
  promo: PromoCode
  lines: readonly CheckoutDiscountLine[]
  currency: string
}): CheckoutDiscountResult {
  const { promo, lines, currency } = input

  if (lines.length === 0) return invalidResult()
  if (!isThreeLetterCode(currency)) return invalidResult()
  if (!isCurrencyCode(currency)) return invalidResult()
  if (!isValidPromo(promo)) return invalidResult()
  const promoCurrency = (promo as PromoCode & { currency?: unknown }).currency
  if (promoCurrency !== undefined) {
    if (typeof promoCurrency !== "string" || !isThreeLetterCode(promoCurrency)) return invalidResult()
    if (promoCurrency !== currency) return { ok: false, reason: "currency" }
  }

  for (const line of lines) {
    if (!isNonNegativeSafeInt(line.priceValue)) return invalidResult()
    if (!isNonNegativeSafeInt(line.costValue)) return invalidResult()
  }

  const curr = currency as CurrencyCode

  if (promo.kind === "PERCENT") {
    const discounts: number[] = []
    let totalDiscount = 0
    for (const line of lines) {
      const discount = discountFor({
        price: money(line.priceValue, curr),
        cost: money(line.costValue, curr),
        promo,
      })
      discounts.push(discount.value)
      totalDiscount += discount.value
    }
    return { ok: true, discounts: Object.freeze(discounts), totalDiscount }
  }

  // FIXED
  const amount = promo.amountValue as number
  const caps = lines.map((line) => Math.max(0, line.priceValue - line.costValue))
  const totalCapacity = caps.reduce((sum, cap) => sum + cap, 0)
  if (totalCapacity < amount) {
    return { ok: false, reason: "cap" }
  }

  const totalPrice = lines.reduce((sum, line) => sum + line.priceValue, 0)
  const discounts = new Array<number>(lines.length).fill(0)

  if (amount === 0) {
    return { ok: true, discounts: Object.freeze(discounts), totalDiscount: 0 }
  }

  if (totalPrice === 0) {
    // No price to proportion by; all caps are 0 when price is 0, so amount must be 0.
    return { ok: false, reason: "cap" }
  }

  let allocated = 0
  const amountBig = BigInt(amount)
  const totalPriceBig = BigInt(totalPrice)
  for (let i = 0; i < lines.length; i++) {
    const share = Number((amountBig * BigInt(lines[i].priceValue)) / totalPriceBig)
    const discount = Math.min(share, caps[i])
    discounts[i] = discount
    allocated += discount
  }

  let remaining = amount - allocated
  for (let i = lines.length - 1; i >= 0 && remaining > 0; i--) {
    const room = caps[i] - discounts[i]
    if (room <= 0) continue
    const add = Math.min(room, remaining)
    discounts[i] += add
    remaining -= add
  }

  if (remaining !== 0) {
    return { ok: false, reason: "cap" }
  }

  const totalDiscount = discounts.reduce((sum, d) => sum + d, 0)
  return { ok: true, discounts: Object.freeze(discounts), totalDiscount }
}
