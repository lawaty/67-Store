/**
 * Fake-payment read and confirmation shapes used by the world client.
 */
import type { MoneyDto } from "./money"

export type FakePaymentViewDto = {
  readonly amount: MoneyDto
  readonly provider: "PAYMOB" | "CRYPTO" | "COINS"
  readonly purpose: "order" | "funding"
}

export type FakePaymentConfirmDto = {
  readonly ok: boolean
  readonly redirectUrl: string | null
}
