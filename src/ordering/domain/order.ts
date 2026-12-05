/**
 * Order aggregate: enforces identity and financial-snapshot invariants and the
 * order lifecycle. State transitions go through `apply`, which returns a new
 * order rather than mutating the old one.
 */
import { Client } from "@/accounts"
import { Money } from "../../shared/money"
import { OrderEvent, OrderStatus, InvalidTransition, transition } from "./order-status"
import { Player } from "./player"
import { Product } from "@/catalogue"
import { OrderSource, isOrderSource } from "./order-source"
import type { PricingTrace } from "./quote"

export type Order = {
  readonly id: string
  readonly token: string
  readonly profileId: string
  readonly client: Client
  readonly clientAccount?: { readonly id: string; readonly username: string; readonly email: string } | null
  readonly product: Product
  readonly player: Player
  readonly price: Money
  readonly status: OrderStatus
  readonly paymentReference: string | null
  readonly distributorOrderId: string | null
  readonly createdAt?: Date | string | null
  readonly discountValue?: number | null
  readonly costValue?: number | null
  readonly costUsdtValue?: number | null
  readonly promoCodeId?: string | null
  readonly playerName?: string | null
  readonly wacEgpValue: number | null
  readonly cogsEgpValue: number | null
  readonly tradingMarginValue: number | null
  readonly coinsCharged: number | null
  readonly coinValue: number | null
  readonly coinsConsumed: number | null
  readonly markupPercent: number | null
  readonly refundedAt: string | null
  readonly termsVersion: string | null
  readonly termsAcceptedAt: string | null
  readonly source: OrderSource
  readonly pricingTrace?: PricingTrace | null
  readonly guardSurchargeValue?: number | null
  readonly sellPriceLevelKey?: string | null
  readonly reserveShareValue?: number | null
  readonly profitShareValue?: number | null
  readonly reserveOverflowValue?: number | null
  readonly otherValue?: number | null
  readonly checkoutId?: string
}


