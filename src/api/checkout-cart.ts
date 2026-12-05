/**
 * Read-only multi-line checkout quote. Resolves checkout context once, prices
 * each line, expands quantities into order drafts, and computes promo/total
 * values without writing orders, checkouts, payments, or redeeming promos.
 */

import type { Container } from "@/container"
import { MAX_QUANTITY } from "@/cart/domain/cart"
import { quoteOrder } from "@/ordering/application/quote-order"
import { allocateCheckoutDiscount, normalizeCode, type PromoCode } from "@/promos"
import type { CheckoutError } from "./contracts"
import {
  methodCurrency,
  priceCheckoutLine,
  resolveCheckoutContext,
  type CheckoutLineErrorCode,
  type CheckoutLineOk,
} from "./checkout-line"
import type { CheckoutDeps, CheckoutViewer } from "./checkout"
import type { PlaceOrderInput } from "@/ordering/application/place-order"

export type CheckoutCartInput = {
  items: readonly { productId: string; quantity: number }[]
  method: "egp" | "usdt" | "coins"
  profileId?: string
  userId?: string
  serverId?: string
  promoCode?: string | null
  locale: string
  termsAccepted: boolean
}

export type CheckoutCartQuoteItem = {
  readonly productId: string
  readonly quantity: number
  readonly unitPriceValue: number
  readonly discountValue: number
  readonly lineTotalValue: number
  readonly orderCount: number
}

export type CheckoutCartQuote = {
  readonly currency: string
  readonly subtotalValue: number
  readonly discountValue: number
  readonly totalValue: number
  readonly orderCount: number
  readonly items: readonly CheckoutCartQuoteItem[]
}

export type CheckoutCartError =
  | "items"
  | "quantity"
  | "duplicate"
  | "currency"
  | "game"
  | "promo-allocation"
  | CheckoutLineErrorCode
  | CheckoutError

export type CheckoutCartResult =
  | { readonly ok: true; readonly quote: CheckoutCartQuote }
  | { readonly ok: false; readonly error: CheckoutCartError; readonly item?: string }

export type CheckoutPlanDraft = {
  readonly input: PlaceOrderInput
  readonly productId: string
  readonly game: string
  readonly discountValue: number
  readonly finalPriceValue: number
  readonly currency: string
}

export type CheckoutPlan = {
  readonly quote: CheckoutCartQuote
  readonly drafts: readonly CheckoutPlanDraft[]
  readonly promo: PromoCode | null
  readonly clientId: string
  readonly game: string
  readonly currency: string
  readonly totalValue: number
  readonly termsVersion: string
  readonly termsAcceptedAt: string
}

export type CheckoutPlanResult =
  | { readonly ok: true; readonly plan: CheckoutPlan }
  | { readonly ok: false; readonly error: CheckoutCartError; readonly item?: string }

type OrderDraft = {
  readonly itemIndex: number
  readonly productId: string
  readonly game: string
  readonly line: CheckoutLineOk
  readonly input: PlaceOrderInput
  readonly priceValue: number
  readonly currency: string
  readonly costValue: number
}

function isValidQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY
}

async function resolveValidatedPromo(
  c: Container,
  promoCodeRaw: string | null | undefined,
): Promise<PromoCode | null> {
  const raw = (promoCodeRaw ?? "").trim()
  if (raw === "") return null
  const normalized = normalizeCode(raw)
  const promos = await c.promos.listAll()
  return promos.find((promo) => promo.code === normalized) ?? null
}

