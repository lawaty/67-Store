/**
 * Defines the API boundary DTOs for admin dashboards, reports, settings,
 * users, and promos; money values are integer value units, except treasury USDT
 * quantities which are milli-USDT (1 USDT = 1000).
 */

import type { MoneyDto } from "./money"
import type { OrderStatusDto } from "./order"
import type { StorefrontMethodDto } from "./storefront"
import type { WalletEntryDto } from "./account"

export type P2pRateSourceDto = "binance-p2p" | "settings:manual" | "settings:last-known"

export type AdminUserOrderDto = {
  readonly token: string
  readonly status: OrderStatusDto
  readonly productName: string
  readonly game: string
  readonly userId: string
  readonly serverId: string
  readonly price: MoneyDto
  readonly createdAt: string | null
}

export type P2pPriceRangeDto = {
  readonly minEgpPerUsdtValue: number
  readonly avgEgpPerUsdtValue: number
  readonly maxEgpPerUsdtValue: number
  readonly adCount: number
  readonly stdDevEgpPerUsdtValue: number | null
  readonly outlierCount: number
}

export type AdminStatsDto = {
  readonly balanceUsdtValue: number | null
  readonly p2pEgpPerUsdtValue: number | null
  readonly wacEgpValue: number | null
  readonly availableUsdtValue: number | null
  readonly recordedUsdtValue: number | null
  readonly reservedUsdtValue: number | null
  readonly balanceError: boolean
  readonly updatedAt: string
}

export type AdminOrderSourceDto = "STOREFRONT" | "MANUAL"

export type AdminOrderRowDto = {
  readonly id: string
  readonly token: string
  readonly user: { readonly id: string | null; readonly username: string | null; readonly email: string | null }
  readonly profile: { readonly game: string; readonly userId: string; readonly serverId: string }
  readonly productName: string
  readonly player: { readonly userId: string; readonly serverId: string }
  readonly price: MoneyDto
  readonly discountValue: number | null
  readonly costValue: number | null
  readonly costUsdtValue: number | null
  readonly coinsCharged: number | null
  readonly status: OrderStatusDto
  readonly source: AdminOrderSourceDto
  readonly checkoutId?: string | null
  readonly checkout?: {
    readonly id: string
    readonly token: string
    readonly totalValue: number
    readonly currency: string
    readonly status: "AWAITING_PAYMENT" | "PAID"
  } | null
  readonly createdAt: string | null
}

export type AdminOrderPageDto = {
  readonly rows: readonly AdminOrderRowDto[]
  readonly total: number
  readonly skip: number
}

export type AdminProductOptionDto = {
  readonly id: string
  readonly name: string
}

export type CostChangeDto = {
  readonly basis: "raw" | "rounded"
  readonly percent: number
  readonly deltaValue: number | null
}

export type AdminCostWindowDto = {
  readonly windowStart: string
  readonly windowSeconds: number
  readonly minValue: number
  readonly maxValue: number
  readonly avgValue: number
  readonly currentValue: number
  readonly sampleCount: number
  readonly updatedAt: string
}

export type AdminProductHistoryDto = {
  readonly productId: string
  readonly windows: readonly AdminCostWindowDto[]
}

export type AdminProductDto = {
  readonly id: string
  readonly name: string
  readonly cost: MoneyDto
  readonly active: boolean
  readonly syncedAt: string | null
  readonly buyable: boolean
  readonly fundingGapValue: number
  readonly unavailableReason: "inactive" | "insufficient_funds" | "unknown_balance" | null
  readonly costValue: number | null
  readonly change: CostChangeDto | null
  readonly changeYesterday: CostChangeDto | null
  readonly sampledAt: string | null
}

export type AdminPromoDto = {
  readonly id: string
  readonly code: string
  readonly kind: "PERCENT" | "FIXED"
  readonly percent: number | null
  readonly amountValue: number | null
  readonly amountEgpValue: number | null
  readonly uses: number
  readonly maxUses: number | null
  readonly expiresAt: string | null
  readonly active: boolean
}

export type AdminLevelDto = {
  readonly key: string
  readonly coins: number
  readonly percent: number
  readonly title: string
  readonly icon: string
  readonly color: string
}

