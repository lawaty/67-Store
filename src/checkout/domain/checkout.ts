export type CheckoutStatus = "AWAITING_PAYMENT" | "PAID"

export const CHECKOUT_PAYMENT_WINDOW_MS = 60 * 60 * 1000

export type Checkout = {
  readonly id: string
  readonly token: string
  readonly clientId: string
  readonly game: string
  readonly currency: string
  readonly totalValue: number
  readonly status: CheckoutStatus
  readonly expiresAt: Date
  readonly termsVersion: string
  readonly termsAcceptedAt: Date
  readonly orderIds: readonly string[]
  readonly createdAt: Date
  readonly updatedAt: Date
}

export class CheckoutError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CheckoutError"
  }
}

export type CreateCheckoutInput = {
  id: string
  token: string
  clientId: string
  game: string
  currency: string
  totalValue: number
  expiresAt: Date
  termsVersion: string
  termsAcceptedAt: Date
  orderIds: readonly string[]
  now: Date
}

function assertNonEmpty(value: string, field: string): string {
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new CheckoutError(`${field} must be non-empty`)
  }
  return trimmed
}

function assertCurrency(currency: string): string {
  if (currency !== "EGP" && currency !== "USD" && currency !== "USDT") {
    throw new CheckoutError("currency must be EGP, USD, or USDT")
  }
  return currency
}

function assertTotalValue(totalValue: number): number {
  if (!Number.isSafeInteger(totalValue) || totalValue <= 0) {
    throw new CheckoutError("totalValue must be a positive safe integer")
  }
  return totalValue
}

function assertDate(value: Date, field: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new CheckoutError(`${field} must be a valid Date`)
  }
  return new Date(value.getTime())
}

function assertOrderIds(orderIds: readonly string[]): readonly string[] {
  if (orderIds.length === 0) {
    throw new CheckoutError("orderIds must contain at least one order")
  }
  const seen = new Set<string>()
  const normalized = orderIds.map((orderId) => {
    const trimmed = assertNonEmpty(orderId, "orderId")
    if (seen.has(trimmed)) {
      throw new CheckoutError("orderIds must not contain duplicates")
    }
    seen.add(trimmed)
    return trimmed
  })
  return Object.freeze(normalized)
}

function freezeCheckout(checkout: Checkout): Checkout {
  return Object.freeze({
    ...checkout,
    orderIds: Object.freeze([...checkout.orderIds]),
  })
}

export function createCheckout(input: CreateCheckoutInput): Checkout {
  const id = assertNonEmpty(input.id, "id")
  const token = assertNonEmpty(input.token, "token")
  const clientId = assertNonEmpty(input.clientId, "clientId")
  const game = assertNonEmpty(input.game, "game")
  const termsVersion = assertNonEmpty(input.termsVersion, "termsVersion")
  const currency = assertCurrency(input.currency)
  const totalValue = assertTotalValue(input.totalValue)
  const now = assertDate(input.now, "now")
  const expiresAt = assertDate(input.expiresAt, "expiresAt")
  const termsAcceptedAt = assertDate(input.termsAcceptedAt, "termsAcceptedAt")

  if (expiresAt.getTime() <= now.getTime()) {
    throw new CheckoutError("expiresAt must be after createdAt")
  }

  const orderIds = assertOrderIds(input.orderIds)

  return freezeCheckout({
    id,
    token,
    clientId,
    game,
    currency,
    totalValue,
    status: "AWAITING_PAYMENT",
    expiresAt,
    termsVersion,
    termsAcceptedAt,
    orderIds,
    createdAt: now,
    updatedAt: now,
  })
}

export function markCheckoutPaid(checkout: Checkout, now: Date): Checkout {
  const paidAt = assertDate(now, "now")
  if (checkout.status === "PAID") {
    return checkout
  }
  return freezeCheckout({
    ...checkout,
    status: "PAID",
    updatedAt: paidAt,
  })
}

export function isCheckoutExpired(checkout: Checkout, now: Date): boolean {
  const at = assertDate(now, "now")
  return at.getTime() >= checkout.expiresAt.getTime()
}
