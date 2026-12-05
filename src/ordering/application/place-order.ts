/**
 * Places an order by quoting price, applying an optional promo, snapshotting
 * WAC/COGS and margin, then persisting the new order.
 */
import { Client } from "@/accounts"
import { Product } from "@/catalogue"
import { type ProductPricing } from "../domain/product-pricing"
import { Markup, type MarkupLayer } from "../domain/pricing"
import { Player } from "../domain/player"
import { Order, order } from "../domain/order"
import { OrderRepository } from "../ports/order-repository"
import { PromoRepository } from "@/promos"
import { usdtMilliFromUsdMinor } from "@/shared/usdt"
import { cogsEgpValue } from "@/treasury"
import { OrderSource } from "../domain/order-source"
import { quoteOrder } from "./quote-order"

export type ConfirmedSellPrice = {
  readonly levelKey: string
  readonly priceValue: number
  readonly reserveValue: number
  readonly profitValue: number
  readonly currency: string
}

export type AllocatedPromo = {
  readonly promoCodeId: string
  readonly discountValue: number
}

export type PlaceOrderInput = {
  client: Client
  product: Product
  player: Player
  markup: Markup
  coinValue: number
  promoCode: string | null
  allocatedPromo?: AllocatedPromo
  profileId: string
  playerName?: string | null
  termsVersion?: string | null
  termsAcceptedAt?: string | null
  source?: OrderSource
  pricing?: {
    readonly layer: MarkupLayer
    readonly formula: ProductPricing
    readonly guardPercent: number
    readonly maxEffectivePercent: number
  } | null
  confirmedSellPrice?: ConfirmedSellPrice | null
  checkoutId?: string
}

export function createPlaceOrder(deps: {
  orders: OrderRepository
  newId: () => string
  newToken: () => string
  promos: PromoRepository
  now: () => string
  wac: () => Promise<number>
}): (input: PlaceOrderInput) => Promise<{
  order: Order
  promoError: "unknown" | "inactive" | "expired" | "exhausted" | null
}> {
  return async (input: PlaceOrderInput): Promise<{
    order: Order
    promoError: "unknown" | "inactive" | "expired" | "exhausted" | null
  }> => {
    if (input.promoCode !== null && input.allocatedPromo !== undefined) {
      throw new RangeError("promoCode cannot be combined with allocatedPromo")
    }

    const id = deps.newId()

    let resolvedPromo: import("@/promos").PromoCode | null = null
    let promoError: "unknown" | "inactive" | "expired" | "exhausted" | null = null

    if (input.allocatedPromo === undefined && input.promoCode !== null) {
      const result = await deps.promos.redeem({
        code: input.promoCode,
        orderId: id,
        clientId: input.client.id,
        now: deps.now(),
      })
      if (result.ok) {
        resolvedPromo = result.promo
      } else {
        promoError = result.reason
      }
    }

    const quoted = quoteOrder({
      product: input.product,
      markup: input.markup,
      promo: resolvedPromo,
      discountOverride:
        input.allocatedPromo !== undefined
          ? { value: input.allocatedPromo.discountValue, promoCodeId: input.allocatedPromo.promoCodeId }
          : undefined,
      pricing: input.pricing
        ? {
            layer: input.pricing.layer,
            formula: input.pricing.formula,
            guardPercent: input.pricing.guardPercent,
            maxEffectivePercent: input.pricing.maxEffectivePercent,
          }
        : undefined,
      confirmedSellPrice: input.confirmedSellPrice ?? null,
    })

    const wacEgpValue = await deps.wac()
    const cogsEgpAmount = cogsEgpValue(
      usdtMilliFromUsdMinor(input.product.cost.value),
      wacEgpValue,
    )
    const confirmed = input.confirmedSellPrice ?? null
    const tradingMarginValue = quoted.finalPrice.value - input.product.cost.value
    const otherValue =
      confirmed !== null
        ? confirmed.priceValue - input.product.cost.value - confirmed.reserveValue - confirmed.profitValue
        : null

    const o = order({
      id,
      token: deps.newToken(),
      profileId: input.profileId,
      client: input.client,
      product: input.product,
      player: input.player,
      price: quoted.finalPrice,
      costValue: input.product.cost.value,
      costUsdtValue: null,
      discountValue: quoted.discountValue,
      promoCodeId: quoted.promoCodeId,
      playerName: input.playerName,
      wacEgpValue,
      cogsEgpValue: cogsEgpAmount,
      tradingMarginValue,
      coinValue: input.coinValue,
      markupPercent: input.markup.percent,
      termsVersion: input.termsVersion,
      termsAcceptedAt: input.termsAcceptedAt,
      source: input.source,
      checkoutId: input.checkoutId,
      pricingTrace: quoted.pricingTrace,
      guardSurchargeValue: quoted.guardSurchargeValue,
      sellPriceLevelKey: confirmed?.levelKey ?? null,
      reserveShareValue: confirmed?.reserveValue ?? null,
      profitShareValue: confirmed?.profitValue ?? null,
      otherValue,
    })
    await deps.orders.save(o)
    return { order: o, promoError }
  }
}
