/**
 * Defines the public checkout receipt boundary shapes. The receipt is
 * token-addressed and exposes only buyer-facing order data.
 */
import type { OrderStatusDto } from "./order"

export type ReceiptMoneyDto = {
  readonly value: number
  readonly currency: string
}

export type CheckoutReceiptOrderDto = {
  readonly status: OrderStatusDto
  readonly productName: string
  readonly player: { readonly userId: string; readonly serverId: string }
  readonly price: ReceiptMoneyDto
  readonly discount: ReceiptMoneyDto | null
  readonly promoCode: string | null
}

export type CheckoutReceiptDto = {
  readonly token: string
  readonly game: string
  readonly status: "AWAITING_PAYMENT" | "PAID"
  readonly total: ReceiptMoneyDto
  readonly orders: readonly CheckoutReceiptOrderDto[]
}

export type ReceiptPaymentError =
  | "not_found"
  | "already_paid"
  | "invalid_status"
  | "invalid_total"
  | "provider_failed"

export type ReceiptPaymentResultDto =
  | { readonly ok: true; readonly redirectUrl: string }
  | { readonly ok: false; readonly error: ReceiptPaymentError }
