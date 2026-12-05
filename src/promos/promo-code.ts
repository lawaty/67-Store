/**
 * Defines promo code normalization and redemption rules, validating activity, expiry, and usage limits while computing discounts in integer value units.
 */
import { Money, money } from "../shared/money"

export type PromoKind = "PERCENT" | "FIXED"

export type PromoCode = {
  readonly id: string
  readonly code: string
  readonly kind: PromoKind
  readonly percent: number | null
  readonly amountValue: number | null
  readonly maxUses: number | null
  readonly uses: number
  readonly active: boolean
  readonly expiresAt: string | null
}

export function normalizeCode(input: string): string {
  const normalized = input.trim().replace(/\s+/g, " ").toUpperCase()
  if (normalized.length === 0) {
    throw new RangeError()
  }
  return normalized
}

export function isRedeemable(p: PromoCode, now: string): boolean {
  if (!p.active) {
    return false
  }
  if (p.expiresAt !== null && p.expiresAt <= now) {
    return false
  }
  if (p.maxUses !== null && p.uses >= p.maxUses) {
    return false
  }
  return true
}

import { PERCENT_SCALE } from "@/shared/percent"

export function discountFor(input: { price: Money; cost: Money | null; promo: PromoCode }): Money {
  let discountValue: number
  if (input.promo.kind === "PERCENT") {
    const bp = input.promo.percent
    if (bp === null || !Number.isSafeInteger(bp) || bp < 1 || bp > PERCENT_SCALE) {
      throw new RangeError()
    }
    discountValue = Math.floor((input.price.value * bp + PERCENT_SCALE / 2) / PERCENT_SCALE)
  } else if (input.promo.kind === "FIXED") {
    const amountValue = input.promo.amountValue
    if (amountValue === null || !Number.isSafeInteger(amountValue) || amountValue <= 0) {
      throw new RangeError()
    }
    discountValue = Math.min(amountValue, input.price.value)
  } else {
    throw new RangeError()
  }

  if (input.cost !== null) {
    const cost = input.cost
    if (cost.currency !== input.price.currency) {
      throw new TypeError()
    }
    discountValue = Math.min(discountValue, input.price.value - cost.value)
  }

  if (discountValue < 0) {
    discountValue = 0
  }

  return money(discountValue, input.price.currency)
}
