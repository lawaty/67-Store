/**
 * Serves backoffice admin operations: dashboards, order/product/user queries,
 * settings, promos, and treasury or wallet adjustments mapped to DTOs.
 */

import { randomUUID } from "node:crypto"
import { Prisma } from "@prisma/client"
import type { Container } from "@/container"
import { ADMIN_ACTOR } from "@/backoffice"
import type { Level, Order, OrderStatus } from "@/ordering"
import type { Checkout } from "@/checkout"
import {
  DEFAULT_MARKUP_PERCENT,
  apply,
  guardMarkupPercent,
  levelAt,
  markup,
  markupBaseKey,
  markupOverrideKey,
  nextBreakpoint,
  player,
  productPricing,
  productSellPrice,
  readBaseMarkup,
  readGuardConfig,
  readMarkupOverride,
  readMaxEffectivePercent,
  readProductPricing,
  readQualifyingVolume,
  readVipLevels,
  readVipMarkupCurve,
  BASE_RESERVE_PERCENT,
  pricingRules,
  readPricingRules,
  resolveClientMarkup,
  resolveDraftPricing,
  resolveMarkup,
  resolveMarkupPercent,
  savePricingRules,
  saveProductPricing,
  saveVipLevels as persistVipLevels,
  StaleOrder,
  validateLevels,
} from "@/ordering"
import {
  costChange,
  isStorefrontMethod,
  productAvailability,
  readStorefrontDefaultMethod,
  runCatalogueSync,
  writeStorefrontDefaultMethod,
  type CostChange,
  type Product,
} from "@/catalogue"
import { sellPriceAmounts } from "@/shared/sell-price"
import { defaultReserveCeilingValue } from "@/treasury"
import { PRODUCT_COST_SERIES_KEY } from "@/catalogue"
import { achievementRule, type AchievementRule } from "@/ordering"

import {
  aggregateP2pWindowRange,
  availableOverTotalUsdtValue,
  availableUsdtValue,
  coinIndexCapped,
  coinIndexLastMovePercent,
  coinsForUsdtValue,
  coveragePercent,
  DEFAULT_EGP_RATE,
  EGP_RATE_KEY,
  fillDailySeries,
  freeUsdtValue,
  fxResultEgpValue,
  MAX_P2P_OUTLIER_SIGMA,
  MAX_P2P_SYNC_INTERVAL_SECONDS,
  MAX_P2P_WINDOW_HOURS,
  MIN_P2P_OUTLIER_SIGMA,
  MIN_P2P_SYNC_INTERVAL_SECONDS,
  MIN_P2P_WINDOW_HOURS,
  P2P_RATE_MANUAL_KEY,
  p2pHistoryPointFromTrackingWindow,
  readCoinIndex,
  readCoinValue,
  readDepositRate,
  readEgpRate,
  readP2pLatestRate,
  readP2pManualOverride,
  readP2pSettings,
  reservedUsdtValue,
  sellableUsdtValue,
  writeCoinIndexCap,
  writeP2pSettings,
} from "@/treasury"
import { rollUpWeeklyByProduct } from "@/treasury"
import { priceWithPricing, wacEgpPrice } from "@/api/pricing"
import { normalizeCode, type PromoKind } from "@/promos"
import { milliFromIsoMinor, money, toEgp, type CurrencyCode } from "@/shared/money"
import type { MoneyDto } from "@/api/contracts/money"
import { startOfMonthInTimeZone } from "@/shared/calendar"
import { percentFromDisplay } from "@/shared/percent"
import { decodePathSegment } from "@/shared/path"
import { USDT_MILLI_PER_USDT, usdMinorFloorFromUsdtMilli } from "@/shared/usdt"
import { assertPositiveCoins } from "@/wallet"
import { writeGatewaySettings, type GatewaySettings } from "@/payments"
import type { ClientSummarySince } from "@/treasury"

export { readEgpRate } from "@/treasury"
import type {
  AdminAchievementDto,
  AdminAchievementInput,
  AdminDashboardDto,
  AdminLevelDto,
  AdminOrderPageDto,
  AdminOrderRowDto,
  AdminProductDto,
  AdminProductHistoryDto,
  AdminProductOptionDto,
  AdminPromoDto,
  AdminSettingsDto,
  AdminStatsDto,
  AdminUserDetailDto,
  AdminUserOrderDto,
  AdminUserPageDto,
  AdminWorkerDetailDto,
  AdminWorkerDto,
  AdminWorkerLogDto,
  AdminWorkerRunDto,
  AdminWorkerSeriesDto,
  AdminWorkerSettingsInput,
  CostChangeDto,
  PricingTraceDto,
  ProductPricingDto,
  ProductPricingTierDto,
  ProductPricingViewDto,
  PricingRulesDto,
  ProductSellPriceDto,
  ProductSellPricesDto,
  AdminProductStatsDto,
  SaveProductSellPricesInput,
  ProductReserveSummaryDto,
  TreasuryDashboardDto,
  WalletOutcomeDto,
  ProductActivityItemDto,
  ProductActivityListDto,
} from "./contracts"
import {
  MAX_TRACKING_RETENTION_SECONDS,
  MAX_TRACKING_WINDOW_SECONDS,
  MAX_WORKER_INTERVAL_SECONDS,
  MIN_TRACKING_RETENTION_SECONDS,
  MIN_TRACKING_WINDOW_SECONDS,
  MIN_WORKER_INTERVAL_SECONDS,
  WORKER_SERIES_KEYS,
} from "@/shared/worker-settings"

export type AdminResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string }

export type ManualOrderInput = {
  readonly clientId: string
  readonly productId: string
  readonly userId: string
  readonly serverId: string
  readonly playerName?: string
}

export type CreateManualOrderResult =
  | { readonly ok: true; readonly order: AdminOrderRowDto }
  | { readonly ok: false; readonly error: string }

export type OrderActionName = "confirm-payment" | "expire" | "fulfil" | "sync" | "refund"

export type OrderQuery = {
  readonly status: OrderStatus | null
  readonly source?: "STOREFRONT" | "MANUAL" | null
  readonly from: string | null
  readonly to: string | null
  readonly q: string | null
  readonly skip: number
  readonly take: number
}

export function presentAdminOrder(order: Order, checkout: Checkout | null = null): AdminOrderRowDto {
  return {
    id: order.id,
    token: order.token,
    user: {
      id: order.clientAccount?.id ?? null,
      username: order.clientAccount?.username ?? null,
      email: order.clientAccount?.email ?? null,
    },
    profile: {
      game: order.product.game,
      userId: order.player.userId,
      serverId: order.player.serverId,
    },
    productName: order.product.name,
    player: { userId: order.player.userId, serverId: order.player.serverId },
    price: order.price,
    discountValue: order.discountValue ?? null,
    costValue: order.costValue ?? null,
    costUsdtValue: order.costUsdtValue ?? null,
    coinsCharged: order.coinsCharged ?? null,
    status: order.status,
    source: order.source,
    checkoutId: order.checkoutId ?? null,
    checkout: checkout
      ? {
          id: checkout.id,
          token: checkout.token,
          totalValue: checkout.totalValue,
          currency: checkout.currency,
          status: checkout.status,
        }
      : null,
    createdAt:
      order.createdAt === null || order.createdAt === undefined
        ? null
        : order.createdAt instanceof Date
          ? order.createdAt.toISOString()
          : String(order.createdAt),
  }
}

function toCostChangeDto(change: CostChange | null): CostChangeDto | null {
  if (change === null) {
    return null
  }
  return { basis: change.basis, percent: change.percent, deltaValue: change.deltaValue}
}

export async function readProductHistory(
  c: Container,
  productId: string,
  limit: number,
): Promise<AdminProductHistoryDto> {
  const to = new Date()
  const from = new Date(to.getTime() - 90 * 24 * 60 * 60 * 1000)
  const windows = await c.tracking.readWindows({
    seriesKey: PRODUCT_COST_SERIES_KEY,
    subjectKey: productId,
    from,
    to,
  })
  const mappedWindows = windows
    .slice()
    .sort((a, b) => a.windowStart.getTime() - b.windowStart.getTime())
    .map((w) => ({
      windowStart: w.windowStart.toISOString(),
      windowSeconds: w.windowSeconds,
      minValue: w.stats.minValue,
      maxValue: w.stats.maxValue,
      avgValue: w.stats.avgValue,
      currentValue: w.stats.currentValue,
      sampleCount: w.stats.sampleCount,
      updatedAt: w.updatedAt.toISOString(),
    }))
  return {
    productId,
    windows: mappedWindows.slice(-limit),
  }
}

type AdminCostWindow = {
  costValue: number
  currentValue: number
  sampledAt?: string
}

export function presentAdminProduct(
  product: Product,
  sellableUsdtAmount: number | null,
  currentWindow?: AdminCostWindow | null,
  previousWindow?: AdminCostWindow | null,
  yesterdayWindow?: AdminCostWindow | null,
): AdminProductDto {
  const active = product.active !== false
  const sellableUsdtIso =
    sellableUsdtAmount === null
      ? null
      : sellableUsdtAmount <= 0
        ? 0
        : usdMinorFloorFromUsdtMilli(sellableUsdtAmount)
  const availability = productAvailability({
    active,
    costValue: product.cost.value,
    sellableUsdtValue: sellableUsdtIso,
  })
  const costValue = currentWindow?.costValue ?? product.costValue ?? (product.cost.value * 10)
  const change =
    currentWindow && previousWindow
      ? costChange(
          { amountValue: currentWindow.costValue, costValue: currentWindow.currentValue },
          { amountValue: previousWindow.costValue, costValue: previousWindow.currentValue },
        )
      : null
  const changeYesterday =
    currentWindow && yesterdayWindow
      ? costChange(
          { amountValue: currentWindow.costValue, costValue: currentWindow.currentValue },
          { amountValue: yesterdayWindow.costValue, costValue: yesterdayWindow.currentValue },
        )
      : null
  const sampledAt = currentWindow?.sampledAt ?? (product.syncedAt ? product.syncedAt.toISOString() : null)
  return {
    id: product.id,
    name: product.name,
    cost: product.cost,
    active,
    syncedAt: product.syncedAt ? product.syncedAt.toISOString() : null,
    buyable: availability.buyable,
    fundingGapValue: availability.fundingGapValue,
    unavailableReason: availability.unavailableReason,
    costValue,
    change: toCostChangeDto(change),
    changeYesterday: toCostChangeDto(changeYesterday),
    sampledAt,
  }
}

