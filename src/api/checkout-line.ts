/**
 * Checkout context and per-line pricing helpers. Shared checkout validation is
 * resolved once, then each line is priced/validated into placeOrder inputs.
 */

import type { Container } from "@/container"
import { client, type Client } from "@/accounts"
import { productAvailability, type Product } from "@/catalogue"
import {
  guardMarkupPercent,
  markup,
  player,
  readGuardConfig,
  readMaxEffectivePercent,
  readProductPricing,
  readQualifyingVolume,
  resolveClientMarkup,
  resolveLevelKey,
  resolveMarkup,
  type MarkupLayer,
  type Player,
} from "@/ordering"
import type { PaymentProviderName } from "@/payments"
import { readAvailableUsdtValue, readCoinValue } from "@/treasury"
import type { CurrencyCode } from "@/shared/money"
import { sellPriceAmounts } from "@/shared/sell-price"
import { POLICY_VERSION } from "@/shared/legal"
import { normalizeCode } from "@/promos"

import type { CheckoutError } from "./contracts"
import type { CheckoutDeps, CheckoutInput, CheckoutMethod, CheckoutViewer } from "./checkout"

export type CheckoutLineInput = {
  readonly productId: string
  readonly quantity: number
  readonly profileId?: string
  readonly userId?: string
  readonly serverId?: string
}

export type CheckoutSession = {
  readonly accountId: string
  readonly clientId: string
}

export type CheckoutBuyerState = {
  buyer: Client | null
  resolvedMarkup: number | null
  resolvedFull: Awaited<ReturnType<typeof resolveMarkup>> | null
  coinsConsumed: number
}

export type CheckoutContext = {
  readonly method: CheckoutMethod
  readonly session: CheckoutSession | null
  readonly promoCodeRaw: string
  readonly nowDate: Date
  readonly now: string
  readonly termsVersion: string
  readonly termsAcceptedAt: string
  readonly provider: PaymentProviderName
  readonly sellableUsdtAmount: number | null
  readonly newId: () => string
  readonly buyerState: CheckoutBuyerState
  coinValue: number | null
}

export type CheckoutLinePricing = {
  readonly layer: MarkupLayer
  readonly formula: Awaited<ReturnType<typeof readProductPricing>>
  readonly guardPercent: number
  readonly maxEffectivePercent: number
}

export type ConfirmedSellPrice = {
  readonly levelKey: string
  readonly priceValue: number
  readonly reserveValue: number
  readonly profitValue: number
  readonly currency: string
}

export type CheckoutLineOk = {
  readonly ok: true
  readonly clientId: string
  readonly product: Product
  readonly player: Player
  readonly buyer: Client
  readonly buyerMarkup: ReturnType<typeof markup>
  readonly resolvedMarkup: number
  readonly coinValue: number
  readonly promoCode: string | null
  readonly playerName: string | null
  readonly profileId: string
  readonly termsVersion: string
  readonly termsAcceptedAt: string
  readonly pricing?: CheckoutLinePricing
  readonly confirmedSellPrice?: ConfirmedSellPrice
  readonly placeOrderInput: Parameters<Container["placeOrder"]>[0]
}

export type CheckoutLineErrorCode =
  | "product"
  | "unavailable"
  | "player"
  | "price"
  | "level-price"
  | "promo-unknown"
  | "promo-inactive"
  | "promo-expired"
  | "promo-exhausted"

export type CheckoutLineResult =
  | CheckoutLineOk
  | { readonly ok: false; readonly error: CheckoutLineErrorCode }

export type CheckoutContextResult =
  | { readonly ok: true; readonly context: CheckoutContext }
  | { readonly ok: false; readonly error: CheckoutError }

function checkoutSession(viewer: CheckoutViewer): CheckoutSession | null {
  return viewer.accountId !== null && viewer.clientId !== null
    ? { accountId: viewer.accountId, clientId: viewer.clientId }
    : null
}

export function checkoutLineFromInput(input: CheckoutInput): CheckoutLineInput {
  return {
    productId: input.productId,
    quantity: 1,
    profileId: input.profileId,
    userId: input.userId,
    serverId: input.serverId,
  }
}

/**
 * Maps an already-interpreted checkout method to its settlement currency.
 * egp -> EGP; usdt and coins -> USD. Single home for the method->currency rule
 * so the quote, plan, checkout and confirm all agree on one currency.
 */
export function methodCurrency(method: CheckoutMethod): "EGP" | "USD" {
  switch (method) {
    case "egp":
      return "EGP"
    case "usdt":
    case "coins":
      return "USD"
  }
}