export function order(input: { id: string; token: string; profileId: string; client: Client; clientAccount?: { readonly id: string; readonly username: string; readonly email: string } | null; product: Product; player: Player; price: Money; status?: OrderStatus; paymentReference?: string | null; distributorOrderId?: string | null; createdAt?: Date | string | null; discountValue?: number | null; costValue?: number | null; costUsdtValue?: number | null; promoCodeId?: string | null; playerName?: string | null; wacEgpValue?: number | null; cogsEgpValue?: number | null; tradingMarginValue?: number | null; coinsCharged?: number | null; coinValue?: number | null; coinsConsumed?: number | null; markupPercent: number | null; refundedAt?: string | null; termsVersion?: string | null; termsAcceptedAt?: string | null; source?: OrderSource; pricingTrace?: PricingTrace | null; guardSurchargeValue?: number | null; sellPriceLevelKey?: string | null; reserveShareValue?: number | null; profitShareValue?: number | null; reserveOverflowValue?: number | null; otherValue?: number | null; checkoutId?: string }): Order {
  const trimmedId = input.id.trim()
  if (trimmedId.length === 0) {
    throw new RangeError()
  }
  const trimmedToken = input.token.trim()
  if (trimmedToken.length === 0) {
    throw new RangeError()
  }
  const trimmedProfileId = input.profileId.trim()
  if (trimmedProfileId.length === 0) {
    throw new RangeError()
  }
  const wacEgpValue = input.wacEgpValue === undefined ? null : input.wacEgpValue
  if (wacEgpValue !== null && (!Number.isSafeInteger(wacEgpValue) || wacEgpValue < 0)) {
    throw new RangeError()
  }
  const cogsEgpValue = input.cogsEgpValue === undefined ? null : input.cogsEgpValue
  if (cogsEgpValue !== null && (!Number.isSafeInteger(cogsEgpValue) || cogsEgpValue < 0)) {
    throw new RangeError()
  }
  const tradingMarginValue = input.tradingMarginValue === undefined ? null : input.tradingMarginValue
  if (tradingMarginValue !== null && (!Number.isSafeInteger(tradingMarginValue) || tradingMarginValue < 0)) {
    throw new RangeError()
  }
  const coinsCharged = input.coinsCharged === undefined ? null : input.coinsCharged
  if (coinsCharged !== null && (!Number.isSafeInteger(coinsCharged) || coinsCharged <= 0)) {
    throw new RangeError()
  }
  const coinValue = input.coinValue === undefined ? null : input.coinValue
  if (coinValue !== null && (!Number.isSafeInteger(coinValue) || coinValue <= 0)) {
    throw new RangeError()
  }
  const coinsConsumed = input.coinsConsumed === undefined ? null : input.coinsConsumed
  if (coinsConsumed !== null && (!Number.isSafeInteger(coinsConsumed) || coinsConsumed < 0)) {
    throw new RangeError()
  }
  const costUsdtValue = input.costUsdtValue === undefined ? null : input.costUsdtValue
  if (costUsdtValue !== null && (!Number.isSafeInteger(costUsdtValue) || costUsdtValue < 0)) {
    throw new RangeError()
  }
  const markupPercent = input.markupPercent
  if (markupPercent !== null && (!Number.isSafeInteger(markupPercent) || markupPercent < 0)) {
    throw new RangeError()
  }
  const refundedAtRaw = input.refundedAt === undefined ? null : input.refundedAt
  const refundedAt = refundedAtRaw === null ? null : refundedAtRaw.trim()
  if (refundedAt !== null && refundedAt.length === 0) {
    throw new RangeError()
  }
  const termsVersionRaw = input.termsVersion
  const termsVersion =
    termsVersionRaw === undefined || termsVersionRaw === null ? null : termsVersionRaw.trim() === "" ? null : termsVersionRaw.trim()
  const termsAcceptedAtRaw = input.termsAcceptedAt
  const termsAcceptedAtTrimmed =
    termsAcceptedAtRaw === undefined || termsAcceptedAtRaw === null ? null : termsAcceptedAtRaw.trim()
  const termsAcceptedAt =
    termsAcceptedAtTrimmed === null || termsAcceptedAtTrimmed.length === 0 ? null : termsAcceptedAtTrimmed
  if (termsAcceptedAt !== null && !Number.isFinite(new Date(termsAcceptedAt).getTime())) {
    throw new RangeError()
  }
  if (input.source !== undefined && !isOrderSource(input.source)) {
    throw new Error("Invalid order source")
  }
  const guardSurchargeValue = input.guardSurchargeValue === undefined ? null : input.guardSurchargeValue
  if (guardSurchargeValue !== null && !Number.isSafeInteger(guardSurchargeValue)) {
    throw new RangeError()
  }
  const sellPriceLevelKeyRaw = input.sellPriceLevelKey === undefined ? null : input.sellPriceLevelKey
  const sellPriceLevelKey = sellPriceLevelKeyRaw === null ? null : sellPriceLevelKeyRaw.trim()
  if (sellPriceLevelKey !== null && sellPriceLevelKey.length === 0) {
    throw new RangeError()
  }
  const reserveShareValue = input.reserveShareValue === undefined ? null : input.reserveShareValue
  if (reserveShareValue !== null && (!Number.isSafeInteger(reserveShareValue) || (input.costValue ?? 0) + reserveShareValue < 0)) {
    throw new RangeError()
  }
  const profitShareValue = input.profitShareValue === undefined ? null : input.profitShareValue
  if (profitShareValue !== null && (!Number.isSafeInteger(profitShareValue) || profitShareValue < 0)) {
    throw new RangeError()
  }
  const reserveOverflowValue = input.reserveOverflowValue === undefined ? null : input.reserveOverflowValue
  if (reserveOverflowValue !== null && (!Number.isSafeInteger(reserveOverflowValue) || reserveOverflowValue < 0)) {
    throw new RangeError()
  }
  const otherValue = input.otherValue === undefined ? null : input.otherValue
  if (otherValue !== null && !Number.isSafeInteger(otherValue)) {
    throw new RangeError()
  }
  const pricingTrace = input.pricingTrace === undefined ? null : input.pricingTrace
  const checkoutIdRaw = input.checkoutId
  const checkoutId = checkoutIdRaw === undefined ? undefined : checkoutIdRaw.trim()
  if (checkoutId !== undefined && checkoutId.length === 0) {
    throw new RangeError()
  }
  const source = input.source ?? "STOREFRONT"
  return Object.freeze({
    id: trimmedId,
    token: trimmedToken,
    profileId: trimmedProfileId,
    client: input.client,
    clientAccount: input.clientAccount ?? null,
    product: input.product,
    player: input.player,
    price: input.price,
    status: input.status ?? "CREATED",
    paymentReference: input.paymentReference ?? null,
    distributorOrderId: input.distributorOrderId ?? null,
    createdAt: input.createdAt,
    discountValue: input.discountValue,
    costValue: input.costValue,
    costUsdtValue,
    promoCodeId: input.promoCodeId,
    playerName: input.playerName,
    wacEgpValue,
    cogsEgpValue,
    tradingMarginValue,
    coinsCharged,
    coinValue,
    coinsConsumed,
    markupPercent,
    refundedAt,
    termsVersion,
    termsAcceptedAt,
    source,
    pricingTrace,
    guardSurchargeValue,
    sellPriceLevelKey,
    reserveShareValue,
    profitShareValue,
    reserveOverflowValue,
    otherValue,
    checkoutId,
  })
}