export async function readAdminStats(c: Container): Promise<AdminStatsDto> {
  let balanceUsdtValue: number | null = null
  let balanceError = false
  try {
    const balance = await c.distributor.getBalance()
    balanceUsdtValue = balance.balanceValue
  } catch {
    balanceUsdtValue = null
    balanceError = true
  }

  let p2pEgpPerUsdtValue: number | null = null
  try {
    const latest = await readP2pLatestRate(c.settings, new Date().toISOString())
    if (latest !== null) {
      p2pEgpPerUsdtValue = latest.egpPerUsdtValue
    } else {
      const rate = await c.p2pRate.read()
      p2pEgpPerUsdtValue = rate?.egpPerUsdtValue ?? null
    }
  } catch {
    p2pEgpPerUsdtValue = null
  }

  let wacEgpValue: number | null = null
  let recordedUsdtValue: number | null = null
  let reservedUsdtAmount: number | null = null
  let availableUsdtAmount: number | null = null
  try {
    const snapshot = await c.treasury.snapshot()
    wacEgpValue = snapshot.wacEgpValue
    const recorded = snapshot.usdtValue
    const reserved = reservedUsdtValue(
      await c.coinSupply.totalCoins(),
      await readCoinValue(c.settings),
    )
    const bucketReserve = await c.productReserves.totalBalance()
    recordedUsdtValue = recorded
    reservedUsdtAmount = reserved
    availableUsdtAmount = availableUsdtValue(recorded, reserved + bucketReserve)
  } catch {
    recordedUsdtValue = null
    reservedUsdtAmount = null
    availableUsdtAmount = null
  }

  return {
    balanceUsdtValue,
    p2pEgpPerUsdtValue,
    wacEgpValue,
    availableUsdtValue: availableUsdtAmount,
    recordedUsdtValue,
    reservedUsdtValue: reservedUsdtAmount,
    balanceError,
    updatedAt: new Date().toISOString(),
  }
}

export async function readDashboard(c: Container): Promise<AdminDashboardDto> {
  const rate = await readEgpRate(c.settings)
  const activeProducts = await c.products.listActive("mlbb")

  let balance: AdminDashboardDto["balance"] = null
  let balanceAt: string | null = null
  let balanceError = false
  let liveUsdtValue = 0
  try {
    const distributor = await c.distributor.getBalance()
    balance = {
      usdValue: distributor.balanceValue,
      egpValue: toEgp(money(usdMinorFloorFromUsdtMilli(distributor.balanceValue), "USD"), rate).value,
    }
    balanceAt = new Date().toISOString()
    liveUsdtValue = distributor.balanceValue
  } catch {
    balanceError = true
    balanceAt = null
    liveUsdtValue = 0
  }

  const usdValue = balance === null ? null : usdMinorFloorFromUsdtMilli(balance.usdValue)
  const cheapest =
    activeProducts.length > 0
      ? activeProducts.reduce(
          (min, product) => (product.cost.value < min ? product.cost.value : min),
          activeProducts[0].cost.value,
        )
      : null

  const unfulfillableCount =
    usdValue === null ? 0 : activeProducts.filter((product) => product.cost.value > usdValue).length
  const showWarning = usdValue !== null && (usdValue <= 0 || (cheapest !== null && usdValue < cheapest))

  const [snapshot, coinsOutstanding, coinIndex, averageCoinFundingCostEgpValue, p2pSettingsState, bucketReserve] = await Promise.all([
    c.treasury.snapshot(),
    c.coinSupply.totalCoins(),
    readCoinIndex(c.settings),
    c.deposits.coinWacEgpValue(),
    readP2pSettings(c.settings),
    c.productReserves.totalBalance(),
  ])

  const reservedValue = reservedUsdtValue(coinsOutstanding, coinIndex.coinValue)
  const coverage = coveragePercent(liveUsdtValue, reservedValue)
  const available = availableUsdtValue(snapshot.usdtValue, reservedValue + bucketReserve)
  const totalUsdtValue = balanceError ? null : liveUsdtValue
  const availableOverTotalUsdtAmount = availableOverTotalUsdtValue(totalUsdtValue, available)
  const availableCoins =
    available > 0 ? coinsForUsdtValue(available, coinIndex.coinValue) : 0
  const now = Date.now()
  const since7 = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
  const since30 = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()
  const since90 = new Date(now - 89 * 24 * 60 * 60 * 1000).toISOString()
  const nowIso = new Date(now).toISOString()
  const { windowHours } = p2pSettingsState
  const mapWindowRange = (windowRange: ReturnType<typeof aggregateP2pWindowRange>): NonNullable<AdminDashboardDto["p2p"]>["range"] =>
    windowRange === null
      ? null
      : {
          minEgpPerUsdtValue: windowRange.minEgpPerUsdtValue,
          avgEgpPerUsdtValue: windowRange.avgEgpPerUsdtValue,
          maxEgpPerUsdtValue: windowRange.maxEgpPerUsdtValue,
          adCount: windowRange.adCount,
          stdDevEgpPerUsdtValue: windowRange.stdDevEgpPerUsdtValue ?? null,
          outlierCount: windowRange.outlierCount ?? 0,
        }

  let p2p: AdminDashboardDto["p2p"] = null
  let p2pHistoryWindows: readonly { windowStart: Date; minValue: number; maxValue: number; avgValue: number; currentValue: number; sampleWeight: number; metadata: unknown }[] = []
  let p2pRangeWindows: readonly { windowStart: Date; minValue: number; maxValue: number; avgValue: number; currentValue: number; sampleWeight: number; metadata: unknown }[] = []
  try {
    const [historyWindowsResult, rangeWindowsResult] = await Promise.all([
      c.tracking.readSeriesWindows({ seriesKey: "p2p:usdt", from: new Date(now - 90 * 24 * 60 * 60 * 1000), to: new Date(now) }),
      c.tracking.readSeriesWindows({ seriesKey: "p2p:usdt", from: new Date(now - windowHours * 3600000), to: new Date(now) }),
    ])
    p2pHistoryWindows = historyWindowsResult.map((w) => ({
      windowStart: w.windowStart,
      minValue: w.minValue,
      maxValue: w.maxValue,
      avgValue: w.avgValue,
      currentValue: w.currentValue,
      sampleWeight: w.sampleWeight,
      metadata: w.metadata ?? null,
    }))
    p2pRangeWindows = rangeWindowsResult.map((w) => ({
      windowStart: w.windowStart,
      minValue: w.minValue,
      maxValue: w.maxValue,
      avgValue: w.avgValue,
      currentValue: w.currentValue,
      sampleWeight: w.sampleWeight,
      metadata: w.metadata ?? null,
    }))

    const latest = await readP2pLatestRate(c.settings, nowIso)
    if (latest !== null) {
      const windowRange = aggregateP2pWindowRange(p2pRangeWindows.map(p2pHistoryPointFromTrackingWindow))
      p2p = {
        egpPerUsdtValue: latest.egpPerUsdtValue,
        source: "binance-p2p",
        fetchedAt: latest.fetchedAt,
        stale: latest.stale,
        bankTransferEgpPerUsdtValue: null,
        vodafoneEgpPerUsdtValue: null,
        range: mapWindowRange(windowRange),
      }
    } else {
      const p2pRate = await c.p2pRate.read()
      if (p2pRate !== null) {
        const windowRange = aggregateP2pWindowRange(p2pRangeWindows.map(p2pHistoryPointFromTrackingWindow))
        const fallbackRange =
          windowRange ??
          (p2pRate.range
            ? {
                minEgpPerUsdtValue: p2pRate.range.minEgpPerUsdtValue,
                avgEgpPerUsdtValue: p2pRate.range.avgEgpPerUsdtValue,
                maxEgpPerUsdtValue: p2pRate.range.maxEgpPerUsdtValue,
                adCount: p2pRate.range.adCount,
                priceSumValue: p2pRate.range.priceSumValue,
                stdDevEgpPerUsdtValue: p2pRate.range.stdDevEgpPerUsdtValue,
                outlierCount: p2pRate.range.outlierCount ?? 0,
              }
            : null)
        p2p = {
          egpPerUsdtValue: p2pRate.egpPerUsdtValue,
          source: p2pRate.source,
          fetchedAt: p2pRate.fetchedAt,
          stale: p2pRate.stale,
          bankTransferEgpPerUsdtValue: p2pRate.bankTransferEgpPerUsdtValue ?? null,
          vodafoneEgpPerUsdtValue: p2pRate.vodafoneEgpPerUsdtValue ?? null,
          range: mapWindowRange(fallbackRange),
        }
      } else {
        p2p = null
      }
    }
  } catch {
    p2p = null
    p2pHistoryWindows = []
  }

  const [s7, s30, depositsSince30, seriesPoints, wacHistory, sumUsdt7, sumCoins7, productDailyMargins] =
    await Promise.all([
      c.orderReport.summarySince(since7),
      c.orderReport.summarySince(since30),
      c.deposits.listSince(since30),
      c.orderReport.dailySeriesSince(since90),
      c.orderReport.wacSeriesSince(since90),
      c.consumptions.sumUsdtSince(since7),
      c.orders.sumCoinsChargedSince(since7),
      c.orderReport.productDailyMarginsSince(since90),
    ])
  const p2pHistory = p2pHistoryWindows.map(p2pHistoryPointFromTrackingWindow)
  const productWeeklyMargins = rollUpWeeklyByProduct(productDailyMargins)

  let sevenDaysEgpValue = 0
  let thirtyDaysEgpValue = 0
  for (let i = 0; i < depositsSince30.length; i++) {
    const d = depositsSince30[i]
    const fx = fxResultEgpValue(d)
    thirtyDaysEgpValue += fx
    if (d.createdAt >= since7) {
      sevenDaysEgpValue += fx
    }
  }

  const series = fillDailySeries(since90, nowIso, seriesPoints)

  const [clientSummaries7, clientSummaries30, accountsPage] = await Promise.all([
    c.orderReport.clientSummarySince(since7),
    c.orderReport.clientSummarySince(since30),
    c.accounts.list({ skip: 0, take: 10000 }),
  ])

  const emailByClient = new Map<string, string>()
  for (let i = 0; i < accountsPage.rows.length; i++) {
    const row = accountsPage.rows[i]
    emailByClient.set(row.clientId, row.email)
  }

  type ClientSummaryRow = ClientSummarySince & {
    readonly coins?: number
    readonly profitValue?: number
    readonly tradingMarginValue?: number
  }
  const summary7ByClient = new Map<string, { coins: number; profit: number }>()
  for (let i = 0; i < clientSummaries7.length; i++) {
    const s: ClientSummaryRow = clientSummaries7[i]
    const id = String(s.clientId)
    const coins = Number(s.coinsConsumed ?? s.coins ?? 0)
    const profit = Number(s.marginUsdValue ?? s.profitValue ?? s.tradingMarginValue ?? 0)
    summary7ByClient.set(id, { coins: Number.isFinite(coins) ? coins : 0, profit: Number.isFinite(profit) ? profit : 0 })
  }

  const summary30ByClient = new Map<string, { coins: number; profit: number }>()
  for (let i = 0; i < clientSummaries30.length; i++) {
    const s: ClientSummaryRow = clientSummaries30[i]
    const id = String(s.clientId)
    const coins = Number(s.coinsConsumed ?? s.coins ?? 0)
    const profit = Number(s.marginUsdValue ?? s.profitValue ?? s.tradingMarginValue ?? 0)
    summary30ByClient.set(id, { coins: Number.isFinite(coins) ? coins : 0, profit: Number.isFinite(profit) ? profit : 0 })
  }

  const curve = await readVipMarkupCurve(c.settings, "mlbb")
  const base = await readBaseMarkup(c.settings, "mlbb")

  const clientProjections: Array<{
    clientId: string
    email: string | null
    coinsConsumed30d: number
    markupPercent: number
    expectedMarkupPercent7d: number
    expectedMarkupPercent30d: number
    expectedProfit7Value: number
    expectedProfit30Value: number
  }> = []

  const nowDate = new Date(now)
  const clientIds = Array.from(summary30ByClient.keys())
  for (let i = 0; i < clientIds.length; i++) {
    const clientId = clientIds[i]
    const s30 = summary30ByClient.get(clientId)!
    const s7 = summary7ByClient.get(clientId)
    const c7 = s7 ? s7.coins : 0
    const p7 = s7 ? s7.profit : 0
    let c30 = s30.coins
    try {
      const rc = await readQualifyingVolume(c.activity, clientId, nowDate)
      if (Number.isFinite(rc) && rc !== 0) {
        c30 = rc
      }
    } catch {
      // keep repo value
    }
    if (!Number.isFinite(c30) || c30 < 0) c30 = 0

    const dailyCoins = c7 / 7
    const dailyProfit = p7 / 7
    const expectedCoins7 = Math.max(0, Math.round(c30 * 23 / 30 + dailyCoins * 7))
    const expectedCoins30 = Math.max(0, Math.round(dailyCoins * 30))

    const override = await readMarkupOverride(c.settings, clientId)

    let currentMarkup: number
    if (override !== null) {
      currentMarkup = override.percent
    } else if (curve !== null) {
      currentMarkup = resolveMarkupPercent(curve, c30)
    } else {
      currentMarkup = base.percent
    }

    let expectedMarkup7d: number
    let expectedMarkup30d: number
    if (override !== null) {
      expectedMarkup7d = override.percent
      expectedMarkup30d = override.percent
    } else if (curve !== null) {
      expectedMarkup7d = resolveMarkupPercent(curve, expectedCoins7)
      expectedMarkup30d = resolveMarkupPercent(curve, expectedCoins30)
    } else {
      expectedMarkup7d = base.percent
      expectedMarkup30d = base.percent
    }

    const expectedProfit7Value = Math.round(dailyProfit * 7)
    const expectedProfit30Value = Math.round(dailyProfit * 30)

    const email = emailByClient.has(clientId) ? (emailByClient.get(clientId) ?? null) : null
    // treat empty string as null? keep as-is unless empty
    const emailValue = email === "" ? null : email

    clientProjections.push({
      clientId,
      email: emailValue,
      coinsConsumed30d: c30,
      markupPercent: currentMarkup,
      expectedMarkupPercent7d: expectedMarkup7d,
      expectedMarkupPercent30d: expectedMarkup30d,
      expectedProfit7Value,
      expectedProfit30Value,
    })
  }

  clientProjections.sort((a, b) => b.expectedProfit7Value - a.expectedProfit7Value)
  if (clientProjections.length > 50) {
    clientProjections.length = 50
  }

  const avgDailyConsumption = sumUsdt7 / 7
  const treasuryRunwayDays =
    avgDailyConsumption > 0 ? Math.max(0, Math.floor(available / avgDailyConsumption)) : null
  const avgDailyCoins = sumCoins7 / 7
  const coinRunwayDays = avgDailyCoins > 0 ? Math.max(0, Math.floor(availableCoins / avgDailyCoins)) : null
  // p2p.egpPerUsdtValue is milli-EGP/USDT, available is milli-USDT -> milli-EGP.
  const availableUsdtEgpValue =
    balanceError || p2p === null || available <= 0
      ? null
      : Math.floor((available * p2p.egpPerUsdtValue) / USDT_MILLI_PER_USDT)

  const recordedUsdtValue = snapshot.usdtValue
  const freeUsdtAmount = freeUsdtValue(balanceError ? null : liveUsdtValue, recordedUsdtValue)

  return {
    balance,
    balanceAt,
    balanceError,
    unfulfillableCount,
    showWarning,
    treasury: {
      expectedUsdtValue: snapshot.usdtValue,
      recordedUsdtValue,
      freeUsdtValue: freeUsdtAmount,
      wacEgpValue: snapshot.wacEgpValue,
      basisEgpValue: snapshot.basisEgpValue,
      breakEvenEgpValue: snapshot.wacEgpValue,
      coinsOutstanding,
      reservedUsdtValue: reservedValue,
      availableUsdtValue: available,
      availableOverTotalUsdtValue: availableOverTotalUsdtAmount,
      coveragePercent: coverage,
      availableCoins,
      averageCoinFundingCostEgpValue,
      coinIndex: coinIndex.indexMicro / 1_000_000,
      coinValueUsdValue: coinIndex.coinValue,
      coinIndexUpdatedAt: coinIndex.updatedAt,
      coinIndexCapPercent: coinIndex.capPercent,
      coinIndexLastMovePercent: coinIndexLastMovePercent(coinIndex),
      coinIndexCapped: coinIndexCapped(coinIndex),
    },
    history: {
      p2p: p2pHistory.map((point) => ({
        day: point.day,
        hour: point.hour ?? null,
        egpPerUsdtValue: point.egpPerUsdtValue,
        ...(point.minEgpPerUsdtValue !== undefined ? { minEgpPerUsdtValue: point.minEgpPerUsdtValue } : {}),
        ...(point.avgEgpPerUsdtValue !== undefined ? { avgEgpPerUsdtValue: point.avgEgpPerUsdtValue } : {}),
        ...(point.maxEgpPerUsdtValue !== undefined ? { maxEgpPerUsdtValue: point.maxEgpPerUsdtValue } : {}),
      })),
      wac: wacHistory,
    },
    projections: {
      treasuryRunwayDays,
      coinRunwayDays,
      availableUsdtEgpValue,
    },
    p2p,
    p2pSettings: p2pSettingsState,
    clientProjections,
    pricing: {
      baseMarkupPercent: base.percent,
      vipCurve: curve === null ? [] : curve.map((bp) => ({ coins: bp.coins, percent: bp.percent })),
    },
    summary: {
      tradingMargin: { sevenDaysValue: s7.marginUsdValue, thirtyDaysValue: s30.marginUsdValue },
      fxResult: { sevenDaysEgpValue, thirtyDaysEgpValue },
      delivered: { sevenDays: s7.deliveredCount, thirtyDays: s30.deliveredCount },
      revenue: { sevenDaysValue: s7.revenueUsdValue, thirtyDaysValue: s30.revenueUsdValue },
      series,
    },
    productWeeklyMargins,
  }
}


