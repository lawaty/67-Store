/**
 * Settles a checkout-owned payment: marks the checkout and every order it owns
 * paid together in one transaction. The payment belongs to the checkout as a
 * whole, so it is never attached to an individual order. The payment status is
 * the idempotency guard, and a repeated settlement is a no-op.
 */
import type { Checkout } from "../domain/checkout"
import { markCheckoutPaid } from "../domain/checkout"
import type { CheckoutRepository } from "../ports/checkout-repository"
import type { Order, OrderRepository } from "@/ordering"
import { apply } from "@/ordering"
import type { Payment, PaymentRepository } from "@/payments"
import { canTransition } from "@/payments"

export type ConfirmCheckoutPaymentInput = {
  readonly payment: Payment
  readonly checkout: Checkout
}

export type ConfirmCheckoutPaymentResult = {
  readonly checkout: Checkout
  readonly orders: readonly Order[]
  readonly changed: boolean
}

export type CheckoutPaymentTransaction = {
  readonly checkouts: CheckoutRepository
  readonly orders: OrderRepository
  readonly payments: PaymentRepository
}

export function createConfirmCheckoutPayment(deps: {
  runInTransaction: <T>(fn: (tx: CheckoutPaymentTransaction) => Promise<T>) => Promise<T>
  now: () => Date
}): (input: ConfirmCheckoutPaymentInput) => Promise<ConfirmCheckoutPaymentResult> {
  return async (input) =>
    deps.runInTransaction(async (tx) => {
      let changed = false

      // PAID is terminal, so a repeated webhook never re-applies. An EXPIRED or
      // FAILED payment may still settle when the provider captures it late.
      if (canTransition(input.payment.status, "PAID")) {
        await tx.payments.markStatus(input.payment.provider, input.payment.providerReference, "PAID")
        changed = true
      }

      const current = (await tx.checkouts.findById(input.checkout.id)) ?? input.checkout
      const checkout = markCheckoutPaid(current, deps.now())
      if (checkout !== current) {
        await tx.checkouts.save(checkout)
        changed = true
      }

      const orders: Order[] = []
      for (const orderId of checkout.orderIds) {
        const order = await tx.orders.findById(orderId)
        if (order === null) {
          throw new Error(`Checkout ${checkout.id} references missing order ${orderId}`)
        }
        if (order.status === "AWAITING_PAYMENT") {
          const paid = apply(order, "PAYMENT_CONFIRMED")
          await tx.orders.update(paid, "AWAITING_PAYMENT")
          orders.push(paid)
          changed = true
        } else {
          orders.push(order)
        }
      }

      return { checkout, orders, changed }
    })
}
