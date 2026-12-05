/**
 * Debits wallet coins once for a whole checkout and settles the checkout-owned
 * payment atomically. The debit is checkout-level (one balance move for the
 * checkout total), not per-order and not a provider redirect.
 */
import type { Checkout } from "@/checkout/domain/checkout"
import type { CheckoutRepository } from "@/checkout/ports/checkout-repository"
import { createConfirmCheckoutPayment } from "@/checkout/application/confirm-checkout-payment"
import type { OrderRepository } from "@/ordering"
import type { WalletRepository } from "@/wallet"
import { money, type CurrencyCode } from "@/shared/money"
import { coinsForUsdValue } from "@/treasury"
import { payment, type Payment } from "../domain/payment"
import type { PaymentRepository } from "../ports/payment-repository"
import type { StartCheckoutPaymentResult } from "./start-checkout-payment"

export type PayCheckoutWithCoinsInput = {
  readonly checkout: Checkout
}

export type CheckoutCoinsTransaction = {
  readonly checkouts: CheckoutRepository
  readonly orders: OrderRepository
  readonly payments: PaymentRepository
  readonly wallets: WalletRepository
}

function coinsReference(checkoutId: string): string {
  return `coins:checkout:${checkoutId}`
}

function coinsReason(checkoutId: string): string {
  return `checkout:${checkoutId}`
}

function paidResult(p: Payment): StartCheckoutPaymentResult {
  return { ok: true, payment: p, redirectUrl: "" }
}

export function createPayCheckoutWithCoins(deps: {
  runInTransaction: <T>(fn: (tx: CheckoutCoinsTransaction) => Promise<T>) => Promise<T>
  newId: () => string
  now: () => Date
}): (input: PayCheckoutWithCoinsInput) => Promise<StartCheckoutPaymentResult> {
  return async (input) =>
    deps.runInTransaction(async (tx) => {
      const checkout = (await tx.checkouts.findById(input.checkout.id)) ?? input.checkout
      const ref = coinsReference(checkout.id)

      const existing = await tx.payments.findByCheckoutId(checkout.id)
      if (existing?.status === "PAID") {
        // Idempotent: already paid/settled. Reuse settlement to ensure orders/checkout are consistent.
        const settle = createConfirmCheckoutPayment({
          runInTransaction: async (fn) => fn(tx),
          now: deps.now,
        })
        await settle({ payment: existing, checkout })
        const settledPayment = (await tx.payments.findByProviderReference("COINS", ref)) ?? existing
        return paidResult(settledPayment)
      }
      if (existing?.status === "PENDING" && existing.provider !== "COINS") {
        // A non-coins payment is in flight; do not debit coins.
        return { ok: false, error: "provider_failed" }
      }

      if (checkout.status !== "AWAITING_PAYMENT") {
        return { ok: false, error: "invalid_status" }
      }

      if (!Number.isSafeInteger(checkout.totalValue) || checkout.totalValue <= 0) {
        return { ok: false, error: "invalid_total" }
      }

      // Reuse an existing COINS payment row for this checkout if present (crash recovery),
      // but only after ensuring the debit exists.
      const existingCoins = await tx.payments.findByProviderReference("COINS", ref)

      const firstOrder =
        checkout.orderIds.length > 0
          ? await tx.orders.findById(checkout.orderIds[0]!)
          : null
      const coinValue = firstOrder?.coinValue ?? null
      if (coinValue === null || !Number.isSafeInteger(coinValue) || coinValue <= 0) {
        return { ok: false, error: "provider_failed" }
      }
      const coins = coinsForUsdValue(checkout.totalValue, coinValue)

      const debit = await tx.wallets.debitOnce(checkout.clientId, coins, coinsReason(checkout.id))
      if (debit === "insufficient") {
        return { ok: false, error: "provider_failed" }
      }

      const p =
        existingCoins ??
        payment({
          id: deps.newId(),
          checkoutId: checkout.id,
          provider: "COINS",
          providerReference: ref,
          amount: money(checkout.totalValue, checkout.currency as CurrencyCode),
          status: "PENDING",
        })

      if (existingCoins === null) {
        await tx.payments.save(p)
      }

      // Reuse existing checkout settlement (marks payment PAID, checkout PAID, orders PAID) atomically in this tx.
      const settle = createConfirmCheckoutPayment({
        runInTransaction: async (fn) => fn(tx),
        now: deps.now,
      })
      await settle({ payment: p, checkout })

      const saved = (await tx.payments.findByProviderReference("COINS", ref)) ?? Object.freeze({ ...p, status: "PAID" as const })
      return paidResult(saved)
    })
}