export async function searchOrders(c: Container, query: OrderQuery): Promise<AdminOrderPageDto> {
  const source = query.source === "STOREFRONT" || query.source === "MANUAL" ? query.source : undefined
  const { rows, total } = await c.orders.search({
    status: query.status,
    source,
    from: query.from,
    to: query.to,
    q: query.q,
    skip: query.skip,
    take: query.take,
  })
  const checkoutIds = [...new Set(rows.map((row) => row.checkoutId).filter((id): id is string => typeof id === "string" && id.length > 0))]
  const checkouts = await Promise.all(checkoutIds.map(async (id) => {
    try {
      return c.checkouts ? await c.checkouts.findById(id) : null
    } catch {
      return null
    }
  }))
  const byId = new Map(checkouts.filter((checkout): checkout is Checkout => checkout !== null).map((checkout) => [checkout.id, checkout]))
  return { rows: rows.map((row) => presentAdminOrder(row, row.checkoutId ? byId.get(row.checkoutId) ?? null : null)), total, skip: query.skip }
}

export async function listProductsForManagement(
  c: Container,
): Promise<{ readonly products: readonly AdminProductDto[] }> {
  const now = new Date()
  const yesterdayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString()
  const [products, sellableUsdtAmount, windows] = await Promise.all([
    c.products.listAll("mlbb"),
    (async (): Promise<number | null> => {
      try {
        const snapshot = await c.treasury.snapshot()
        const [coins, coinValue, bucketReserve] = await Promise.all([
          c.coinSupply.totalCoins(),
          readCoinValue(c.settings),
          c.productReserves.totalBalance(),
        ])
        const available = availableUsdtValue(snapshot.usdtValue, reservedUsdtValue(coins, coinValue) + bucketReserve)
        let liveUsdtValue: number | null = null
        try {
          liveUsdtValue = (await c.distributor.getBalance()).balanceValue
        } catch {
          liveUsdtValue = null
        }
        return sellableUsdtValue(liveUsdtValue, available)
      } catch {
        return null
      }
    })(),
    c.tracking.readSeriesWindows({
      seriesKey: PRODUCT_COST_SERIES_KEY,
      from: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      to: now,
    }),
  ])
  const windowsByProduct = new Map<string, typeof windows>()
  for (let i = 0; i < windows.length; i++) {
    const window = windows[i]
    const list = windowsByProduct.get(window.subjectKey)
    if (list === undefined) {
      windowsByProduct.set(window.subjectKey, [window])
    } else {
      list.push(window)
    }
  }
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return {
    products: products.map((p) => {
      const list = windowsByProduct.get(p.id) ?? []
      const current = list.at(-1)
      const previous = list.length >= 2 ? list.at(-2) : undefined
      let yesterday = previous
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].windowStart.getTime() < todayStart) {
          yesterday = list[i]
          break
        }
      }
      const snapshot = current
        ? {
            costValue: current.currentValue,
            sampledAt: current.updatedAt.toISOString(),
            currentValue: Math.round(current.currentValue / 10),
          }
        : null
      const previousSnapshot = previous
        ? { costValue: previous.currentValue, currentValue: Math.round(previous.currentValue / 10) }
        : null
      const yesterdaySnapshot = yesterday
        ? { costValue: yesterday.currentValue, currentValue: Math.round(yesterday.currentValue / 10) }
        : null
      return presentAdminProduct(p, sellableUsdtAmount, snapshot, previousSnapshot, yesterdaySnapshot)
    }),
  }
}



export type PromoInput = {
  readonly code: string
  readonly kind: string
  readonly value: number
  readonly maxUses: string
  readonly expiresAt: string
}

export async function createPromo(c: Container, input: PromoInput, newId: () => string): Promise<AdminResult> {
  let code: string
  try {
    code = normalizeCode(input.code)
  } catch {
    return { ok: false, error: "code" }
  }

  if (input.kind !== "PERCENT" && input.kind !== "FIXED") {
    return { ok: false, error: "kind" }
  }
  const kind = input.kind as PromoKind

  if (!Number.isFinite(input.value)) {
    return { ok: false, error: "amount" }
  }

  let percent: number | null = null
  let amountValue: number | null = null
  if (kind === "PERCENT") {
    if (input.value < 1 || input.value > 100) {
      return { ok: false, error: "percent" }
    }
    percent = percentFromDisplay(input.value)
  } else {
    if (input.value <= 0) {
      return { ok: false, error: "amount" }
    }
    const rate = await readEgpRate(c.settings)
    amountValue = Math.max(1, Math.round(Math.round(input.value * 100) / rate))
  }

  let maxUses: number | null = null
  if (input.maxUses.trim() !== "") {
    const parsed = Number(input.maxUses)
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return { ok: false, error: "maxuses" }
    }
    maxUses = parsed
  }

  let expiresAt: string | null = null
  if (input.expiresAt.trim() !== "") {
    const date = new Date(input.expiresAt)
    if (Number.isNaN(date.getTime())) {
      return { ok: false, error: "date" }
    }
    expiresAt = date.toISOString()
  }

  try {
    await c.promos.create({ id: newId(), code, kind, percent, amountValue, maxUses, expiresAt })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, error: "duplicate" }
    }
    throw error
  }

  return { ok: true }
}

