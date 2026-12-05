import { Order, apply } from "../domain/order"
import { OrderRepository } from "../ports/order-repository"
import { coinsForUsdValue } from "@/treasury"

/**
 * Requests payment for an order by transitioning it to AWAITING_PAYMENT and
 * computing the coins consumed for the order's price.
 */
export function createRequestOrderPayment(deps: { orders: OrderRepository }): (input: { orderId: string }) => Promise<Order> {
  return async ({ orderId }: { orderId: string }): Promise<Order> => {
    const order = await deps.orders.findById(orderId)
    if (order === null) {
      throw new Error(`Order ${orderId} not found`)
    }

    if (order.status !== "CREATED") {
      throw new Error(`Cannot request payment for an order in ${order.status}`)
    }

    if (order.coinValue === null) {
      throw new Error(`Cannot request payment for an order with no coin value`)
    }

    const coinsConsumed = coinsForUsdValue(order.price.value, order.coinValue)
    const next = { ...apply(order, "REQUEST_PAYMENT"), coinsConsumed }
    await deps.orders.update(next)
    return next
  }
}