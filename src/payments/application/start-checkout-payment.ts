/**
 * Starts a payment for a checkout awaiting payment, charging through the
 * selected provider and persisting a pending checkout-owned payment.
 */
import type { Checkout } from "@/checkout/domain/checkout"
import { money, type CurrencyCode } from "@/shared/money"
import { payment, type Payment, type PaymentProviderName } from "../domain/payment"
import { PaymentError } from "../domain/payment-error"
import type { PaymentProvider } from "../ports/payment-provider"
import type { PaymentRepository } from "../ports/payment-repository"

export type StartCheckoutPaymentInput = {
  readonly checkout: Checkout
  readonly provider: PaymentProviderName
  readonly returnUrl: string
}

export type StartCheckoutPaymentResult =
  | { readonly ok: true; readonly payment: Payment; readonly redirectUrl: string }
  | { readonly ok: false; readonly error: "already_paid" | "invalid_status" | "invalid_total" | "provider_failed" }

function redirectUrlFor(p: Payment): string {
  if (p.providerReference.startsWith("fake_")) return `/checkout/fake/${p.providerReference}`
  throw new PaymentError("A pending payment cannot be resumed")
}

export function createStartCheckoutPayment(deps: {
  providers: Record<PaymentProviderName, PaymentProvider>
  payments: PaymentRepository
  newId: () => string
}): (input: StartCheckoutPaymentInput) => Promise<StartCheckoutPaymentResult> {
  return async (input) => {
    if (input.checkout.status !== "AWAITING_PAYMENT") {
      return { ok: false, error: "invalid_status" }
    }
    if (!Number.isSafeInteger(input.checkout.totalValue) || input.checkout.totalValue <= 0) {
      return { ok: false, error: "invalid_total" }
    }

    const existing = await deps.payments.findByCheckoutId(input.checkout.id)
    if (existing?.status === "PAID") {
      return { ok: false, error: "already_paid" }
    }
    if (existing?.status === "PENDING") {
      return { ok: true, payment: existing, redirectUrl: redirectUrlFor(existing) }
    }

    const amount = money(input.checkout.totalValue, input.checkout.currency as CurrencyCode)
    let chargeResult
    try {
      chargeResult = await deps.providers[input.provider].charge({
        reference: input.checkout.id,
        amount,
        returnUrl: input.returnUrl,
      })
    } catch {
      return { ok: false, error: "provider_failed" }
    }

    const p = payment({
      id: deps.newId(),
      checkoutId: input.checkout.id,
      provider: input.provider,
      providerReference: chargeResult.providerReference,
      amount,
      status: "PENDING",
    })
    await deps.payments.save(p)
    return { ok: true, payment: p, redirectUrl: chargeResult.redirectUrl }
  }
}