export function apply(o: Order, event: OrderEvent): Order {
  const nextStatus = transition(o.status, event)
  return Object.freeze({
    id: o.id,
    token: o.token,
    profileId: o.profileId,
    client: o.client,
    clientAccount: o.clientAccount ?? null,
    product: o.product,
    player: o.player,
    price: o.price,
    status: nextStatus,
    paymentReference: o.paymentReference,
    distributorOrderId: o.distributorOrderId,
    createdAt: o.createdAt,
    discountValue: o.discountValue,
    costValue: o.costValue,
    costUsdtValue: o.costUsdtValue ?? null,
    promoCodeId: o.promoCodeId,
    playerName: o.playerName,
    wacEgpValue: o.wacEgpValue,
    cogsEgpValue: o.cogsEgpValue,
    tradingMarginValue: o.tradingMarginValue,
    coinsCharged: o.coinsCharged,
    coinValue: o.coinValue,
    coinsConsumed: o.coinsConsumed,
    markupPercent: o.markupPercent,
    refundedAt: o.refundedAt,
    termsVersion: o.termsVersion,
    termsAcceptedAt: o.termsAcceptedAt,
    source: o.source,
    pricingTrace: o.pricingTrace ?? null,
    guardSurchargeValue: o.guardSurchargeValue ?? null,
    sellPriceLevelKey: o.sellPriceLevelKey ?? null,
    reserveShareValue: o.reserveShareValue ?? null,
    profitShareValue: o.profitShareValue ?? null,
    reserveOverflowValue: o.reserveOverflowValue ?? null,
    otherValue: o.otherValue ?? null,
    checkoutId: o.checkoutId,
  })
}