export async function togglePromo(c: Container, id: string, active: boolean): Promise<void> {
  await c.promos.setActive(id, !active)
}

export async function readSettings(c: Container): Promise<AdminSettingsDto> {
  const [markup, vipCurve, vipLevels, egpStored, coinIndex, p2pValue, defaultMethod] = await Promise.all([
    readBaseMarkup(c.settings, "mlbb"),
    readVipMarkupCurve(c.settings, "mlbb"),
    readVipLevels(c.settings, "mlbb"),
    c.settings.get(EGP_RATE_KEY),
    readCoinIndex(c.settings),
    readP2pManualOverride(c.settings),
    readStorefrontDefaultMethod(c.settings),
  ])

  return {
    vipCurve: vipCurve ?? [{ coins: 0, percent: markup.percent }],
    vipLevels: vipLevels.map((level) => ({
      key: level.key,
      coins: level.coins,
      percent: level.percent,
      title: level.title,
      icon: level.icon,
      color: level.color,
    }) satisfies AdminLevelDto),
    egpRate:
      egpStored !== null && Number.isFinite(Number(egpStored)) ? egpStored : String(DEFAULT_EGP_RATE),
    coinIndex: coinIndex.indexMicro / 1_000_000,
    coinValueUsd: coinIndex.coinValue / 100,
    coinIndexCapPercent: coinIndex.capPercent,
    coinIndexUpdatedAt: coinIndex.updatedAt,
    coinIndexLastMovePercent: coinIndexLastMovePercent(coinIndex),
    coinIndexCapped: coinIndexCapped(coinIndex),
    p2pRateEgp: p2pValue === null ? null : p2pValue / 1000,
    defaultMethod,
  }
}

export type SettingsInput = {
  readonly egpRate: number
  readonly coinIndexCapPercent: number
  readonly p2pRateEgp?: string | number | null
  readonly defaultMethod?: string
}

export type VipLevelsInput = { readonly levels: readonly unknown[] }

const VIP_LEVELS_INVALID = "مستويات VIP مش صالحة"

export async function saveVipLevels(c: Container, input: VipLevelsInput): Promise<AdminResult> {
  if (!Array.isArray(input.levels) || input.levels.length < 2) {
    return { ok: false, error: VIP_LEVELS_INVALID }
  }

  const levels: Level[] = []
  for (let i = 0; i < input.levels.length; i++) {
    const entry = input.levels[i]
    if (!entry || typeof entry !== "object") {
      return { ok: false, error: VIP_LEVELS_INVALID }
    }
    const rec = entry as Record<string, unknown>
    const { key, title, icon, color } = rec
    if (typeof key !== "string" || typeof title !== "string" || typeof icon !== "string" || typeof color !== "string") {
      return { ok: false, error: VIP_LEVELS_INVALID }
    }
    const coins = Number(String(rec.coins ?? ""))
    const percent = Number(String(rec.percent ?? ""))
    if (!Number.isFinite(coins) || !Number.isFinite(percent) || coins < 0 || percent < 0) {
      return { ok: false, error: VIP_LEVELS_INVALID }
    }
    levels.push({
      key,
      coins,
      percent: percentFromDisplay(percent),
      title,
      icon: icon as Level["icon"],
      color: color as Level["color"],
    })
  }

  try {
    validateLevels(levels)
  } catch {
    return { ok: false, error: VIP_LEVELS_INVALID }
  }

  await persistVipLevels(c.settings, "mlbb", levels)
  return { ok: true }
}

export async function saveSettings(c: Container, input: SettingsInput): Promise<AdminResult> {
  if (!Number.isFinite(input.egpRate)) {
    return { ok: false, error: "invalid" }
  }
  if (!Number.isInteger(input.coinIndexCapPercent) || input.coinIndexCapPercent < 0 || input.coinIndexCapPercent > 10_000) {
    return { ok: false, error: "invalid" }
  }

  if (input.defaultMethod !== undefined && !isStorefrontMethod(input.defaultMethod)) {
    return { ok: false, error: "invalid" }
  }

  if (input.p2pRateEgp !== undefined && input.p2pRateEgp !== null) {
    const raw = String(input.p2pRateEgp).trim()
    if (raw === "") {
      await c.settings.set(P2P_RATE_MANUAL_KEY, "")
    } else {
      if (!/^\d+(\.\d+)?$/.test(raw)) {
        return { ok: false, error: "invalid" }
      }
      const parts = raw.split(".")
      if (parts.length === 2 && parts[1].length > 2) {
        return { ok: false, error: "invalid" }
      }
      const [intPart, fracPart = ""] = parts
      if (intPart === "") {
        return { ok: false, error: "invalid" }
      }
      // avoid leading zeros issues except for "0" itself - but must be positive
      const num = Number(raw)
      if (!Number.isFinite(num) || num <= 0) {
        return { ok: false, error: "invalid" }
      }
      if (num > 1000000) {
        return { ok: false, error: "invalid" }
      }
      const value = BigInt(intPart) * 100n + BigInt((fracPart + "00").slice(0, 2))
      if (value <= 0n) {
        return { ok: false, error: "invalid" }
      }
      await c.settings.set(P2P_RATE_MANUAL_KEY, value.toString())
    }
  } else if (input.p2pRateEgp === null) {
    await c.settings.set(P2P_RATE_MANUAL_KEY, "")
  } else if (input.p2pRateEgp === undefined) {
    // if not provided, don't change? but follow pattern of form - better to be permissive; but better handle empty case too
    // to match "empty/blank → store """ semantics if passed as empty
  }

  await c.settings.set(EGP_RATE_KEY, String(input.egpRate))
  await writeCoinIndexCap(c.settings, input.coinIndexCapPercent)
  if (input.defaultMethod !== undefined) {
    await writeStorefrontDefaultMethod(c.settings, input.defaultMethod)
  }

  return { ok: true }
}

export async function saveMarkup(c: Container, input: { markupPercent: number }): Promise<AdminResult> {
  if (!Number.isFinite(input.markupPercent) || input.markupPercent < 0) {
    return { ok: false, error: "invalid" }
  }

  await c.settings.set(markupBaseKey("mlbb"), String(percentFromDisplay(input.markupPercent)))

  return { ok: true }
}

export async function saveP2pSettings(
  c: Container,
  input: { windowHours: number; syncIntervalSeconds: number; outlierSigma: number },
): Promise<AdminResult> {
  if (!Number.isSafeInteger(input.windowHours) || input.windowHours < MIN_P2P_WINDOW_HOURS || input.windowHours > MAX_P2P_WINDOW_HOURS) {
    return { ok: false, error: "invalid" }
  }
  if (
    !Number.isSafeInteger(input.syncIntervalSeconds) ||
    input.syncIntervalSeconds < MIN_P2P_SYNC_INTERVAL_SECONDS ||
    input.syncIntervalSeconds > MAX_P2P_SYNC_INTERVAL_SECONDS
  ) {
    return { ok: false, error: "invalid" }
  }
  if (!Number.isSafeInteger(input.outlierSigma) || input.outlierSigma < MIN_P2P_OUTLIER_SIGMA || input.outlierSigma > MAX_P2P_OUTLIER_SIGMA) {
    return { ok: false, error: "invalid" }
  }
  try {
    await writeP2pSettings(c.settings, input)
  } catch {
    return { ok: false, error: "invalid" }
  }
  return { ok: true }
}

export async function saveCoinIndexCap(c: Container, capPercent: number): Promise<AdminResult> {
  if (!Number.isSafeInteger(capPercent) || capPercent < 0 || capPercent > 10_000) {
    return { ok: false, error: "invalid" }
  }
  try {
    await writeCoinIndexCap(c.settings, capPercent)
  } catch {
    return { ok: false, error: "invalid" }
  }
  return { ok: true }
}

export type AdminGatewaySettingsDto = GatewaySettings

function isGatewaySettings(input: unknown): input is GatewaySettings {
  if (input === null || typeof input !== "object") return false
  const record = input as Record<string, unknown>
  return (
    typeof record.card === "boolean" &&
    typeof record.wallet === "boolean" &&
    typeof record.crypto === "boolean" &&
    typeof record.coins === "boolean" &&
    typeof record.fulfilmentEnabled === "boolean"
  )
}

export async function readAdminGateways(c: Container): Promise<AdminGatewaySettingsDto> {
  return await c.gatewaySettings()
}

export async function saveAdminGateways(c: Container, input: GatewaySettings): Promise<AdminResult> {
  if (!isGatewaySettings(input)) {
    return { ok: false, error: "invalid" }
  }
  try {
    await writeGatewaySettings(c.settings, input)
  } catch {
    return { ok: false, error: "invalid" }
  }
  return { ok: true }
}

export async function listUsers(c: Container, skip: number, take: number, q?: string): Promise<AdminUserPageDto> {
  const query = typeof q === "string" ? q.trim().toLowerCase() : ""
  const { rows, total } = await c.accounts.list({ skip, take })
  const filtered = query === ""
    ? rows
    : rows.filter((row) => row.username.toLowerCase().includes(query) || row.email.toLowerCase().includes(query))
  return {
    rows: filtered.map((row) => ({
      id: row.id,
      clientId: row.clientId,
      username: row.username,
      email: row.email,
      coinBalance: row.coinBalance,
      createdAt: row.createdAt,
    })),
    total: query === "" ? total : filtered.length,
    skip,
  }
}