export async function resolveCheckoutContext(
  c: Container,
  viewer: CheckoutViewer,
  input: Pick<CheckoutInput, "termsAccepted" | "method" | "promoCode">,
  deps: CheckoutDeps,
): Promise<CheckoutContextResult> {
  if (input.termsAccepted !== true) {
    return { ok: false, error: "terms" }
  }

  const session = checkoutSession(viewer)
  const nowDate = (deps.now ?? (() => new Date()))()
  const now = nowDate.toISOString()

  let sellableUsdtAmount: number | null = null
  if (input.method !== "coins") {
    try {
      const availableUsdtValue = await readAvailableUsdtValue({
        recordedUsdt: async () => (await c.treasury.snapshot()).usdtValue,
        coinsOutstanding: () => c.coinSupply.totalCoins(),
        coinValue: () => readCoinValue(c.settings),
        reserveUsdtValue: async () => c.productReserves.totalBalance(),
      })
      sellableUsdtAmount = availableUsdtValue
    } catch {
      sellableUsdtAmount = null
    }
  }

  const gateways = await c.gatewaySettings()
  if (input.method === "coins" && !gateways.coins) {
    return { ok: false, error: "payment" }
  }
  if (input.method === "usdt" && !gateways.crypto) {
    return { ok: false, error: "payment" }
  }

  const provider: PaymentProviderName = input.method === "usdt" ? "CRYPTO" : "PAYMOB"
  if (input.method !== "coins" && !(await c.paymentProviderAvailable(provider))) {
    return { ok: false, error: "payment" }
  }

  return {
    ok: true,
    context: {
      method: input.method,
      session,
      promoCodeRaw: input.promoCode.trim(),
      nowDate,
      now,
      termsVersion: POLICY_VERSION,
      termsAcceptedAt: nowDate.toISOString(),
      provider,
      sellableUsdtAmount,
      newId: deps.newId,
      buyerState: {
        buyer: null,
        resolvedMarkup: null,
        resolvedFull: null,
        coinsConsumed: 0,
      },
      coinValue: null,
    },
  }
}

async function getCoinValue(c: Container, context: CheckoutContext): Promise<number> {
  if (context.coinValue === null) {
    context.coinValue = await readCoinValue(c.settings)
  }
  return context.coinValue
}

async function resolveBuyer(
  c: Container,
  context: CheckoutContext,
  confirmedPrices: unknown[] | null,
): Promise<void> {
  const state = context.buyerState
  if (state.buyer !== null && state.resolvedMarkup !== null) {
    if (confirmedPrices !== null && state.resolvedFull === null) {
      state.resolvedFull = await resolveMarkup(c.settings, "mlbb", {
        clientId: context.session?.clientId ?? null,
        coinsConsumed: state.coinsConsumed,
      })
    }
    return
  }

  const session = context.session
  if (session !== null) {
    const foundClient = await c.clients.findById(session.clientId)
    if (foundClient !== null) {
      state.buyer = foundClient
      state.coinsConsumed = await readQualifyingVolume(c.activity, session.clientId, context.nowDate)
      state.resolvedMarkup = await resolveClientMarkup(c.settings, "mlbb", {
        clientId: session.clientId,
        coinsConsumed: state.coinsConsumed,
      })
      if (confirmedPrices !== null) {
        state.resolvedFull = await resolveMarkup(c.settings, "mlbb", {
          clientId: session.clientId,
          coinsConsumed: state.coinsConsumed,
        })
      }
      return
    }
  }

  state.buyer = client(context.newId())
  await c.clients.save(state.buyer)
  state.resolvedMarkup = await resolveClientMarkup(c.settings, "mlbb", {
    clientId: null,
    coinsConsumed: 0,
  })
  state.coinsConsumed = 0
  if (confirmedPrices !== null) {
    state.resolvedFull = await resolveMarkup(c.settings, "mlbb", {
      clientId: null,
      coinsConsumed: 0,
    })
  }
}