export function attachPayment(o: Order, reference: string): Order {
  const trimmed = reference.trim()
  if (trimmed.length === 0) {
    throw new RangeError()
  }
  if (o.status !== "AWAITING_PAYMENT") {
    const err = new InvalidTransition("PAYMENT_CONFIRMED" as OrderEvent, o.status)
    err.message = `Cannot attach a payment to ${o.status}`
    throw err
  }
  return Object.freeze({
    id: o.id,
    token: o.token,
    profileId: o.profileId,
    client: o.client,
    clientAccount: o.clientAccount ?? null,
    product: o.product,
    player: o.player,
    price: o.price,
    status: o.status,
    paymentReference: trimmed,
    distributorOrderId: o.distributorOrderId,
    createdAt: o.createdAt,
    discountValue: o.discountValue,
    costValue: o.costValue,
    costUsdtValue: o.costUsdtValue ?? null,
    promoCodeId: o.promoCodeId,
    playerName: o.playerName,
    wacEgpValue: o.wacEgpValue,
    cogsEgpValue: o.cogsEgpValue,
    tradingMarginValue: o.tradingMarginValue,
    coinsCharged: o.coinsCharged,
    coinValue: o.coinValue,
    coinsConsumed: o.coinsConsumed,
    markupPercent: o.markupPercent,
    refundedAt: o.refundedAt,
    termsVersion: o.termsVersion,
    termsAcceptedAt: o.termsAcceptedAt,
    source: o.source,
    pricingTrace: o.pricingTrace ?? null,
    guardSurchargeValue: o.guardSurchargeValue ?? null,
    sellPriceLevelKey: o.sellPriceLevelKey ?? null,
    reserveShareValue: o.reserveShareValue ?? null,
    profitShareValue: o.profitShareValue ?? null,
    reserveOverflowValue: o.reserveOverflowValue ?? null,
    otherValue: o.otherValue ?? null,
    checkoutId: o.checkoutId,
  })
}

export function attachDistributorOrder(o: Order, distributorOrderId: string): Order {
  const trimmed = distributorOrderId.trim()
  if (trimmed.length === 0) {
    throw new RangeError()
  }
  if (o.status !== "FULFILLING") {
    const err = new InvalidTransition("FULFILMENT_STARTED" as OrderEvent, o.status)
    err.message = `Cannot attach a distributor order to ${o.status}`
    throw err
  }
  return Object.freeze({
    id: o.id,
    token: o.token,
    profileId: o.profileId,
    client: o.client,
    clientAccount: o.clientAccount ?? null,
    product: o.product,
    player: o.player,
    price: o.price,
    status: o.status,
    paymentReference: o.paymentReference,
    distributorOrderId: trimmed,
    createdAt: o.createdAt,
    discountValue: o.discountValue,
    costValue: o.costValue,
    costUsdtValue: o.costUsdtValue ?? null,
    promoCodeId: o.promoCodeId,
    playerName: o.playerName,
    wacEgpValue: o.wacEgpValue,
    cogsEgpValue: o.cogsEgpValue,
    tradingMarginValue: o.tradingMarginValue,
    coinsCharged: o.coinsCharged,
    coinValue: o.coinValue,
    coinsConsumed: o.coinsConsumed,
    markupPercent: o.markupPercent,
    refundedAt: o.refundedAt,
    termsVersion: o.termsVersion,
    termsAcceptedAt: o.termsAcceptedAt,
    source: o.source,
    pricingTrace: o.pricingTrace ?? null,
    guardSurchargeValue: o.guardSurchargeValue ?? null,
    sellPriceLevelKey: o.sellPriceLevelKey ?? null,
    reserveShareValue: o.reserveShareValue ?? null,
    profitShareValue: o.profitShareValue ?? null,
    reserveOverflowValue: o.reserveOverflowValue ?? null,
    otherValue: o.otherValue ?? null,
    checkoutId: o.checkoutId,
  })
}

export function restateCost(
  o: Order,
  input: { costValue: number; costUsdtValue?: number | null; cogsEgpValue: number; tradingMarginValue: number },
): Order {
  const { costValue, costUsdtValue, cogsEgpValue, tradingMarginValue } = input
  for (const value of [costValue, cogsEgpValue, tradingMarginValue]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new RangeError()
  }
  if (costUsdtValue !== undefined) {
    if (costUsdtValue !== null && (!Number.isSafeInteger(costUsdtValue) || costUsdtValue < 0)) {
      throw new RangeError()
    }
    return Object.freeze({ ...o, costValue, costUsdtValue, cogsEgpValue, tradingMarginValue })
  }
  return Object.freeze({ ...o, costValue, cogsEgpValue, tradingMarginValue })
}

export function withReserveOverflow(order: Order, reserveOverflowValue: number | null): Order {
  if (reserveOverflowValue !== null && (!Number.isSafeInteger(reserveOverflowValue) || reserveOverflowValue < 0)) {
    throw new RangeError()
  }
  return Object.freeze({ ...order, reserveOverflowValue })
}