export async function readUser(c: Container, id: string): Promise<AdminUserDetailDto | null> {
  const account = await c.accounts.findById(id)
  if (account === null) return null

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
  const [wallet, entries, coinsConsumed30d, curve, override, orders, stats, levels, profiles] = await Promise.all([
    c.wallets.getOrCreate(account.clientId),
    c.wallets.listEntries(account.clientId, 20),
    readQualifyingVolume(c.activity, account.clientId, now),
    readVipMarkupCurve(c.settings, "mlbb"),
    readMarkupOverride(c.settings, account.clientId),
    c.orders.listByClient(account.clientId, 50),
    c.orders.summarizeByClient(account.clientId, monthStart),
    readVipLevels(c.settings, "mlbb"),
    c.gamingProfiles.listByClient(account.clientId),
  ])

  const markupPercent = await resolveClientMarkup(c.settings, "mlbb", {
    clientId: account.clientId,
    coinsConsumed: coinsConsumed30d,
  })

  const currentLevel = levelAt(levels, coinsConsumed30d)

  return {
    account: { id: account.id, email: account.email, username: account.username, clientId: account.clientId },
    wallet: { coinBalance: wallet.coinBalance },
    entries: entries.map((entry) => ({
      id: entry.id,
      amount: entry.amount,
      reason: entry.reason,
      createdAt: entry.createdAt,
    })),
    coinsConsumed30d,
    markupPercent,
    nextBreakpoint: curve === null ? null : nextBreakpoint(curve, coinsConsumed30d),
    override,
    level: {
      key: currentLevel.key,
      title: currentLevel.title,
      icon: currentLevel.icon,
      color: currentLevel.color,
      coins: currentLevel.coins,
      percent: currentLevel.percent,
    },
    stats,
    orders: orders.map(
      (o): AdminUserOrderDto => ({
        token: o.token,
        status: o.status,
        productName: o.product.name,
        game: o.product.game,
        userId: o.player.userId,
        serverId: o.player.serverId,
        price: o.price,
        createdAt:
          o.createdAt === null || o.createdAt === undefined
            ? null
            : o.createdAt instanceof Date
              ? o.createdAt.toISOString()
              : String(o.createdAt),
      }),
    ),
    profiles: profiles.map((p) => ({
      id: p.id,
      game: p.game,
      userId: p.userId,
      serverId: p.serverId,
      playerName: p.playerName ?? null,
      createdAt: p.createdAt ?? null,
    })),
  }
}

export type MarkupOverrideInput = {
  readonly clientId: string
  readonly markupPercent: number
  readonly note?: string
}

export async function saveMarkupOverride(c: Container, input: MarkupOverrideInput): Promise<AdminResult> {
  if (input.clientId.trim() === "") {
    return { ok: false, error: "account" }
  }
  if (!Number.isFinite(input.markupPercent) || input.markupPercent < 0) {
    return { ok: false, error: "invalid" }
  }
  const percent = percentFromDisplay(input.markupPercent)
  if (!Number.isSafeInteger(percent) || percent < 0) {
    return { ok: false, error: "invalid" }
  }
  const note = input.note?.trim()
  await c.settings.set(
    markupOverrideKey(input.clientId),
    JSON.stringify({
      percent,
      ...(note ? { note } : {}),
      updatedAt: new Date().toISOString(),
    }),
  )
  return { ok: true }
}

export async function clearMarkupOverride(c: Container, clientId: string): Promise<AdminResult> {
  if (clientId.trim() === "") {
    return { ok: false, error: "account" }
  }
  await c.settings.delete(markupOverrideKey(clientId))
  return { ok: true }
}

export type WalletAdjustment = {
  readonly clientId: string
  readonly accountId: string
  readonly amount: number
  readonly direction: string
  readonly reason: string
}

export async function adjustWallet(c: Container, input: WalletAdjustment): Promise<WalletOutcomeDto> {
  let accountId = input.accountId
  if (accountId === "" && input.clientId !== "") {
    const { rows } = await c.accounts.list({ skip: 0, take: 1000 })
    accountId = rows.find((row) => row.clientId === input.clientId)?.id ?? ""
  }

  if (input.direction !== "credit" && input.direction !== "debit") {
    return { ok: false, error: "invalid", accountId }
  }

  try {
    assertPositiveCoins(input.amount)
  } catch {
    return { ok: false, error: "amount", accountId }
  }

  if (input.clientId === "") {
    return { ok: false, error: "account", accountId }
  }

  if (input.reason.trim() === "" && input.direction === "debit") {
    return { ok: false, error: "reason", accountId }
  }

  if (input.direction === "credit") {
    await c.wallets.credit(input.clientId, input.amount, input.reason.trim() === "" ? "grant" : input.reason)
    return { ok: true, accountId }
  }

  const debited = await c.wallets.debit(input.clientId, input.amount, input.reason)
  return debited ? { ok: true, accountId } : { ok: false, error: "insufficient", accountId }
}


export function presentAchievement(rule: AchievementRule): AdminAchievementDto {
  return {
    id: rule.id,
    title: rule.title,
    description: rule.description,
    icon: rule.icon,
    color: rule.color,
    type: rule.type,
    target: rule.target,
    active: rule.active,
    sortOrder: rule.sortOrder,
  }
}

export async function listAchievements(c: Container): Promise<AdminAchievementDto[]> {
  const rules = await c.achievements.listAll()
  return rules.map(presentAchievement)
}

export async function createAchievement(
  c: Container,
  input: AdminAchievementInput,
  newId: () => string,
): Promise<AdminAchievementDto> {
  const rule = achievementRule({ id: newId(), ...input })
  const created = await c.achievements.create(rule)
  return presentAchievement(created)
}

export async function updateAchievement(
  c: Container,
  id: string,
  input: AdminAchievementInput,
): Promise<AdminAchievementDto> {
  const rule = achievementRule({ id, ...input })
  const { id: _id, ...data } = rule
  const updated = await c.achievements.update(id, data)
  return presentAchievement(updated)
}

export async function removeAchievement(c: Container, id: string): Promise<void> {
  await c.achievements.remove(id)
}

export async function recordDeposit(
  c: Container,
  input: { clientId: string; currency: CurrencyCode; amountValue: number },
): Promise<
  | { ok: true; deposit: { id: string; currency: string; amountValue: number; rateValue: number; coins: number; wacEgpValue: number; egpValue: number; createdAt: string }; wallet: { clientId: string; coinBalance: number } }
  | { ok: false; error: string }
> {
  const outcome = await c.recordDeposit(input)
  if (!outcome.ok) {
    return { ok: false, error: outcome.error }
  }
  const d = outcome.deposit
  return {
    ok: true,
    deposit: {
      id: d.id,
      currency: d.currency,
      amountValue: d.amountValue,
      rateValue: d.rateValue,
      coins: d.coins,
      wacEgpValue: d.wacEgpValue,
      egpValue: d.egpValue,
      createdAt: d.createdAt,
    },
    wallet: { clientId: outcome.wallet.clientId, coinBalance: outcome.wallet.coinBalance },
  }
}

export type RecordFundingInput = {
  readonly egpPaidValue: number
  readonly usdtValue: number
}

export async function recordFunding(
  c: Container,
  input: RecordFundingInput,
): Promise<
  | { ok: true; funding: { id: string; egpPaidValue: number; usdtValue: number; createdAt: string } }
  | { ok: false; error: string }
> {
  let balance: Awaited<ReturnType<Container["distributor"]["getBalance"]>>
  let snapshot: Awaited<ReturnType<Container["treasury"]["snapshot"]>>
  try {
    balance = await c.distributor.getBalance()
    snapshot = await c.treasury.snapshot()
  } catch {
    return { ok: false, error: "exceeds_free" }
  }
  if (input.usdtValue > freeUsdtValue(balance.balanceValue, snapshot.usdtValue)) {
    return { ok: false, error: "exceeds_free" }
  }
  try {
    const f = await c.treasury.recordFunding({
      egpPaidValue: input.egpPaidValue,
      usdtValue: input.usdtValue,
    })
    return {
      ok: true,
      funding: {
        id: f.id,
        egpPaidValue: f.egpPaidValue,
        usdtValue: f.usdtValue,
        createdAt: f.createdAt,
      },
    }
  } catch (error) {
    if (error instanceof RangeError) {
      return { ok: false, error: "invalid" }
    }
    throw error
  }
}

export async function rollbackFunding(
  c: Container,
  id: string,
): Promise<{ ok: true } | { ok: false; error: "not_found" | "locked" | "invalid" }> {
  if (id.trim() === "") {
    return { ok: false, error: "invalid" }
  }
  const lot = await c.fundings.findById(id)
  if (lot === null) {
    return { ok: false, error: "not_found" }
  }
  const [snapshot, coins, coinIndex] = await Promise.all([c.treasury.snapshot(), c.coinSupply.totalCoins(), readCoinIndex(c.settings)])
  const reserved = reservedUsdtValue(coins, coinIndex.coinValue)
  const recordedAfter = snapshot.usdtValue - lot.usdtValue
  const basisAfter = snapshot.basisEgpValue - lot.egpPaidValue
  if (recordedAfter < 0 || basisAfter < 0 || recordedAfter < reserved) {
    return { ok: false, error: "locked" }
  }
  const removed = await c.fundings.remove(id)
  if (!removed) {
    return { ok: false, error: "not_found" }
  }
  return { ok: true }
}

export async function readTreasuryDashboard(c: Container): Promise<TreasuryDashboardDto> {
  const snapshot = await c.treasury.snapshot()

  const rate = await readEgpRate(c.settings)

  let balance: TreasuryDashboardDto["balance"] = null
  let balanceAt: string | null = null
  let balanceError = false
  let liveUsdtValue: number | null = null
  try {
    const distributor = await c.distributor.getBalance()
    liveUsdtValue = distributor.balanceValue
    balance = {
      usdValue: distributor.balanceValue,
      egpValue: toEgp(money(usdMinorFloorFromUsdtMilli(distributor.balanceValue), "USD"), rate).value,
    }
    balanceAt = new Date().toISOString()
  } catch {
    balanceError = true
    balanceAt = null
  }

  let p2pEgpPerUsdtValue: number | null = null
  let p2pMaxEgpPerUsdtValue: number | null = null
  try {
    const p2pRate = await c.p2pRate.read()
    p2pEgpPerUsdtValue = p2pRate?.egpPerUsdtValue ?? null
    p2pMaxEgpPerUsdtValue = p2pRate?.range?.maxEgpPerUsdtValue ?? null
  } catch {
    p2pEgpPerUsdtValue = null
    p2pMaxEgpPerUsdtValue = null
  }

  const coinIndex = await readCoinIndex(c.settings)
  const [depositRates, fundingsRaw, depositsRaw, consumptionsRaw, products, bucketReserve, coinsOutstanding] =
    await Promise.all([
      Promise.all(
        (["EGP", "USD"] as const).map(async (currency) => ({
          currency,
          rateValue: await readDepositRate(
            c.settings,
            currency,
            snapshot.wacEgpValue,
            coinIndex.coinValue,
          ),
        })),
      ),
      c.fundings.listRecent(50),
      c.deposits.listRecent(50),
      c.consumptions.listRecent(50),
      c.products.listAll("mlbb"),
      c.productReserves.totalBalance(),
      c.coinSupply.totalCoins(),
    ])

  const snapshots = await c.productReserveLedger.snapshotAll(
    products.map((p) => ({ productId: p.id, costValue: p.cost.value })),
  )
  const snapshotByProductId = new Map(snapshots.map((s) => [s.productId, s]))
  const reserves: ProductReserveSummaryDto[] = products.map((p) => {
    const snap = snapshotByProductId.get(p.id)
    const defaultCeiling = defaultReserveCeilingValue(p.cost.value)
    return {
      productId: p.id,
      productName: p.name,
      currency: p.cost.currency,
      balanceValue: snap?.balanceValue ?? 0,
      ceilingValue: snap?.ceilingValue ?? defaultCeiling,
      headroomValue: snap?.headroomValue ?? defaultCeiling,
      overflowTotalValue: snap?.overflowTotalValue ?? 0,
    }
  })
  const freeUsdtAmount = freeUsdtValue(liveUsdtValue, snapshot.usdtValue)
  const coinBackingUsdtAmount = reservedUsdtValue(coinsOutstanding, coinIndex.coinValue)
  const availableUsdtAmount = availableUsdtValue(
    snapshot.usdtValue,
    coinBackingUsdtAmount + bucketReserve,
  )

  const fundings = fundingsRaw.map((f) => ({
    id: f.id,
    egpPaidValue: f.egpPaidValue,
    usdtValue: f.usdtValue,
    createdAt: f.createdAt,
  }))

  const deposits = depositsRaw.map((d) => ({
    id: d.id,
    clientId: d.clientId,
    currency: d.currency,
    amountValue: d.amountValue,
    rateValue: d.rateValue,
    coins: d.coins,
    wacEgpValue: d.wacEgpValue,
    egpValue: d.egpValue,
    createdAt: d.createdAt,
  }))

  const consumptions = consumptionsRaw.map((row) => ({
    id: row.id,
    orderId: row.orderId,
    usdtValue: row.usdtValue,
    basisEgpValue: row.basisEgpValue,
    wacEgpValue: row.wacEgpValue,
    createdAt: row.createdAt,
  }))

  return {
    balance,
    balanceAt,
    balanceError,
    p2pEgpPerUsdtValue,
    p2pMaxEgpPerUsdtValue,
    recordedUsdtValue: snapshot.usdtValue,
    recordedBasisEgpValue: snapshot.basisEgpValue,
    wacEgpValue: snapshot.wacEgpValue,
    freeUsdtValue: freeUsdtAmount,
    availableUsdtValue: availableUsdtAmount,
    depositRates,
    fundings,
    deposits,
    consumptions,
    reserves,
  }
}


