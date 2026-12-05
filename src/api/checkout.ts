/**
 * Executes storefront checkout: validates product/player/promo, prices and
 * places the order, and starts payment or fulfills coin-funded orders.
 */

import type { Container } from "@/container"
import { apply } from "@/ordering"
import type { Order } from "@/ordering"
import { coinsForUsdValue } from "@/treasury"

import type { CheckoutError, CheckoutResultDto } from "./contracts"
import { checkoutLineFromInput, priceCheckoutLine, resolveCheckoutContext } from "./checkout-line"

export type CheckoutViewer = {
  readonly accountId: string | null
  readonly clientId: string | null
}

export type CheckoutMethod = "egp" | "usdt" | "coins"

export type CheckoutInput = {
  readonly productId: string
  readonly method: CheckoutMethod
  readonly profileId: string
  readonly userId: string
  readonly serverId: string
  readonly promoCode: string
  readonly locale: string
  readonly termsAccepted: boolean
}

export type CheckoutDeps = {
  readonly newId: () => string
  readonly now?: () => Date
}

export async function checkout(
  c: Container,
  viewer: CheckoutViewer,
  input: CheckoutInput,
  deps: CheckoutDeps,
): Promise<CheckoutResultDto> {
  const contextResult = await resolveCheckoutContext(c, viewer, input, deps)
  if (!contextResult.ok) return contextResult

  const line = await priceCheckoutLine(c, contextResult.context, checkoutLineFromInput(input))
  if (!line.ok) return { ok: false, error: line.error }

  const placed = await c.placeOrder(line.placeOrderInput)

  if (placed.promoError !== null) {
    try {
      await c.orders.update(apply(placed.order, "DELIVERY_FAILED"))
    } catch {
      // The order's terminal state is best-effort; the promo error is the answer.
    }
    return { ok: false, error: (`promo-${placed.promoError}`) as CheckoutError }
  }

  if (placed.order.markupPercent !== line.resolvedMarkup) {
    throw new Error("markup snapshot mismatch")
  }

  let awaiting: Order
  try {
    awaiting = await c.requestOrderPayment({ orderId: placed.order.id })
  } catch {
    // Compatibility path for containers without the newer payment-request use case.
    const awaitingBase = apply(placed.order, "REQUEST_PAYMENT")
    const coinsConsumedPayment = coinsForUsdValue(awaitingBase.price.value, line.coinValue)
    awaiting = Object.freeze({ ...awaitingBase, coinsConsumed: coinsConsumedPayment }) as Order
    await c.orders.update(awaiting)
  }

  if (input.method === "coins") {
    if (contextResult.context.session === null) return { ok: false, error: "login" }
    const paid = await c.payWithCoins({ orderId: awaiting.id })
    if (!paid.ok) {
      if (paid.error === "coins") return { ok: false, error: "coins" }
      return { ok: false, error: "unavailable" }
    }
    try {
      await c.fulfilOrder(paid.order)
    } catch (error) {
      console.error("coins fulfilment failed", error)
    }
    return { ok: true, redirectUrl: `/order/${awaiting.token}` }
  }

  try {
    const started = await c.startPayment({
      order: awaiting,
      provider: contextResult.context.provider,
      returnUrl: `/order/${awaiting.token}`,
    })
    return { ok: true, redirectUrl: started.redirectUrl }
  } catch {
    return { ok: false, error: "payment", redirectUrl: `/order/${awaiting.token}` }
  }
}