export type AdminSettingsDto = {
  readonly vipCurve: readonly { coins: number; percent: number }[]
  readonly vipLevels: readonly AdminLevelDto[]
  readonly egpRate: string
  readonly coinIndex: number
  readonly coinValueUsd: number
  readonly coinIndexCapPercent: number
  readonly coinIndexUpdatedAt: string | null
  readonly coinIndexLastMovePercent: number | null
  readonly coinIndexCapped: boolean
  readonly p2pRateEgp: number | null
  readonly defaultMethod: StorefrontMethodDto
}

export type AdminUserRowDto = {
  readonly id: string
  readonly clientId: string
  readonly username: string
  readonly email: string
  readonly coinBalance: number
  readonly createdAt: string
}

export type AdminUserPageDto = {
  readonly rows: readonly AdminUserRowDto[]
  readonly total: number
  readonly skip: number
}

export type AdminUserProfileDto = {
  readonly id: string
  readonly game: string
  readonly userId: string
  readonly serverId: string
  readonly playerName: string | null
  readonly createdAt: string | null
}

export type AdminUserDetailDto = {
  readonly account: { readonly id: string; readonly email: string; readonly username: string; readonly clientId: string }
  readonly wallet: { readonly coinBalance: number }
  readonly entries: readonly WalletEntryDto[]
  readonly coinsConsumed30d: number
  readonly markupPercent: number
  readonly nextBreakpoint: { readonly coins: number; readonly percent: number } | null
  readonly override: { readonly percent: number; readonly note?: string; readonly updatedAt: string } | null
  readonly level: {
    readonly key: string
    readonly title: string
    readonly icon: string
    readonly color: string
    readonly coins: number
    readonly percent: number
  }
  readonly stats: {
    readonly totalOrders: number
    readonly totalPaidCoins: number
    readonly monthlyPaidCoins: number
  }
  readonly orders: readonly AdminUserOrderDto[]
  readonly profiles: readonly AdminUserProfileDto[]
}

export type AdminClientProjectionDto = {
  readonly clientId: string
  readonly email: string | null
  readonly coinsConsumed30d: number
  readonly markupPercent: number
  readonly expectedMarkupPercent7d: number
  readonly expectedMarkupPercent30d: number
  readonly expectedProfit7Value: number
  readonly expectedProfit30Value: number
}

export type ProductReserveMovementKindDto = "RESERVE_IN" | "RESERVE_RELEASE" | "PROFIT_OVERFLOW"
export type ProductReserveMovementDto = {
  readonly id: string
  readonly kind: ProductReserveMovementKindDto
  readonly value: number
  readonly currency: string
  readonly orderId: string | null
  readonly note: string | null
  readonly actor: string | null
  readonly createdAt: string
}
export type ProductReserveViewDto = {
  readonly productId: string
  readonly currency: string
  readonly ceilingValue: number
  readonly defaultCeilingValue: number
  readonly isCustomCeiling: boolean
  readonly balanceValue: number
  readonly headroomValue: number
  readonly overflowTotalValue: number
  readonly movements: readonly ProductReserveMovementDto[]
}

export type ProductActivityKindDto =
  | "AVAILABLE" | "UNAVAILABLE" | "ORDER_PAID" | "ORDER_DELIVERED"
  | "RESERVE_IN" | "RESERVE_RELEASE" | "PROFIT_OVERFLOW"
  | "CEILING_SET" | "CEILING_RESET" | "PRICE_PUBLISHED" | "COST_CHANGED"
export type ProductActivityItemDto = {
  readonly id: string
  readonly kind: ProductActivityKindDto
  readonly at: string
  readonly orderId: string | null
  readonly value: number | null
  readonly currency: string | null
  readonly note: string | null
  readonly actor: string | null
}
export type ProductActivityListDto = { productId: string; items: readonly ProductActivityItemDto[] }

export type ProductPricingDto = {
  readonly markupMultiplierPercent: number
  readonly markupAdjustmentPercent: number
  readonly guardExempt: boolean
}

export type PricingFactorDto = {
  readonly factor: string
  readonly source: string
  readonly value: number | null
  readonly unit: "percent" | "value" | "usd_milli"
  readonly result: number
}