export async function syncCatalogue(c: Container): Promise<void> {
  await runCatalogueSync({
    sync: c.syncCatalogue,
    history: c.costHistory,
    force: true,
  })
}

export async function syncCatalogueIfDue(c: Container) {
  return runCatalogueSync({ sync: c.syncCatalogue, history: c.costHistory, force: false })
}

export async function listProducts(c: Container): Promise<AdminProductOptionDto[]> {
  const products = await c.products.listActive("mlbb")
  return products.map((p) => ({ id: p.id, name: p.name }))
}


export async function createManualOrder(
  c: Container,
  input: ManualOrderInput,
): Promise<CreateManualOrderResult> {
  const clientId = input.clientId.trim()
  const productId = input.productId.trim()
  const userId = input.userId.trim()
  const serverId = input.serverId.trim()
  if (clientId === "" || productId === "" || userId === "" || serverId === "") {
    return { ok: false, error: "invalid" }
  }

  const foundClient = await c.clients.findById(clientId)
  if (foundClient === null) {
    return { ok: false, error: "client-not-found" }
  }

  const products = await c.products.listActive("mlbb")
  const found = products.find((p) => p.id === productId)
  if (found === undefined) {
    return { ok: false, error: "product-not-found" }
  }

  if (c.liveReady) {
    try {
      const snapshot = await c.treasury.snapshot()
      const [coins, coinValue, bucketReserve] = await Promise.all([
        c.coinSupply.totalCoins(),
        readCoinValue(c.settings),
        c.productReserves.totalBalance(),
      ])
      const available = availableUsdtValue(snapshot.usdtValue, reservedUsdtValue(coins, coinValue) + bucketReserve)
      let liveUsdtValue: number | null = null
      try {
        liveUsdtValue = (await c.distributor.getBalance()).balanceValue
      } catch {
        liveUsdtValue = null
      }
      const sellable = sellableUsdtValue(liveUsdtValue, available)
      const availability = productAvailability({
        active: true,
        costValue: found.cost.value,
        sellableUsdtValue: sellable === null ? null : usdMinorFloorFromUsdtMilli(sellable),
      })
      if (!availability.buyable) return { ok: false, error: "unavailable" }
    } catch {
      return { ok: false, error: "unavailable" }
    }
  }

  let target: ReturnType<typeof player>
  try {
    target = player(userId, serverId)
  } catch {
    return { ok: false, error: "player" }
  }

  const check = await c.distributor.checkPlayer({ game: "mlbb", player: target })
  if (!check.valid) return { ok: false, error: "player" }

  const coinsConsumed = await readQualifyingVolume(c.activity, clientId, new Date())
  const resolvedMarkup = await resolveClientMarkup(c.settings, "mlbb", {
    clientId,
    coinsConsumed,
  })
  const coinValue = await readCoinValue(c.settings)

  const { rows } = await c.accounts.list({ skip: 0, take: 10000 })
  const account = rows.find((row) => row.clientId === clientId) ?? null
  let profileId = (await c.gamingProfiles.findByClientAndPlayer({ clientId, game: found.game, userId, serverId }))?.id ?? null
  if (profileId === null) {
    const created = await c.gamingProfiles.add({
      id: randomUUID(),
      clientId,
      accountId: account?.id ?? null,
      userId,
      serverId,
      game: found.game,
      playerName: check.name ?? input.playerName ?? null,
    })
    profileId = created.id
  }

  const placed = await c.placeOrder({
    client: foundClient,
    product: found,
    player: target,
    markup: markup(resolvedMarkup),
    coinValue,
    promoCode: null,
    profileId,
    playerName: check.name ?? input.playerName ?? null,
    source: "MANUAL",
  })

  const awaiting = await c.requestOrderPayment({ orderId: placed.order.id })
  return { ok: true, order: presentAdminOrder(awaiting) }
}

export async function orderAction(
  c: Container,
  input: { orderId: string; action: OrderActionName | string },
): Promise<AdminResult> {
  const order = await c.orders.findById(input.orderId)
  if (order === null) return { ok: false, error: "not-found" }

  switch (input.action) {
    case "confirm-payment": {
      if (order.source !== "MANUAL") return { ok: false, error: "source" }
      if (order.status !== "AWAITING_PAYMENT") return { ok: false, error: "status" }
      const r = await c.payWithCoins({ orderId: input.orderId })
      if (r.ok) return { ok: true }
      return { ok: false, error: r.error }
    }
    case "expire": {
      if (order.status !== "AWAITING_PAYMENT") return { ok: false, error: "status" }
      const existing = await c.payments.findByProviderReference("COINS", `coins:${order.id}`)
      if (existing !== null) return { ok: false, error: "payment-exists" }
      const next = apply(order, "PAYMENT_EXPIRED")
      try {
        await c.orders.update(next, "AWAITING_PAYMENT")
      } catch (e) {
        if (e instanceof StaleOrder) return { ok: false, error: "conflict" }
        throw e
      }
      return { ok: true }
    }
    case "fulfil": {
      if (order.status !== "PAID") return { ok: false, error: "status" }
      await c.fulfilOrder(order)
      return { ok: true }
    }
    case "sync": {
      if (order.status !== "FULFILLING") return { ok: false, error: "status" }
      await c.syncFulfilment(order)
      return { ok: true }
    }
    case "refund": {
      if (order.status !== "FAILED") return { ok: false, error: "status" }
      await c.refundOrder(order)
      return { ok: true }
    }
    default:
      return { ok: false, error: "invalid-action" }
  }
}



export async function readProductPricingView(
  c: Container,
  productId: string,
): Promise<ProductPricingViewDto | null> {
  const id = decodePathSegment(productId)
  const products = await c.products.listAll("mlbb")
  const product = products.find((p) => p.id === id || p.id === productId)
  if (!product) return null

  const [pricing, maxEffectivePercent, guardConfig, p2p, snapshot, levels, coinIndex, rules] = await Promise.all([
    readProductPricing(c.productPricing, product.id),
    readMaxEffectivePercent(c.settings),
    readGuardConfig(c.settings),
    c.p2pRate.read(),
    c.treasury.snapshot(),
    readVipLevels(c.settings, "mlbb"),
    readCoinIndex(c.settings),
    readPricingRules(c.settings, product.game),
  ])

  const market = p2p?.egpPerUsdtValue ?? null
  const wac = milliFromIsoMinor(snapshot.wacEgpValue, "EGP")
  const wacEgpValue = snapshot.wacEgpValue
  if (wacEgpValue <= 0) {
    throw new Error("WAC unavailable: cannot compute product EGP price")
  }
  const costEgp = wacEgpPrice(product.cost, wacEgpValue)
  if (costEgp === null) {
    throw new Error("WAC unavailable: cannot compute product EGP price")
  }
  const guardPercent = guardMarkupPercent(market, wac, guardConfig)

  const rows: Array<{ key: string; title: string; coins: number }> = []
  if (!levels.some((l) => l.coins === 0)) {
    rows.push({ key: "base", title: "بدون استهلاك", coins: 0 })
  }
  for (let i = 0; i < levels.length; i++) {
    const level = levels[i]
    rows.push({ key: level.key, title: level.title, coins: level.coins })
  }

  const tiers: ProductPricingTierDto[] = []
  let bandId: string | null = null
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const resolved = await resolveMarkup(c.settings, "mlbb", { clientId: null, coinsConsumed: row.coins })
    const priced = priceWithPricing({
      product,
      resolvedPercent: resolved.percent,
      markupLayer: resolved.layer,
      formula: pricing,
      guardPercent,
      maxEffectivePercent,
      wacEgpValue,
      coinValue: coinIndex.coinValue,
    })
    const draft = resolveDraftPricing({
      rules,
      costValue: product.cost.value,
      currency: product.cost.currency as CurrencyCode,
      levelKey: row.key,
      levelPercent: resolved.percent,
    })
    if (i === 0) bandId = draft.bandId
    tiers.push({
      key: row.key,
      title: row.title,
      coins: row.coins,
      layer: resolved.layer,
      resolvedPercent: resolved.percent,
      effectivePercent: priced.trace.effectivePercent,
      price: priced.price,
      egp: priced.egp,
      coinsOut: priced.coins,
      trace: priced.trace as PricingTraceDto,
      recommended: {
        costValue: product.cost.value,
        reserveValue: draft.reserveValue,
        markupValue: draft.profitValue,
        priceValue: draft.priceValue,
        reservePercent: draft.reservePercent,
        profitPercent: draft.profitPercent,
      },
    })
  }

  return {
    productId,
    bandId: tiers.length > 0 ? bandId : null,
    pricing: {
      markupMultiplierPercent: pricing.markupMultiplierPercent,
      markupAdjustmentPercent: pricing.markupAdjustmentPercent,
      guardExempt: pricing.guardExempt,
    },
    maxEffectivePercent,
    costEgp,
    guard: {
      passThroughPercent: guardConfig.passThroughPercent,
      capPercent: guardConfig.capPercent,
      floorPercent: guardConfig.floorPercent,
      baseReservePercent: BASE_RESERVE_PERCENT,
      marketEgpPerUsdtValue: market,
      wacEgpPerUsdtValue: wac,
      guardPercent,
    },
    tiers,
  }
}

