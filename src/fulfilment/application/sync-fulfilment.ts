/**
 * Synchronizes a fulfilling order with distributor status, consuming treasury
 * on completion or refunding on failure.
 */
import { Order, apply, withReserveOverflow } from "@/ordering"
import { OrderRepository } from "@/ordering"
import { Distributor } from "../ports/distributor"
import { FulfilmentError } from "../domain/fulfilment-error"
import type { ProductReserveLedger, TreasuryService } from "@/treasury"
import { usdtMilliFromUsdMinor } from "@/shared/usdt"
import { applyActualCost, resolveCostToConsumeUsdtValue } from "./cost-to-consume"

export function createSyncFulfilment(deps: { orders: OrderRepository; distributor: Distributor; treasury: Pick<TreasuryService, "consumeForOrder">; refund: (order: Order) => Promise<Order>; productReserveLedger?: Pick<ProductReserveLedger, "allocateOrderEarnings"> }): (order: Order) => Promise<Order> {
  return async (order: Order): Promise<Order> => {
    if (order.status !== "FULFILLING") {
      return order
    }
    if (!order.distributorOrderId) {
      throw new FulfilmentError("Order has no distributor order id")
    }
    const got = await deps.distributor.getOrder({ distributorOrderId: order.distributorOrderId!, game: order.product.game })
    if (got.status === "COMPLETED") {
      const catalogueCostUsdtValue = order.costValue == null ? null : order.costValue
      const distributorPriceUsdtValue = got.priceUsdtValue ?? (got.priceValue == null ? null : usdtMilliFromUsdMinor(got.priceValue))
      const costToConsume = resolveCostToConsumeUsdtValue(distributorPriceUsdtValue, catalogueCostUsdtValue)
      let actual = order
      if (costToConsume != null) {
        const consumption = await deps.treasury.consumeForOrder({
          orderId: order.id,
          costUsdtValue: costToConsume,
        })
        actual = applyActualCost(order, costToConsume, consumption.basisEgpValue)
        if (deps.productReserveLedger) {
          const reserveShareValue = order.reserveShareValue ?? order.guardSurchargeValue ?? 0
          if (reserveShareValue !== 0) {
            const allocation = await deps.productReserveLedger.allocateOrderEarnings({
              orderId: actual.id,
              productId: order.product.id,
              currency: order.price.currency,
              costValue: actual.costValue ?? order.product.cost.value,
              reserveShareValue,
            })
            if (allocation !== null) {
              actual = withReserveOverflow(actual, allocation.overflowValue)
            }
          }
        }
      }
      const next = apply(actual, "DELIVERY_SUCCEEDED")
      await deps.orders.update(next)
      return next
    }
    if (got.status === "FAILED") {
      const next = apply(order, "DELIVERY_FAILED")
      await deps.orders.update(next)
      return await deps.refund(next)
    }
    return order
  }
}