export type PricingTraceDto = {
  readonly v: 1
  readonly inputs: {
    readonly costValue: number
    readonly resolvedPercent: number
    readonly markupLayer: "override" | "vip" | "base"
    readonly markupMultiplierPercent: number
    readonly markupAdjustmentPercent: number
    readonly guardPercent: number
    readonly maxEffectivePercent: number
  }
  readonly steps: readonly PricingFactorDto[]
  readonly effectivePercent: number
  readonly finalPriceValue: number
  readonly guardSurchargeValue: number
}

export type RecommendedSplitDto = {
  readonly costValue: number
  readonly reserveValue: number
  readonly markupValue: number
  readonly priceValue: number
  readonly reservePercent: number
  readonly profitPercent: number
}

export type ProductPricingTierDto = {
  readonly key: string
  readonly title: string
  readonly coins: number
  readonly layer: "override" | "vip" | "base"
  readonly resolvedPercent: number
  readonly effectivePercent: number
  readonly price: MoneyDto
  readonly egp: MoneyDto
  readonly coinsOut: number
  readonly trace: PricingTraceDto
  readonly recommended: RecommendedSplitDto
}

export type ProductPricingViewDto = {
  readonly productId: string
  readonly bandId: string | null
  readonly pricing: ProductPricingDto
  readonly maxEffectivePercent: number
  readonly costEgp: MoneyDto
  readonly guard: {
    readonly passThroughPercent: number
    readonly capPercent: number
    readonly floorPercent: number
    readonly baseReservePercent: number
    readonly marketEgpPerUsdtValue: number | null
    readonly wacEgpPerUsdtValue: number
    readonly guardPercent: number
  }
  readonly tiers: readonly ProductPricingTierDto[]
}

export type PricingRuleFormulaDto = { readonly basePercent: number; readonly slopePerUnit: number }
export type PricingRuleBandDto = {
  readonly id: string
  readonly name: string
  readonly minCostValue: number
  readonly maxCostValue: number | null
  readonly reserve: PricingRuleFormulaDto
  readonly levelMargins: Readonly<Record<string, PricingRuleFormulaDto>>
}
export type PricingRulesDto = {
  readonly version: 1
  readonly default: {
    readonly reserve: PricingRuleFormulaDto
    readonly levelMargins: Readonly<Record<string, PricingRuleFormulaDto>>
  }
  readonly bands: readonly PricingRuleBandDto[]
}

export type ProductSellPriceDto = {
  readonly levelKey: string
  readonly costValue: number
  readonly reservePercent: number
  readonly profitPercent: number
  readonly reserveValue: number
  readonly profitValue: number
  readonly priceValue: number
  readonly currency: string
  readonly confirmedAt: string
}

export type ProductSellPricesDto = {
  readonly costValue: number | null
  readonly currency: string
  readonly prices: readonly ProductSellPriceDto[]
}

export type ProductSellPriceInputDto = {
  readonly levelKey: string
  readonly reservePercent: number
  readonly profitPercent: number
  readonly currency: string
}

export type ProductOrderStatsDto = {
  readonly orders: number
  readonly cogsValue: number
  readonly profitValue: number
  readonly cogsEgpValue: number
  readonly profitEgpValue: number
}

export type AdminProductStatsDto = {
  readonly productId: string
  readonly currency: string
  readonly monthStart: string
  readonly lifetime: ProductOrderStatsDto
  readonly thisMonth: ProductOrderStatsDto
}

export type SaveProductSellPricesInput = {
  readonly prices: readonly ProductSellPriceInputDto[]
}