export async function previewProductSellPriceEgp(
  c: Container,
  amounts: readonly number[],
): Promise<MoneyDto[] | null> {
  let snapshot: Awaited<ReturnType<Container["treasury"]["snapshot"]>>
  try {
    snapshot = await c.treasury.snapshot()
  } catch {
    return null
  }
  const wacEgpValue = snapshot.wacEgpValue
  if (!Number.isSafeInteger(wacEgpValue) || wacEgpValue <= 0) return null
  const out: MoneyDto[] = []
  for (const amount of amounts) {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new RangeError()
    }
    const egp = wacEgpPrice(money(amount, "USD"), wacEgpValue)
    if (egp === null) return null
    out.push({ value: egp.value, currency: egp.currency })
  }
  return out
}

export async function readPricingRulesView(c: Container, game: string): Promise<PricingRulesDto> {
  return await readPricingRules(c.settings, game)
}

export async function savePricingRulesConfig(
  c: Container,
  game: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const validated = pricingRules(input)
    await savePricingRules(c.settings, game, validated)
    return { ok: true }
  } catch (error) {
    if (error instanceof RangeError) {
      return { ok: false, error: "invalid" }
    }
    throw error
  }
}

export async function saveProductPricingFormula(
  c: Container,
  productId: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (typeof productId !== "string" || productId.trim() === "") {
    return { ok: false, error: "invalid" }
  }
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "invalid" }
  }
  const product = await findProductById(c, productId)
  if (product === null) {
    return { ok: false, error: "not_found" }
  }
  const rec = input as Record<string, unknown>
  try {
    const validated = productPricing({
      markupMultiplierPercent: rec.markupMultiplierPercent as number | undefined,
      markupAdjustmentPercent: rec.markupAdjustmentPercent as number | undefined,
      guardExempt: rec.guardExempt as boolean | undefined,
    })
    await saveProductPricing(c.productPricing, product.id, validated)
    return { ok: true }
  } catch (error) {
    if (error instanceof RangeError) {
      return { ok: false, error: "invalid" }
    }
    throw error
  }
}

async function findProductById(c: Container, productId: string): Promise<Product | null> {
  const id = decodePathSegment(productId)
  const products = await c.products.listAll("mlbb")
  return products.find((p) => p.id === id || p.id === productId) ?? null
}

export async function readProductSellPrices(
  c: Container,
  productId: string,
): Promise<ProductSellPricesDto | null> {
  const product = await findProductById(c, productId)
  if (product === null) return null
  const [levels, rows] = await Promise.all([
    readVipLevels(c.settings, product.game),
    c.sellPrices.listByProduct(product.id),
  ])
  const levelKeys = new Set(levels.map((l) => l.key))
  const costValue = product.cost.value
  const currency = product.cost.currency
  const prices: ProductSellPriceDto[] = rows
    .filter((p) => levelKeys.has(p.levelKey))
    .map((p) => {
      const amounts = sellPriceAmounts({
        costValue,
        currency,
        reservePercent: p.reservePercent,
        profitPercent: p.profitPercent,
      })
      return {
        levelKey: p.levelKey,
        costValue: amounts.costValue,
        reservePercent: p.reservePercent,
        profitPercent: p.profitPercent,
        reserveValue: amounts.reserveValue,
        profitValue: amounts.profitValue,
        priceValue: amounts.priceValue,
        currency: p.currency,
        confirmedAt: p.confirmedAt,
      }
    })
  return { costValue: product.cost.value, currency: product.cost.currency, prices }
}

export async function readProductStats(
  c: Container,
  productId: string,
): Promise<AdminProductStatsDto | null> {
  const product = await findProductById(c, productId)
  if (product === null) return null
  const monthStart = startOfMonthInTimeZone(new Date(), "Africa/Cairo").toISOString()
  const summary = await c.orders.summarizeByProduct(product.id, monthStart)
  return {
    productId: product.id,
    currency: product.cost.currency,
    monthStart,
    lifetime: summary.lifetime,
    thisMonth: summary.thisMonth,
  }
}

export async function saveProductSellPrices(
  c: Container,
  productId: string,
  input: SaveProductSellPricesInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const product = await findProductById(c, productId)
  if (product === null) return { ok: false, error: "not_found" }
  if (input === null || typeof input !== "object" || !Array.isArray((input as SaveProductSellPricesInput).prices)) {
    return { ok: false, error: "invalid" }
  }
  const levels = await readVipLevels(c.settings, product.game)
  const levelKeys = new Set(levels.map((l) => l.key))
  const prices = (input as SaveProductSellPricesInput).prices
  const seenLevelKeys = new Set<string>()
  try {
    const validated = prices.map((row) => {
      const levelKey = typeof row.levelKey === "string" ? row.levelKey.trim() : ""
      if (!levelKeys.has(levelKey)) {
        throw new Error("unknown_level_key")
      }
      if (seenLevelKeys.has(levelKey)) {
        throw new Error("duplicate_level_key")
      }
      seenLevelKeys.add(levelKey)
      return productSellPrice({
        productId: product.id,
        levelKey,
        reservePercent: row.reservePercent,
        profitPercent: row.profitPercent,
        currency: typeof row.currency === "string" ? row.currency : "",
        confirmedAt: new Date().toISOString(),
      })
    })
    await c.sellPrices.replaceAll(product.id, validated)
    await c.productActivity.append([
      { productId: product.id, kind: "PRICE_PUBLISHED", createdAt: new Date().toISOString() },
    ])
    return { ok: true }
  } catch (error) {
    if (error instanceof Error && error.message === "unknown_level_key") {
      return { ok: false, error: "unknown_level_key" }
    }
    if (error instanceof Error && error.message === "duplicate_level_key") {
      return { ok: false, error: "duplicate_level_key" }
    }
    if (error instanceof RangeError) {
      return { ok: false, error: "invalid" }
    }
    throw error
  }
}

function toActivityIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "string") {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
    return value
  }
  if (typeof value === "number") {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  return new Date().toISOString()
}

export async function readProductActivity(
  c: Container,
  productId: string,
  limit: number,
): Promise<ProductActivityListDto> {
  const [activityRows, movements, orders, costRows] = await Promise.all([
    (async () => {
      try {
        const src = (c as any).productActivity
        const fn = src?.listByProduct
        if (typeof fn !== "function") return []
        return await fn.call(src, productId, limit)
      } catch {
        return []
      }
    })(),
    (async () => {
      try {
        const src = (c as any).productReserves
        let fn = src?.listMovements
        if (typeof fn === "function") return await fn.call(src, productId, limit)
        const src2 = (c as any).productReserveLedger
        fn = src2?.listMovements
        if (typeof fn === "function") return await fn.call(src2, productId, limit)
        return []
      } catch {
        return []
      }
    })(),
    (async () => {
      try {
        const src = (c as any).orders
        const fn = src?.listRecentByProduct
        if (typeof fn !== "function") return []
        return await fn.call(src, productId, ["PAID", "DELIVERED"], limit)
      } catch {
        return []
      }
    })(),
    (async () => {
      try {
        const candidates = [ (c as any).costHistory, (c as any).products ]
        for (const src of candidates) {
          if (!src) continue
          for (const name of ["listByProduct", "listCostHistory", "listCostHistoryByProduct", "list", "listRecent", "listRecentByProduct"]) {
            const fn = src[name]
            if (typeof fn === "function") {
              return await fn.call(src, productId, limit)
            }
          }
        }
        return []
      } catch {
        return []
      }
    })(),
  ])

  const items: ProductActivityItemDto[] = []

  for (const r of (activityRows ?? []) as any[]) {
    const row = r ?? {}
    items.push({
      id: `activity:${row.id ?? row.createdAt ?? ""}`,
      kind: row.kind as any,
      at: toActivityIso(row.createdAt),
      orderId: row.orderId ?? null,
      value: typeof row.value === "number" ? row.value : null,
      currency: row.currency ?? null,
      note: row.note ?? null,
      actor: row.actor ?? null,
    })
  }

  for (const m of (movements ?? []) as any[]) {
    const row = m ?? {}
    items.push({
      id: `movement:${row.id}`,
      kind: row.kind as any,
      at: toActivityIso(row.createdAt),
      orderId: row.orderId ?? null,
      value: typeof row.value === "number" ? row.value : null,
      currency: row.currency ?? null,
      note: row.note ?? null,
      actor: row.actor ?? null,
    })
  }

  for (const o of (orders ?? []) as any[]) {
    const row = o ?? {}
    const status = row.status
    const kind = status === "DELIVERED" ? "ORDER_DELIVERED" : "ORDER_PAID"
    let value: number | null = null
    let currency: string | null = null
    const price = row.price
    if (price && typeof price === "object") {
      if (typeof price.value === "number") value = price.value
      if (typeof price.currency === "string") currency = price.currency
    }
    if (value === null && typeof row.priceValue === "number") {
      value = row.priceValue
      if (typeof row.currency === "string") currency = row.currency
    }
    if (value === null && typeof row.value === "number") {
      value = row.value
      if (typeof row.currency === "string") currency = row.currency
    }
    items.push({
      id: `order:${row.id}`,
      kind,
      at: toActivityIso(row.createdAt),
      orderId: row.id ?? null,
      value,
      currency,
      note: null,
      actor: null,
    })
  }

  for (const ch of (costRows ?? []) as any[]) {
    const row = ch ?? {}
    items.push({
      id: `cost:${row.id ?? row.recordedAt ?? ""}`,
      kind: "COST_CHANGED",
      at: toActivityIso(row.recordedAt ?? row.createdAt),
      orderId: null,
      value: typeof row.costValue === "number" ? row.costValue : null,
      currency: "USDT",
      note: null,
      actor: null,
    })
  }

  items.sort((a, b) => {
    if (a.at !== b.at) return a.at < b.at ? 1 : -1
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })

  return { productId, items: items.slice(0, limit) }
}

export async function readProductReserveView(
  c: Container,
  productId: string,
): Promise<import("./contracts/admin").ProductReserveViewDto | null> {
  const product = await findProductById(c, productId)
  if (product === null) return null
  const costValue = product.costValue ?? product.cost.value
  const currency = product.cost.currency
  const bucket = await c.productReserves.getBucket(product.id)
  const snapshot = await c.productReserveLedger.snapshot(product.id, costValue)
  const defaultCeiling = defaultReserveCeilingValue(costValue)
  if (bucket === null || snapshot === null) {
    return {
      productId: product.id,
      currency,
      ceilingValue: defaultCeiling,
      defaultCeilingValue: defaultCeiling,
      isCustomCeiling: false,
      balanceValue: 0,
      headroomValue: defaultCeiling,
      overflowTotalValue: 0,
      movements: [],
    }
  }
  const movements = await c.productReserveLedger.listMovements(product.id, 50)
  return {
    productId: product.id,
    currency,
    ceilingValue: snapshot.ceilingValue,
    defaultCeilingValue: defaultCeiling,
    isCustomCeiling: bucket.ceilingValue !== null,
    balanceValue: snapshot.balanceValue,
    headroomValue: snapshot.headroomValue,
    overflowTotalValue: snapshot.overflowTotalValue,
    movements: movements.map((m) => ({
      id: m.id,
      kind: m.kind as "RESERVE_IN" | "RESERVE_RELEASE" | "PROFIT_OVERFLOW",
      value: m.value,
      currency: m.currency,
      orderId: m.orderId,
      note: m.note,
      actor: m.actor,
      createdAt: new Date(m.createdAt).toISOString(),
    })),
  }
}