export async function planCheckout(
  c: Container,
  viewer: CheckoutViewer,
  input: CheckoutCartInput,
  deps: CheckoutDeps,
): Promise<CheckoutPlanResult> {
  if (input.items.length < 1) {
    return { ok: false, error: "items" }
  }

  const seen = new Set<string>()
  for (const item of input.items) {
    if (!isValidQuantity(item.quantity)) {
      return { ok: false, error: "quantity", item: item.productId }
    }
    if (seen.has(item.productId)) {
      return { ok: false, error: "duplicate", item: item.productId }
    }
    seen.add(item.productId)
  }

  const contextResult = await resolveCheckoutContext(c, viewer, {
    termsAccepted: input.termsAccepted,
    method: input.method,
    promoCode: input.promoCode ?? "",
  }, deps)
  if (!contextResult.ok) return contextResult

  const lineResults: CheckoutLineOk[] = []
  for (const item of input.items) {
    const line = await priceCheckoutLine(c, contextResult.context, {
      productId: item.productId,
      quantity: item.quantity,
      profileId: input.profileId,
      userId: input.userId,
      serverId: input.serverId,
    })
    if (!line.ok) {
      return { ok: false, error: line.error, item: item.productId }
    }
    lineResults.push(line)
  }

  const drafts: OrderDraft[] = []
  for (let itemIndex = 0; itemIndex < input.items.length; itemIndex++) {
    const item = input.items[itemIndex]
    const line = lineResults[itemIndex]
    const baseQuote = quoteOrder({
      product: line.product,
      markup: line.buyerMarkup,
      promo: null,
      pricing: line.pricing,
      confirmedSellPrice: line.confirmedSellPrice,
    })
    const priceValue = baseQuote.finalPrice.value
    const currency = baseQuote.finalPrice.currency
    const costValue = line.placeOrderInput.product.cost.value

    for (let i = 0; i < item.quantity; i++) {
      drafts.push({
        itemIndex,
        productId: item.productId,
        game: line.product.game,
        line,
        input: line.placeOrderInput,
        priceValue,
        currency,
        costValue,
      })
    }
  }

  const currency = drafts[0]?.currency
  if (!currency) return { ok: false, error: "items" }

  const game = drafts[0]?.game
  if (!game) return { ok: false, error: "items" }
  for (const draft of drafts) {
    if (draft.game !== game) {
      return { ok: false, error: "game", item: draft.productId }
    }
  }

  // Every draft must be priced in the chosen method's currency; no conversion.
  // A line without a price in that currency blocks the checkout with the
  // offending item.
  const expectedCurrency = methodCurrency(input.method)
  for (const draft of drafts) {
    if (draft.currency !== expectedCurrency) {
      return { ok: false, error: "price", item: draft.productId }
    }
  }

  let discounts: readonly number[]
  let validatedPromo: PromoCode | null = null
  const promoRaw = (input.promoCode ?? "").trim()
  if (promoRaw === "") {
    discounts = drafts.map(() => 0)
  } else {
    const resolvedPromo = await resolveValidatedPromo(c, input.promoCode)
    if (resolvedPromo === null) {
      return { ok: false, error: "promo-unknown" }
    }
    validatedPromo = resolvedPromo

    const firstPromoCode = lineResults[0]?.promoCode ?? null
    if (firstPromoCode !== promoRaw) {
      return { ok: false, error: "promo-unknown" }
    }
    for (const line of lineResults) {
      if (line.promoCode !== firstPromoCode) {
        return { ok: false, error: "promo-unknown" }
      }
    }

    if (validatedPromo.kind === "PERCENT") {
      discounts = drafts.map((draft) => {
        const quoted = quoteOrder({
          product: draft.line.product,
          markup: draft.line.buyerMarkup,
          promo: validatedPromo,
          pricing: draft.line.pricing,
          confirmedSellPrice: draft.line.confirmedSellPrice,
        })
        return quoted.discountValue ?? 0
      })
    } else {
      const allocation = allocateCheckoutDiscount({
        promo: validatedPromo,
        lines: drafts.map((draft) => ({ priceValue: draft.priceValue, costValue: draft.costValue })),
        currency,
      })
      if (!allocation.ok) {
        return { ok: false, error: "promo-allocation" }
      }
      discounts = allocation.discounts
    }
  }

  const subtotalValue = drafts.reduce((sum, draft) => sum + draft.priceValue, 0)
  const discountValue = discounts.reduce((sum, value) => sum + value, 0)
  const totalValue = drafts.reduce((sum, draft, index) => sum + (draft.priceValue - discounts[index]), 0)
  if (totalValue <= 0) {
    return { ok: false, error: "promo-allocation" }
  }

  const items: CheckoutCartQuoteItem[] = input.items.map((item, itemIndex) => {
    let itemDiscount = 0
    let unitPriceValue = 0
    for (let draftIndex = 0; draftIndex < drafts.length; draftIndex++) {
      const draft = drafts[draftIndex]
      if (draft.itemIndex !== itemIndex) continue
      unitPriceValue = draft.priceValue
      itemDiscount += discounts[draftIndex]
    }
    const lineTotalValue = unitPriceValue * item.quantity - itemDiscount
    return {
      productId: item.productId,
      quantity: item.quantity,
      unitPriceValue,
      discountValue: itemDiscount,
      lineTotalValue,
      orderCount: item.quantity,
    }
  })

  const quote: CheckoutCartQuote = {
    currency,
    subtotalValue,
    discountValue,
    totalValue,
    orderCount: drafts.length,
    items,
  }

  const clientId = lineResults[0]?.clientId ?? ""

  const firstDraft = drafts[0]
  const termsVersion = firstDraft.input.termsVersion ?? contextResult.context.termsVersion
  const termsAcceptedAt = firstDraft.input.termsAcceptedAt ?? contextResult.context.termsAcceptedAt

  const planDrafts: CheckoutPlanDraft[] = drafts.map((draft, index) => ({
    input: draft.input,
    productId: draft.productId,
    game: draft.game,
    discountValue: discounts[index],
    finalPriceValue: draft.priceValue - discounts[index],
    currency: draft.currency,
  }))

  const plan: CheckoutPlan = {
    quote,
    drafts: planDrafts,
    promo: validatedPromo,
    clientId,
    game,
    currency,
    totalValue,
    termsVersion,
    termsAcceptedAt,
  }

  return { ok: true, plan }
}

export async function quoteCheckout(
  c: Container,
  viewer: CheckoutViewer,
  input: CheckoutCartInput,
  deps: CheckoutDeps,
): Promise<CheckoutCartResult> {
  const result = await planCheckout(c, viewer, input, deps)
  if (!result.ok) return result
  return { ok: true, quote: result.plan.quote }
}