export type AdminDashboardDto = {
  readonly balance: { readonly usdValue: number; readonly egpValue: number } | null
  readonly balanceAt: string | null
  readonly balanceError: boolean
  readonly unfulfillableCount: number
  readonly showWarning: boolean
  readonly treasury: {
    readonly expectedUsdtValue: number
    readonly recordedUsdtValue: number
    readonly freeUsdtValue: number
    readonly wacEgpValue: number
    readonly basisEgpValue: number
    readonly breakEvenEgpValue: number
    readonly coinsOutstanding: number
    readonly reservedUsdtValue: number
    readonly availableUsdtValue: number
    readonly availableOverTotalUsdtValue: number
    readonly coveragePercent: number
    readonly availableCoins: number
    readonly averageCoinFundingCostEgpValue: number
    readonly coinIndex: number
    readonly coinValueUsdValue: number
    readonly coinIndexUpdatedAt: string | null
    readonly coinIndexCapPercent: number
    readonly coinIndexLastMovePercent: number | null
    readonly coinIndexCapped: boolean
  }
  readonly history: {
    /** P2P rate values are milli-EGP per 1 USDT. */
    readonly p2p: readonly {
      readonly day: string
      readonly hour: string | null
      readonly egpPerUsdtValue: number
      readonly minEgpPerUsdtValue?: number
      readonly avgEgpPerUsdtValue?: number
      readonly maxEgpPerUsdtValue?: number
    }[]
    readonly wac: readonly { readonly day: string; readonly wacEgpValue: number }[]
  }
  readonly projections: {
    readonly treasuryRunwayDays: number | null
    readonly coinRunwayDays: number | null
    /** Value-EGP. */
    readonly availableUsdtEgpValue: number | null
  }
  readonly clientProjections: readonly AdminClientProjectionDto[]
  readonly pricing: { readonly baseMarkupPercent: number; readonly vipCurve: readonly { readonly coins: number; readonly percent: number }[] }
  /** P2P rate values are milli-EGP per 1 USDT. */
  readonly p2p: {
    readonly egpPerUsdtValue: number
    readonly source: P2pRateSourceDto
    readonly fetchedAt: string | null
    readonly stale: boolean
    readonly bankTransferEgpPerUsdtValue: number | null
    readonly vodafoneEgpPerUsdtValue: number | null
    readonly range: P2pPriceRangeDto | null
  } | null
  readonly p2pSettings: {
    readonly windowHours: number
    readonly minWindowHours: number
    readonly maxWindowHours: number
    readonly syncIntervalSeconds: number
    readonly minSyncIntervalSeconds: number
    readonly maxSyncIntervalSeconds: number
    readonly recommendedSyncIntervalSeconds: number
    readonly outlierSigma: number
    readonly minOutlierSigma: number
    readonly maxOutlierSigma: number
  }
  readonly summary: {
    readonly tradingMargin: { readonly sevenDaysValue: number; readonly thirtyDaysValue: number }
    readonly fxResult: { readonly sevenDaysEgpValue: number; readonly thirtyDaysEgpValue: number }
    readonly delivered: { readonly sevenDays: number; readonly thirtyDays: number }
    readonly revenue: { readonly sevenDaysValue: number; readonly thirtyDaysValue: number }
    readonly series: readonly { readonly day: string; readonly ordersCount: number; readonly revenueUsdValue: number; readonly marginUsdValue: number; readonly coinsSold: number }[]
  }
  readonly productWeeklyMargins: readonly { readonly productId: string; readonly productName: string; readonly weekStart: string; readonly marginUsdValue: number }[]
}

export type AdminAchievementType = "TOTAL_ORDERS" | "ORDERS_PER_MONTH" | "ORDERS_PER_WEEK"

export type AdminAchievementDto = {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly icon: string
  readonly color: string
  readonly type: AdminAchievementType
  readonly target: number
  readonly active: boolean
  readonly sortOrder: number
}

export type AdminAchievementInput = Omit<AdminAchievementDto, "id">



export type AdminWorkerSeriesDto = { key: string; windowSeconds: number; retentionSeconds: number; enabled: boolean }
export type AdminWorkerDto = { key: string; label: string; intervalSeconds: number; enabled: boolean; lastRunAt: string | null; lastStatus: string | null; lastDurationMs: number | null; lastError: string | null; nextRunAt: string | null; series: AdminWorkerSeriesDto | null }
export type AdminWorkerRunDto = { id: string; startedAt: string; finishedAt: string | null; status: string; durationMs: number | null; summary: unknown; error: string | null }
export type AdminWorkerLogDto = { id: string; at: string; level: string; message: string; context: unknown }
export type AdminWorkerDetailDto = { worker: AdminWorkerDto; runs: readonly AdminWorkerRunDto[]; logs: readonly AdminWorkerLogDto[] }
export type AdminWorkerSettingsInput = { intervalSeconds: number; enabled: boolean; windowSeconds?: number; retentionSeconds?: number }