export async function saveProductReserveCeiling(
  c: Container,
  productId: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const product = await findProductById(c, productId)
  if (product === null) return { ok: false, error: "not_found" }
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "invalid_ceiling" }
  }
  const rec = input as Record<string, unknown>
  if (!Object.prototype.hasOwnProperty.call(rec, "ceilingValue")) {
    return { ok: false, error: "invalid_ceiling" }
  }
  const cv = rec.ceilingValue
  if (!(cv === null || (typeof cv === "number" && Number.isSafeInteger(cv) && cv >= 0))) {
    return { ok: false, error: "invalid_ceiling" }
  }
  const costValue = product.costValue ?? product.cost.value
  const currency = product.cost.currency
  await c.productReserveLedger.setCeiling({ productId: product.id, currency, ceilingValue: cv })
  if (cv === null) {
    await c.productActivity.append([
      { productId: product.id, kind: "CEILING_RESET", createdAt: new Date().toISOString() },
    ])
  } else {
    await c.productActivity.append([
      { productId: product.id, kind: "CEILING_SET", value: cv, currency, createdAt: new Date().toISOString() },
    ])
  }
  return { ok: true }
}

export async function adjustProductReserve(
  c: Container,
  productId: string,
  input: unknown,
): Promise<{ ok: true; appliedValue: number; rejectedValue: number } | { ok: false; error: string }> {
  const product = await findProductById(c, productId)
  if (product === null) return { ok: false, error: "not_found" }
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "invalid_action" }
  }
  const rec = input as Record<string, unknown>
  const action = rec.action
  if (action !== "reserve" && action !== "release") {
    return { ok: false, error: "invalid_action" }
  }
  const value = rec.value
  if (!(typeof value === "number" && Number.isSafeInteger(value) && value > 0)) {
    return { ok: false, error: "invalid_value" }
  }
  let normalizedNote: string | null = null
  if (Object.prototype.hasOwnProperty.call(rec, "note") && rec.note !== undefined && rec.note !== null) {
    if (typeof rec.note !== "string") {
      return { ok: false, error: "invalid_note" }
    }
    normalizedNote = rec.note.trim()
    if (normalizedNote.length > 255) {
      return { ok: false, error: "invalid_note" }
    }
    if (normalizedNote.length === 0) normalizedNote = null
  }
  const costValue = product.costValue ?? product.cost.value
  const currency = product.cost.currency
  const result = await c.productReserveLedger.manualAdjust({
    productId: product.id,
    currency,
    costValue,
    action,
    value,
    note: normalizedNote,
    actor: "admin",
  })
  return { ok: true, appliedValue: result.appliedValue, rejectedValue: result.rejectedValue }
}

export type PriceAllProductsSummary = {
  readonly products: number
  readonly levels: number
  readonly skipped: number
}

export async function priceAllProducts(c: Container): Promise<PriceAllProductsSummary> {
  const products = await c.products.listAll("mlbb")
  let pricedProducts = 0
  let pricedLevels = 0
  let skipped = 0

  for (let i = 0; i < products.length; i++) {
    const product = products[i]
    const [productLevels, rules] = await Promise.all([
      readVipLevels(c.settings, product.game),
      readPricingRules(c.settings, product.game),
    ])
    if (productLevels.length === 0) {
      skipped += 1
      continue
    }

    const gameRows: Array<{ key: string; coins: number }> = []
    if (!productLevels.some((l) => l.coins === 0)) {
      gameRows.push({ key: "base", coins: 0 })
    }
    for (let j = 0; j < productLevels.length; j++) {
      gameRows.push({ key: productLevels[j].key, coins: productLevels[j].coins })
    }
    if (gameRows.length === 0) {
      skipped += 1
      continue
    }

    const validated = []
    for (let j = 0; j < gameRows.length; j++) {
      const row = gameRows[j]
      const resolved = await resolveMarkup(c.settings, product.game, { clientId: null, coinsConsumed: row.coins })
      const draft = resolveDraftPricing({
        rules,
        costValue: product.cost.value,
        currency: product.cost.currency as CurrencyCode,
        levelKey: row.key,
        levelPercent: resolved.percent,
      })
      validated.push(
        productSellPrice({
          productId: product.id,
          levelKey: row.key,
          reservePercent: draft.reservePercent,
          profitPercent: draft.profitPercent,
          currency: product.cost.currency,
          confirmedAt: new Date().toISOString(),
        }),
      )
    }

    await c.sellPrices.replaceAll(product.id, validated)
    await c.productActivity.append([
      { productId: product.id, kind: "PRICE_PUBLISHED", createdAt: new Date().toISOString() },
    ])
    pricedProducts += 1
    pricedLevels += validated.length
  }

  return { products: pricedProducts, levels: pricedLevels, skipped }
}


function toIso(value: Date | null | undefined): string | null {
  if (value === null || value === undefined) return null
  return value instanceof Date ? value.toISOString() : String(value)
}

function toWorkerSeriesDto(series: { key: string; windowSeconds: number; retentionSeconds: number; enabled: boolean } | null): AdminWorkerSeriesDto | null {
  if (series === null) return null
  return {
    key: series.key,
    windowSeconds: series.windowSeconds,
    retentionSeconds: series.retentionSeconds,
    enabled: series.enabled,
  }
}

function toWorkerDto(worker: { key: string; label: string; intervalSeconds: number; enabled: boolean; lastRunAt: Date | null; lastStatus: string | null; lastDurationMs: number | null; lastError: string | null; nextRunAt: Date | null }, series: AdminWorkerSeriesDto | null): AdminWorkerDto {
  return {
    key: worker.key,
    label: worker.label,
    intervalSeconds: worker.intervalSeconds,
    enabled: worker.enabled,
    lastRunAt: toIso(worker.lastRunAt),
    lastStatus: worker.lastStatus ?? null,
    lastDurationMs: worker.lastDurationMs ?? null,
    lastError: worker.lastError ?? null,
    nextRunAt: toIso(worker.nextRunAt),
    series,
  }
}

async function loadWorkerSeriesMap(c: Container): Promise<Map<string, AdminWorkerSeriesDto>> {
  const rows = await c.tracking.listSeries()
  return new Map(rows.map((row) => [row.key, toWorkerSeriesDto(row)!]))
}

function assertWorkerBounds(input: AdminWorkerSettingsInput): void {
  if (!Number.isSafeInteger(input.intervalSeconds) || input.intervalSeconds < MIN_WORKER_INTERVAL_SECONDS || input.intervalSeconds > MAX_WORKER_INTERVAL_SECONDS) {
    throw new Error("Invalid worker intervalSeconds")
  }
  if (typeof input.enabled !== "boolean") {
    throw new Error("Invalid worker enabled flag")
  }
  const seriesFields: Array<[key: "windowSeconds" | "retentionSeconds", value: number | undefined, min: number, max: number]> = [
    ["windowSeconds", input.windowSeconds, MIN_TRACKING_WINDOW_SECONDS, MAX_TRACKING_WINDOW_SECONDS],
    ["retentionSeconds", input.retentionSeconds, MIN_TRACKING_RETENTION_SECONDS, MAX_TRACKING_RETENTION_SECONDS],
  ]
  for (const [name, value, min, max] of seriesFields) {
    if (value === undefined) continue
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new Error(`Invalid ${name}`)
    }
  }
}

export async function readWorkers(c: Container): Promise<AdminWorkerDto[]> {
  const [workers, seriesMap] = await Promise.all([c.workers.list(), loadWorkerSeriesMap(c)])
  return workers.map((worker) => {
    const seriesKey = WORKER_SERIES_KEYS[worker.key]
    const series = seriesKey ? (seriesMap.get(seriesKey) ?? null) : null
    return toWorkerDto(worker, series)
  })
}

export async function readWorker(c: Container, key: string): Promise<AdminWorkerDetailDto> {
  const worker = await c.workers.get(key)
  if (worker === null) {
    throw new Error("unknown_worker")
  }
  const seriesKey = WORKER_SERIES_KEYS[key]
  const series = seriesKey ? toWorkerSeriesDto(await c.tracking.getSeries(seriesKey)) : null
  const runs = await c.workers.listRuns(key, 50)
  const latestRun = runs[0] ?? null
  const logs = latestRun ? await c.workers.listLogs(latestRun.id, 200) : []
  return {
    worker: toWorkerDto(worker, series),
    runs: runs.map((run) => ({
      id: run.id,
      startedAt: run.startedAt.toISOString(),
      finishedAt: toIso(run.finishedAt),
      status: run.status,
      durationMs: run.durationMs ?? null,
      summary: run.summary ?? null,
      error: run.error ?? null,
    })),
    logs: logs.map((log) => ({
      id: log.id,
      at: log.at.toISOString(),
      level: log.level,
      message: log.message,
      context: log.context ?? null,
    })),
  }
}

export async function saveWorkerSettings(c: Container, key: string, input: AdminWorkerSettingsInput): Promise<AdminWorkerDto> {
  assertWorkerBounds(input)
  const worker = await c.workers.get(key)
  if (worker === null) {
    throw new Error("unknown_worker")
  }
  const seriesKey = WORKER_SERIES_KEYS[key]
  if (seriesKey) {
    const existingSeries = await c.tracking.getSeries(seriesKey)
    const windowSeconds = input.windowSeconds ?? existingSeries?.windowSeconds
    const retentionSeconds = input.retentionSeconds ?? existingSeries?.retentionSeconds
    if (
      windowSeconds !== undefined &&
      retentionSeconds !== undefined &&
      retentionSeconds < windowSeconds
    ) {
      throw new Error("Invalid retentionSeconds")
    }
  }
  await c.workers.saveSettings({
    key,
    worker: { intervalSeconds: input.intervalSeconds, enabled: input.enabled },
    ...(seriesKey
      ? {
          series: {
            key: seriesKey,
            ...(input.windowSeconds !== undefined ? { windowSeconds: input.windowSeconds } : {}),
            ...(input.retentionSeconds !== undefined ? { retentionSeconds: input.retentionSeconds } : {}),
            enabled: input.enabled,
          },
        }
      : {}),
  })
  const updated = await c.workers.get(key)
  if (updated === null) {
    throw new Error("unknown_worker")
  }
  const series = seriesKey ? toWorkerSeriesDto(await c.tracking.getSeries(seriesKey)) : null
  return toWorkerDto(updated, series)
}