export async function priceCheckoutLine(
  c: Container,
  context: CheckoutContext,
  line: CheckoutLineInput,
): Promise<CheckoutLineResult> {
  const session = context.session

  let userId = line.userId ?? ""
  let serverId = line.serverId ?? ""
  let matchedProfileId: string | null = null

  const profileIdInput = line.profileId ?? ""
  if (profileIdInput !== "" && session !== null) {
    const profiles = await c.gamingProfiles.listByAccount(session.accountId)
    const match = profiles.find((profile) => profile.id === profileIdInput)
    if (match !== undefined) {
      userId = match.userId
      serverId = match.serverId
      matchedProfileId = match.id
    }
  }

  const products = await c.products.listActive("mlbb")
  const found = products.find((product) => product.id === line.productId)
  if (found === undefined) return { ok: false, error: "product" }

  const allConfirmedPrices = await c.sellPrices.listByProduct(found.id)
  const hasConfirmedSellPrices = allConfirmedPrices.length > 0
  const confirmedPrices = hasConfirmedSellPrices ? allConfirmedPrices : null

  if (context.method !== "coins") {
    const availability = productAvailability({
      active: true,
      costValue: found.cost.value,
      sellableUsdtValue: context.sellableUsdtAmount,
    })
    if (!availability.buyable) return { ok: false, error: "unavailable" }
  }

  if (userId.trim() === "" || serverId.trim() === "") return { ok: false, error: "player" }

  let target: Player
  try {
    target = player(userId, serverId)
  } catch {
    return { ok: false, error: "player" }
  }

  const check = await c.distributor.checkPlayer({ game: "mlbb", player: target })
  if (!check.valid) return { ok: false, error: "player" }

  await resolveBuyer(c, context, confirmedPrices)
  const buyer = context.buyerState.buyer
  const resolvedMarkup = context.buyerState.resolvedMarkup
  if (buyer === null || resolvedMarkup === null) {
    throw new Error("checkout buyer not resolved")
  }

  const profileId =
    matchedProfileId ??
    (
      await c.gamingProfiles.add({
        id: context.newId(),
        clientId: buyer.id,
        accountId: session === null ? null : session.accountId,
        game: "mlbb",
        userId: target.userId,
        serverId: target.serverId,
        playerName: check.name,
      })
    ).id

  const buyerMarkup = markup(resolvedMarkup)

  const promoCodeRaw = context.promoCodeRaw
  if (promoCodeRaw !== "") {
    const promos = await c.promos.listAll()
    let normalized: string
    try {
      normalized = normalizeCode(promoCodeRaw)
    } catch {
      return { ok: false, error: "promo-unknown" }
    }
    const promo = promos.find((candidate) => candidate.code === normalized)
    if (promo === undefined) return { ok: false, error: "promo-unknown" }
    if (!promo.active) return { ok: false, error: "promo-inactive" }
    if (promo.expiresAt !== null && promo.expiresAt <= context.now) return { ok: false, error: "promo-expired" }
    if (promo.maxUses !== null && promo.uses >= promo.maxUses) return { ok: false, error: "promo-exhausted" }
  }

  const priceResult = await c.checkPrice(found)
  if (priceResult.status !== "ok") return { ok: false, error: "price" }

  const coinValue = await getCoinValue(c, context)

  let pricing: CheckoutLinePricing | undefined
  let confirmedSellPrice: ConfirmedSellPrice | undefined

  if (confirmedPrices !== null) {
    const levelKey = await resolveLevelKey(c.settings, "mlbb", context.buyerState.coinsConsumed)
    const confirmedRow = confirmedPrices.find((row) => row.levelKey === levelKey)
    if (confirmedRow === undefined) return { ok: false, error: "level-price" }
    const [formula, guardConfig, maxEffectivePercent, market] = await Promise.all([
      readProductPricing(c.productPricing, found.id),
      readGuardConfig(c.settings),
      readMaxEffectivePercent(c.settings),
      c.p2pRate.read().then((r) => r?.egpPerUsdtValue ?? null),
    ])
    const guardPercent = guardMarkupPercent(market, 0, guardConfig)
    const resolvedForPricing =
      context.buyerState.resolvedFull ??
      (await resolveMarkup(c.settings, "mlbb", {
        clientId: session?.clientId ?? null,
        coinsConsumed: context.buyerState.coinsConsumed,
      }))
    context.buyerState.resolvedFull = resolvedForPricing
    pricing = { layer: resolvedForPricing.layer, formula, guardPercent, maxEffectivePercent }
    const amounts = sellPriceAmounts({
      costValue: found.cost.value,
      currency: confirmedRow.currency as CurrencyCode,
      reservePercent: confirmedRow.reservePercent,
      profitPercent: confirmedRow.profitPercent,
    })
    confirmedSellPrice = {
      levelKey: confirmedRow.levelKey,
      priceValue: amounts.priceValue,
      reserveValue: amounts.reserveValue,
      profitValue: amounts.profitValue,
      currency: confirmedRow.currency,
    }
  }

  const placeOrderInput: Parameters<Container["placeOrder"]>[0] = {
    client: buyer,
    product: found,
    player: target,
    markup: buyerMarkup,
    coinValue,
    promoCode: context.promoCodeRaw === "" ? null : context.promoCodeRaw,
    playerName: check.name,
    profileId,
    termsVersion: context.termsVersion,
    termsAcceptedAt: context.termsAcceptedAt,
    ...(pricing ? { pricing } : {}),
    ...(confirmedSellPrice ? { confirmedSellPrice } : {}),
  }

  return {
    ok: true,
    clientId: buyer.id,
    product: found,
    player: target,
    buyer,
    buyerMarkup,
    resolvedMarkup,
    coinValue,
    promoCode: context.promoCodeRaw === "" ? null : context.promoCodeRaw,
    playerName: check.name,
    profileId,
    termsVersion: context.termsVersion,
    termsAcceptedAt: context.termsAcceptedAt,
    ...(pricing ? { pricing } : {}),
    ...(confirmedSellPrice ? { confirmedSellPrice } : {}),
    placeOrderInput,
  }
}
