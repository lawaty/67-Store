/**
 * Payment aggregate enforcing non-empty identifiers and provider references, with immutable status, provider, and money amount in integer value units.
 * A payment belongs to exactly one owner: an order or a checkout.
 */
import { Money } from "@/shared/money"

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "EXPIRED"
export type PaymentProviderName = "PAYMOB" | "CRYPTO" | "COINS"
export type Payment = {
  readonly id: string
  readonly orderId?: string
  readonly checkoutId?: string
  readonly provider: PaymentProviderName
  readonly providerReference: string
  readonly amount: Money
  readonly status: PaymentStatus
}

export function payment(input: {
  id: string
  orderId?: string
  checkoutId?: string
  provider: PaymentProviderName
  providerReference: string
  amount: Money
  status: PaymentStatus
}): Payment {
  const trimmedId = input.id.trim()
  if (trimmedId.length === 0) {
    throw new RangeError()
  }
  const trimmedOrderId = input.orderId?.trim()
  if (input.orderId !== undefined && (trimmedOrderId === undefined || trimmedOrderId.length === 0)) {
    throw new RangeError()
  }
  const trimmedCheckoutId = input.checkoutId?.trim()
  if (input.checkoutId !== undefined && (trimmedCheckoutId === undefined || trimmedCheckoutId.length === 0)) {
    throw new RangeError()
  }
  const hasOrderId = trimmedOrderId !== undefined
  const hasCheckoutId = trimmedCheckoutId !== undefined
  if (hasOrderId === hasCheckoutId) {
    throw new RangeError()
  }
  const trimmedProviderReference = input.providerReference.trim()
  if (trimmedProviderReference.length === 0) {
    throw new RangeError()
  }
  return Object.freeze({
    id: trimmedId,
    ...(trimmedOrderId !== undefined ? { orderId: trimmedOrderId } : {}),
    ...(trimmedCheckoutId !== undefined ? { checkoutId: trimmedCheckoutId } : {}),
    provider: input.provider,
    providerReference: trimmedProviderReference,
    amount: input.amount,
    status: input.status,
  })
}

/**
 * Payment status transition policy. PENDING may settle into any terminal state.
 * An EXPIRED or FAILED payment may still settle as PAID, because a provider can
 * capture a payment after we gave up on it. Once PAID, a payment is terminal: a
 * later FAILED/EXPIRED/PAID event must never move it.
 */
export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  if (from === to) return false
  if (from === "PAID") return false
  if (from === "PENDING") return true
  return to === "PAID"
}
