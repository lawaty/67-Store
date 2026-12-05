/**
 * Debits wallet coins for an order and records a paid COINS payment idempotently,
 * so double-click and crash-retry do not move money twice.
 */
import { OrderRepository, StaleOrder } from "@/ordering"
import { Order, apply, attachPayment } from "@/ordering"
import { WalletRepository } from "@/wallet"
import { PaymentRepository } from "../ports/payment-repository"
import { payment } from "../domain/payment"

export type PayWithCoinsResult =
  | { ok: true; order: Order }
  | { ok: false; error: "not-found" | "status" | "coins" | "conflict" }

export function createPayWithCoins(deps: {
  orders: OrderRepository
  wallets: WalletRepository
  payments: PaymentRepository
  newId: () => string
}) {
  return async ({ orderId }: { orderId: string }): Promise<PayWithCoinsResult> => {
    const order = await deps.orders.findById(orderId)
    if (order === null) {
      return { ok: false, error: "not-found" }
    }
    const coinsRef = "coins:" + order.id
    if (order.status === "PAID" && order.paymentReference === coinsRef) {
      return { ok: true, order }
    }
    if (order.status !== "AWAITING_PAYMENT") {
      return { ok: false, error: "status" }
    }
    if (order.coinsConsumed === null || order.coinsConsumed <= 0) {
      return { ok: false, error: "coins" }
    }
    const debit = await deps.wallets.debitOnce(order.client.id, order.coinsConsumed, "order:" + order.id)
    if (debit === "insufficient") {
      return { ok: false, error: "coins" }
    }

    const existingPayment = await deps.payments.findByProviderReference("COINS", coinsRef)
    if (existingPayment === null) {
      await deps.payments.save(
        payment({
          id: deps.newId(),
          orderId: order.id,
          provider: "COINS",
          providerReference: coinsRef,
          amount: order.price,
          status: "PAID",
        }),
      )
    }

    const next = Object.freeze({
      ...apply(attachPayment(order, coinsRef), "PAYMENT_CONFIRMED"),
      coinsCharged: order.coinsConsumed,
      coinsConsumed: order.coinsConsumed,
    })
    try {
      await deps.orders.update(next, "AWAITING_PAYMENT")
    } catch (e) {
      if (e instanceof StaleOrder) {
        const reloaded = await deps.orders.findById(orderId)
        if (reloaded !== null && reloaded.status === "PAID" && reloaded.paymentReference === coinsRef) {
          return { ok: true, order: reloaded }
        }
        return { ok: false, error: "conflict" }
      }
      throw e
    }
    return { ok: true, order: next }
  }
}
