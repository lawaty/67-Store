/**
 * Atomically creates a checkout and its orders from a priced cart plan.
 * Reuses planCheckout for pricing/validation; writes only when the caller
 * confirms the quoted total.
 */

import type { Container } from "@/container"
import { CHECKOUT_PAYMENT_WINDOW_MS, createCheckout, type Checkout } from "@/checkout/domain/checkout"
import type { Order } from "@/ordering"
import type { PaymentProviderName, StartCheckoutPaymentResult } from "@/payments"
import type { PromoCode } from "@/promos"
import type { CheckoutCartError, CheckoutCartInput, CheckoutCartQuote, CheckoutPlan } from "./checkout-cart"
import { planCheckout } from "./checkout-cart"
import type { CheckoutDeps, CheckoutViewer } from "./checkout"

export type CheckoutCartConfirmInput = CheckoutCartInput & { readonly expectedTotalValue: number }

export type CheckoutConfirmResult =
  | { readonly ok: true; readonly status: "price_changed"; readonly quote: CheckoutCartQuote }
  | {
      readonly ok: true
      readonly status: "created"
      readonly checkoutId: string
      readonly receiptToken: string
      readonly orders: readonly { readonly id: string; readonly number: string }[]
      readonly payment: StartCheckoutPaymentResult
    }
  | { readonly ok: false; readonly error: CheckoutCartError; readonly item?: string }

type CreatedCheckout = {
  readonly checkout: Checkout
  readonly orders: readonly Order[]
}

class PromoExhaustedError extends Error {
  readonly code = "promo-exhausted" as const
  constructor() {
    super("promo-exhausted")
    this.name = "PromoExhaustedError"
  }
}

function isValidExpectedTotal(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0
}

function nowDate(deps: CheckoutDeps): Date {
  return (deps.now ?? (() => new Date()))()
}

const pendingCheckouts = new Map<string, Promise<CheckoutConfirmResult>>()

function providerForMethod(method: CheckoutCartInput["method"]): PaymentProviderName {
  switch (method) {
    case "egp":
      return "PAYMOB"
    case "usdt":
      return "CRYPTO"
    case "coins":
      return "COINS"
  }
}

async function redeemCheckoutPromo(
  promos: {
    redeemForCheckout: (input: {
      code: string
      checkoutId: string
      clientId: string | null
      now: string
    }) => Promise<
      { ok: true; promo: PromoCode } | { ok: false; reason: "unknown" | "inactive" | "expired" | "exhausted" }
    >
  },
  promo: PromoCode,
  checkoutId: string,
  clientId: string | null,
  now: string,
): Promise<void> {
  const result = await promos.redeemForCheckout({
    code: promo.code,
    checkoutId,
    clientId,
    now,
  })
  if (!result.ok) {
    throw new PromoExhaustedError()
  }
}

export async function createCheckoutFromCart(
  c: Container,
  viewer: CheckoutViewer,
  input: CheckoutCartConfirmInput,
  deps: CheckoutDeps,
): Promise<CheckoutConfirmResult> {
  if (!isValidExpectedTotal(input.expectedTotalValue)) {
    return { ok: false, error: "price" }
  }

  const planned = await planCheckout(c, viewer, input, deps)
  if (!planned.ok) return planned

  const { plan } = planned
  if (plan.totalValue !== input.expectedTotalValue) {
    return { ok: true, status: "price_changed", quote: plan.quote }
  }

  const key = `${viewer.clientId ?? "guest"}:${plan.game}:${plan.totalValue}:${input.method}:${JSON.stringify(input.items)}:${input.promoCode ?? ""}`
  const inFlight = pendingCheckouts.get(key)
  if (inFlight !== undefined) {
    return inFlight
  }
  const run = commitCheckout(c, plan, input, deps)
  pendingCheckouts.set(key, run)
  try {
    return await run
  } finally {
    if (pendingCheckouts.get(key) === run) {
      pendingCheckouts.delete(key)
    }
  }
}

async function commitCheckout(
  c: Container,
  plan: CheckoutPlan,
  input: CheckoutCartConfirmInput,
  deps: CheckoutDeps,
): Promise<CheckoutConfirmResult> {
  const createdAt = nowDate(deps)

  try {
    const created = await c.withCheckoutTransaction(async (tx): Promise<CreatedCheckout> => {
      const checkoutId = deps.newId()
      const checkoutToken = deps.newId()
      const orders: Order[] = []

      for (const draft of plan.drafts) {
        const placed = await tx.placeOrder({
          ...draft.input,
          checkoutId,
          promoCode: plan.promo ? null : draft.input.promoCode,
          allocatedPromo: plan.promo
            ? { promoCodeId: plan.promo.id, discountValue: draft.discountValue }
            : undefined,
        })
        orders.push(placed.order)
      }

      const checkout = createCheckout({
        id: checkoutId,
        token: checkoutToken,
        clientId: plan.clientId,
        game: plan.game,
        currency: plan.currency,
        totalValue: plan.totalValue,
        expiresAt: new Date(createdAt.getTime() + CHECKOUT_PAYMENT_WINDOW_MS),
        termsVersion: plan.termsVersion,
        termsAcceptedAt: new Date(plan.termsAcceptedAt),
        orderIds: orders.map((o) => o.id),
        now: createdAt,
      })

      await tx.checkouts.save(checkout)

      if (plan.promo !== null) {
        await redeemCheckoutPromo(tx.promos, plan.promo, checkout.id, plan.clientId, createdAt.toISOString())
      }

      return { checkout, orders }
    })

    let payment: StartCheckoutPaymentResult
    try {
      if (input.method === "coins") {
        payment = await c.payCheckoutWithCoins({ checkout: created.checkout })
      } else {
        payment = await c.startCheckoutPayment({
          checkout: created.checkout,
          provider: providerForMethod(input.method),
          returnUrl: `/receipt/${created.checkout.token}`,
        })
      }
    } catch {
      // The checkout is already committed; represent an unexpected start
      // failure with the payment result's generic failure variant so the
      // buyer can retry from the receipt instead of losing the checkout.
      payment = { ok: false, error: "provider_failed" }
    }

    return {
      ok: true,
      status: "created",
      checkoutId: created.checkout.id,
      receiptToken: created.checkout.token,
      orders: created.orders.map((o) => ({ id: o.id, number: o.id })),
      payment,
    }
  } catch (e) {
    if (e instanceof PromoExhaustedError) {
      return { ok: false, error: "promo-exhausted" }
    }
    throw e
  }
}
