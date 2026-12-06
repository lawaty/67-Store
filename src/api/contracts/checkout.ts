/**
 * Defines the API boundary for checkout outcomes, enumerating stable checkout
 * error codes and the success redirect result.
 */

export type CheckoutError =
  | "player"
  | "promo-unknown"
  | "promo-inactive"
  | "promo-expired"
  | "promo-exhausted"
  | "coins"
  | "login"
  | "product"
  | "price"
  | "coverage"
  | "unavailable"
  | "payment"
  | "terms"
  | "unpriced"
  | "level-price"

export type CheckoutResultDto =
  | { readonly ok: true; readonly redirectUrl: string }
  | { readonly ok: false; readonly error: CheckoutError; readonly redirectUrl?: string }

export type CheckoutRequestDto = {
  readonly productId: string
  readonly method: "egp" | "usdt" | "coins"
  readonly profileId: string
  readonly userId: string
  readonly serverId: string
  readonly promoCode: string
  readonly locale: string
  readonly termsAccepted: boolean
}
