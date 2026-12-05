/**
 * Fulfils a paid order through the distributor, records treasury consumption on
 * delivery, and triggers a refund when delivery fails.
 */
import { Order, apply, attachDistributorOrder, withReserveOverflow } from "@/ordering"
import { OrderRepository } from "@/ordering"
import { Distributor } from "../ports/distributor"
import { FulfilmentError } from "../domain/fulfilment-error"
import type { ProductReserveLedger, TreasuryService } from "@/treasury"
import { usdtMilliFromUsdMinor } from "@/shared/usdt"
import { applyActualCost, resolveCostToConsumeUsdtValue } from "./cost-to-consume"

export function createFulfilOrder(deps: { orders: OrderRepository; distributor: Distributor; treasury: Pick<TreasuryService, "consumeForOrder">; refund: (order: Order) => Promise<Order>; productReserveLedger?: Pick<ProductReserveLedger, "allocateOrderEarnings"> }): (order: Order) => Promise<Order> {
  return async (order: Order): Promise<Order> => {
    if (order.status !== "PAID") {
      throw new FulfilmentError(`Cannot fulfil an order in ${order.status}`)
    }
    const placed = await deps.distributor.placeOrder({ orderId: order.id, game: order.product.game, product: order.product, player: order.player })
    let base = apply(order, "FULFILMENT_STARTED")
    if (placed.distributorOrderId !== "") {
      base = attachDistributorOrder(base, placed.distributorOrderId)
    }
    let next = base
    if (placed.status === "COMPLETED") {
      next = apply(base, "DELIVERY_SUCCEEDED")
    } else if (placed.status === "FAILED") {
      next = apply(base, "DELIVERY_FAILED")
    }
    const catalogueCostUsdtValue = order.costValue == null ? null : order.costValue
    const distributorPriceUsdtValue = placed.priceUsdtValue ?? (placed.priceValue == null ? null : usdtMilliFromUsdMinor(placed.priceValue))
    const costToConsume = resolveCostToConsumeUsdtValue(distributorPriceUsdtValue, catalogueCostUsdtValue)
    if (next.status === "DELIVERED" && costToConsume != null) {
      const consumption = await deps.treasury.consumeForOrder({
        orderId: order.id,
        costUsdtValue: costToConsume,
      })
      next = applyActualCost(next, costToConsume, consumption.basisEgpValue)
      if (deps.productReserveLedger) {
        const reserveShareValue = order.reserveShareValue ?? order.guardSurchargeValue ?? 0
        if (reserveShareValue !== 0) {
          const allocation = await deps.productReserveLedger.allocateOrderEarnings({
            orderId: next.id,
            productId: order.product.id,
            currency: order.price.currency,
            costValue: next.costValue ?? order.product.cost.value,
            reserveShareValue,
          })
          if (allocation !== null) {
            next = withReserveOverflow(next, allocation.overflowValue)
          }
        }
      }
    }
    await deps.orders.update(next)
    if (next.status === "FAILED") {
      next = await deps.refund(next)
    }
    return next
  }
}