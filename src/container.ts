/**
 * Composition root that wires real infrastructure adapters and application
 * services into a container handed to the API layer via dependency injection.
 */
import { PrismaClient } from "@prisma/client"
import { randomUUID } from "node:crypto"
import { Env } from "./env"
import { CostHistoryReader, ProductRepository, type Product } from "@/catalogue"
import { ClientRepository } from "@/accounts"
import { AccountRepository } from "@/accounts"
import { OrderRepository } from "@/ordering"
import { AchievementRepository } from "@/ordering"
import { ActivityRepository } from "@/ordering"
import { LevelAchievementRepository } from "@/ordering"
import { PaymentRepository } from "@/payments"
import { WebhookEventRepository } from "@/payments"
import { SettingsRepository } from "@/shared/settings-repository"
import { createSettingsProductPricingRepository } from "./infrastructure/prisma/product-pricing-repository"
import { ProductPricingRepository } from "@/ordering"
import { AlertRepository } from "@/alerts"

import { GamingProfileRepository } from "@/accounts"
import { WalletRepository } from "@/wallet"
import { DepositRepository } from "@/treasury"
import type { CartRepository } from "@/cart/ports/cart-repository"
import { createMergeGuestCart } from "@/cart/application/merge-guest-cart"
import type { CheckoutRepository } from "@/checkout/ports/checkout-repository"
import { createPrismaProductRepository } from "./infrastructure/prisma/product-repository"
import { createPrismaClientRepository } from "./infrastructure/prisma/client-repository"
import { createPrismaAccountRepository } from "./infrastructure/prisma/account-repository"
import { createPrismaOrderRepository } from "./infrastructure/prisma/order-repository"
import { createPrismaAchievementRepository } from "./infrastructure/prisma/achievement-repository"
import { createPrismaActivityRepository } from "./infrastructure/prisma/activity-repository"
import { createPrismaLevelAchievementRepository } from "./infrastructure/prisma/level-achievement-repository"
import { createPrismaPaymentRepository } from "./infrastructure/prisma/payment-repository"
import { createPrismaWebhookEventRepository } from "./infrastructure/prisma/webhook-event-repository"
import { createPrismaSettingsRepository } from "./infrastructure/prisma/settings-repository"

import { createPrismaGamingProfileRepository } from "./infrastructure/prisma/gaming-profile-repository"
import { createPrismaSocialProfileRepository } from "./infrastructure/prisma/social-profile-repository"
import { createPrismaGraphRepository } from "./infrastructure/prisma/graph-repository"
import { createPrismaNotificationRepository } from "./infrastructure/prisma/notification-repository"
import { createPrismaWalletRepository } from "./infrastructure/prisma/wallet-repository"
import { createPrismaDepositRepository } from "./infrastructure/prisma/deposit-repository"
import { createPrismaCartRepository } from "./infrastructure/prisma/cart-repository"
import { createPrismaCheckoutRepository } from "./infrastructure/prisma/checkout-repository"
import { createPrismaAlertRepository } from "./infrastructure/prisma/alert-repository"
import { createPrismaCoinSupplyRepository } from "./infrastructure/prisma/coin-supply-repository"
import { createPrismaTreasuryRepositories, createPrismaTreasuryUnitOfWork } from "./infrastructure/prisma/treasury-repository"
import { createPrismaTreasuryReportRepository } from "./infrastructure/prisma/treasury-report-repository"
import { createPrismaProductReserveRepository } from "./infrastructure/prisma/product-reserve-repository"
import { createPrismaProductActivityRepository } from "./infrastructure/prisma/product-activity-repository"
import { createPrismaSellPriceRepository } from "./infrastructure/prisma/sell-price-repository"
import { createPrismaContentRepository } from "./infrastructure/prisma/content-repository"
import { createPrismaModerationRepository } from "./infrastructure/prisma/moderation-repository"
import { CoinSupplyRepository } from "@/wallet"
import {
  ConsumptionRepository,
  createQuoteDeposit,
  createRecordDeposit,
  createStartWalletFunding,
  createSettleWalletFunding,
  createTreasuryService,
  FundingRepository,
  headroomUsdtValue,
  readCoinValue,
  TreasuryReportRepository,
  WalletFundingRepository,
} from "@/treasury"
import {
  createProductReserveLedger,
  type ProductReserveLedger,
  type ProductReserveRepository,
} from "@/treasury"
import type { ProductActivityRepository } from "@/catalogue"
import type { SellPriceRepository } from "@/ordering"
import { createPrismaWalletFundingRepository } from "./infrastructure/prisma/wallet-funding-repository"

import { isPriceGuardEnabled, readPriceGuardTolerance } from "@/catalogue"
import { PromoRepository } from "@/promos"
import { createPrismaPromoRepository } from "./infrastructure/prisma/promo-repository"
import { createG2Bulk } from "./integration/g2bulk/client"
import { createG2BulkCatalogue } from "./integration/g2bulk/catalogue-source"
import { createCatalogueSync } from "@/catalogue"
import { CATALOGUE_GAMES, createCatalogueSample } from "@/catalogue"
import { createPrismaTrackingRepository } from "./infrastructure/prisma/tracking-repository"
import { createTrackingService, type TrackingService } from "@/tracking"
import type { ContentRepository } from "@/content"
import type { ModerationRepository } from "@/moderation"
import { createCoinIndexer } from "@/treasury"
import { createPriceCheck } from "@/catalogue"
import type { PriceCheckResult } from "@/catalogue"
import { createPlaceOrder } from "@/ordering"
import { createRequestOrderPayment } from "@/ordering"
import { createStartPayment } from "@/payments"
import { createStartCheckoutPayment } from "@/payments"
import { createConfirmCheckoutPayment } from "@/checkout"
import { createConfirmPayment } from "@/payments"
import { createExpirePayments } from "@/payments"
import { createPayWithCoins } from "@/payments"
import { createPayCheckoutWithCoins } from "@/payments"
import { createFakeProvider } from "@/payments"
import { createFakeDistributor } from "@/fulfilment"
import { CatalogueSource } from "@/catalogue"
import { createFulfilOrder } from "@/fulfilment"
import { createSyncFulfilment } from "@/fulfilment"
import { createRefundOrder } from "@/fulfilment"
import { createRetryFailedRefunds } from "@/fulfilment"
import { PaymentProviderName } from "@/payments"
import { PaymentProvider } from "@/payments"
import { Distributor } from "@/fulfilment"
import { createBinanceP2p } from "./integration/binance-p2p/client"
import { createP2pRateReader } from "@/treasury"
import { readRuntimeFlag } from "./shared/runtime-flag"
import { coinPurchasesEnabled } from "./shared/coin-purchases"
import { readGatewaySettings, type GatewaySettings } from "@/payments"
import { createPollOrders } from "@/jobs"
import { runCatalogueSync } from "@/catalogue"
import { createPrismaWorkerRepository } from "./infrastructure/prisma/worker-repository"
import { createTick, createWorkerRegistry, type TickResult, type WorkerRepository } from "@/workers"
import { publishLiveChange } from "@/shared/live-events"

export type Container = {
  readonly products: ProductRepository
  readonly costHistory: CostHistoryReader
  readonly clients: ClientRepository
  readonly accounts: AccountRepository
  readonly orders: OrderRepository
  readonly achievements: AchievementRepository
  readonly activity: ActivityRepository
  readonly levelAchievements: LevelAchievementRepository
  readonly payments: PaymentRepository
  readonly webhookEvents: WebhookEventRepository
  readonly settings: SettingsRepository
  readonly productPricing: ProductPricingRepository
  readonly sellPrices: SellPriceRepository
  readonly productReserves: ProductReserveRepository
  readonly productActivity: ProductActivityRepository
  readonly gamingProfiles: GamingProfileRepository
  readonly socialProfileRepository: ReturnType<typeof createPrismaSocialProfileRepository>
  readonly graphRepository: ReturnType<typeof createPrismaGraphRepository>
  readonly notificationRepository: ReturnType<typeof createPrismaNotificationRepository>
  readonly contentRepository: ContentRepository
  readonly moderationRepository: ModerationRepository
  readonly carts: CartRepository
  readonly checkouts: CheckoutRepository
  readonly mergeGuestCart: ReturnType<typeof createMergeGuestCart>
  readonly wallets: WalletRepository
  readonly deposits: DepositRepository
  readonly alerts: AlertRepository
  readonly coinSupply: CoinSupplyRepository
  readonly fundings: FundingRepository
  readonly consumptions: ConsumptionRepository
  readonly orderReport: TreasuryReportRepository
  readonly promos: PromoRepository
  readonly treasury: ReturnType<typeof createTreasuryService>
  readonly productReserveLedger: ProductReserveLedger
  readonly syncCatalogue: (game: string) => Promise<{ synced: number; deactivated: number }>
  readonly sampleCatalogue: () => Promise<{ game: string; sampled: number; skipped: boolean }[]>
  readonly tracking: TrackingService
  readonly checkPrice: (product: Product) => Promise<PriceCheckResult>
  readonly placeOrder: ReturnType<typeof createPlaceOrder>
  readonly requestOrderPayment: ReturnType<typeof createRequestOrderPayment>
  readonly startPayment: ReturnType<typeof createStartPayment>
  readonly startCheckoutPayment: ReturnType<typeof createStartCheckoutPayment>
  readonly payCheckoutWithCoins: ReturnType<typeof createPayCheckoutWithCoins>
  readonly confirmCheckoutPayment: ReturnType<typeof createConfirmCheckoutPayment>
  readonly confirmPayment: ReturnType<typeof createConfirmPayment>
  readonly expirePayments: ReturnType<typeof createExpirePayments>
  readonly payWithCoins: ReturnType<typeof createPayWithCoins>
  readonly fulfilOrder: ReturnType<typeof createFulfilOrder>
  readonly syncFulfilment: ReturnType<typeof createSyncFulfilment>
  readonly refundOrder: ReturnType<typeof createRefundOrder>
  readonly retryFailedRefunds: ReturnType<typeof createRetryFailedRefunds>
  readonly distributor: Distributor
  readonly recordDeposit: ReturnType<typeof createRecordDeposit>
  readonly quoteDeposit: ReturnType<typeof createQuoteDeposit>
  readonly walletFundings: WalletFundingRepository
  readonly startWalletFunding: ReturnType<typeof createStartWalletFunding>
  readonly settleWalletFunding: ReturnType<typeof createSettleWalletFunding>
  readonly p2pRate: ReturnType<typeof createP2pRateReader>
  readonly workers: WorkerRepository
  readonly tick: () => Promise<TickResult>
  readonly withCheckoutTransaction: <T>(fn: (tx: {
    orders: OrderRepository
    promos: PromoRepository
    checkouts: CheckoutRepository
    payments: PaymentRepository
    placeOrder: ReturnType<typeof createPlaceOrder>
  }) => Promise<T>) => Promise<T>
  readonly fakePaymentsEnabled: () => Promise<boolean>
  readonly fakeFulfilmentEnabled: () => boolean
  // Fake rails exist for development only; a real provider mode must not expose them.
  readonly fakeRailsEnabled: () => boolean
  // Customer coin purchases; off by default.
  readonly coinPurchasesEnabled: () => boolean
  readonly paymentProviderAvailable: (provider: PaymentProviderName) => Promise<boolean>
  readonly gatewaySettings: () => Promise<GatewaySettings>
  readonly liveReady: boolean
}

export function createContainer(env: Env, db: PrismaClient, clock: () => string = () => randomUUID(), now: () => string = () => new Date().toISOString()): Container {
  const products = createPrismaProductRepository(db)
  const clients = createPrismaClientRepository(db)
  const accounts = createPrismaAccountRepository(db)
  const orders = createPrismaOrderRepository(db)
  const achievements = createPrismaAchievementRepository(db)
  const activity = createPrismaActivityRepository(db)
  const levelAchievements = createPrismaLevelAchievementRepository(db)
  const payments = createPrismaPaymentRepository(db)
  const webhookEvents = createPrismaWebhookEventRepository(db)
  const settings = createPrismaSettingsRepository(db)
  const productPricing = createSettingsProductPricingRepository(settings)
  const sellPrices = createPrismaSellPriceRepository(db)
  const productReserves = createPrismaProductReserveRepository(db)
  const productActivity = createPrismaProductActivityRepository(db)
  const gamingProfiles = createPrismaGamingProfileRepository(db)
  const socialProfileRepository = createPrismaSocialProfileRepository(db)
  const graphRepository = createPrismaGraphRepository(db)
  const notificationRepository = createPrismaNotificationRepository(db)
  const contentRepository = createPrismaContentRepository(db)
  const moderationRepository = createPrismaModerationRepository(db)
  const carts = createPrismaCartRepository(db)
  const checkouts = createPrismaCheckoutRepository(db)
  const mergeGuestCart = createMergeGuestCart({ carts })
  const wallets = createPrismaWalletRepository(db)
  const deposits = createPrismaDepositRepository(db)
  const walletFundings = createPrismaWalletFundingRepository(db)
  const alerts = createPrismaAlertRepository(db)
  const coinSupply = createPrismaCoinSupplyRepository(db)
  const promos = createPrismaPromoRepository(db)
  const treasuryRepos = createPrismaTreasuryRepositories(db)
  const treasuryUnitOfWork = createPrismaTreasuryUnitOfWork(db)
  const treasury = createTreasuryService({ ...treasuryRepos, newId: clock, now, runInTransaction: treasuryUnitOfWork.runInTransaction })
  const coinBackingUsdtValue = async () => (await coinSupply.totalCoins()) * (await readCoinValue(settings))
  const productReserveLedger = createProductReserveLedger({
    reserve: productReserves,
    newId: clock,
    now,
    liquidityHeadroom: async () => {
      const snapshot = await treasury.snapshot()
      const coinBacking = await coinBackingUsdtValue()
      const reserved = await productReserves.totalBalance()
      return headroomUsdtValue(snapshot.usdtValue, coinBacking, reserved)
    },
  })
  const orderReport = createPrismaTreasuryReportRepository(db)
  // Two independent fakes. Everything else (catalogue, balance, player checks,
  // treasury, funding gates) uses the real adapters.
  const fakePayments = (): boolean => readRuntimeFlag("fake-payments", env.allowFakePayments)
  const fakeFulfilment = (): boolean => readRuntimeFlag("fake-fulfilment", env.allowFakeFulfilment)
  const coinPurchases = (): boolean => coinPurchasesEnabled(env.coinPurchasesEnabled)

  const fakePaymentsEnabled = async (): Promise<boolean> => fakePayments()
  // Fake payment routes are exposed only while the fake-payments flag is on.
  const fakeRailsEnabled = (): boolean => fakePayments()

  const liveDistributor = createG2Bulk({ baseUrl: env.g2bulkBaseUrl, apiKey: env.g2bulkApiKey })
  const fakeDistributor = createFakeDistributor()
  const pickFulfilmentDistributor = () => (fakeFulfilment() ? fakeDistributor : liveDistributor)
  const distributor: Distributor = {
    // Player checks and balance always use the live distributor, even when fake fulfilment is enabled.
    checkPlayer: async (input) => liveDistributor.checkPlayer(input),
    // Order placement and lookup use the fake distributor when fake fulfilment is enabled.
    placeOrder: async (input) => pickFulfilmentDistributor().placeOrder(input),
    getOrder: async (input) => pickFulfilmentDistributor().getOrder(input),
    getBalance: async () => liveDistributor.getBalance(),
  }
  const liveCatalogueSource = createG2BulkCatalogue({
    baseUrl: env.g2bulkBaseUrl,
    apiKey: env.g2bulkApiKey,
  })
  const catalogueSource: CatalogueSource = async (game) => liveCatalogueSource(game)

  const tracking = createTrackingService({ repository: createPrismaTrackingRepository(db) })
  const binanceP2p = createBinanceP2p({ now })
  const p2pRate = createP2pRateReader({ provider: binanceP2p, settings, tracking, now })

  const updateCoinIndex = createCoinIndexer({ history: products, settings })
  const syncCatalogue = createCatalogueSync({
    products,
    productActivity,
    fetchCatalogue: catalogueSource,
    afterHistory: async () => {
      await updateCoinIndex()
    },
  })
  const sampleCatalogueForGames = createCatalogueSample({
    fetchCatalogue: catalogueSource,
    tracking,
    now: () => new Date(),
  })
  const sampleCatalogue = () => sampleCatalogueForGames(CATALOGUE_GAMES)
  const placeOrder = createPlaceOrder({ orders, newId: clock, newToken: clock, promos, now, wac: async () => (await treasury.snapshot()).wacEgpValue })
  const requestOrderPayment = createRequestOrderPayment({ orders })
  const fakeProviders: Record<PaymentProviderName, PaymentProvider> = {
    CUSTOM: createFakeProvider("CUSTOM"),
    COINS: createFakeProvider("COINS"),
  }

  const gatewaySettings = (): Promise<GatewaySettings> => readGatewaySettings(settings)

  let liveProvidersCache: Partial<Record<PaymentProviderName, PaymentProvider>> | undefined
  const getLiveProviders = (): Partial<Record<PaymentProviderName, PaymentProvider>> => {
    if (liveProvidersCache) return liveProvidersCache
    if (env.paymentMode === "custom") {
      throw new Error("Payment provider custom is not configured")
    }
    if (env.paymentMode === "fake") {
      throw new Error("Payment provider fake is not configured for live mode")
    }
    throw new Error(`Payment provider ${env.paymentMode} is not configured`)
  }

  const providersForMode = async (): Promise<Partial<Record<PaymentProviderName, PaymentProvider>>> =>
    (await fakePaymentsEnabled()) ? fakeProviders : getLiveProviders()

  const paymentProviderAvailable = async (provider: PaymentProviderName): Promise<boolean> => {
    try {
      if ((await providersForMode())[provider] === undefined) return false
      let g: GatewaySettings
      try {
        g = await gatewaySettings()
      } catch {
        return false
      }
      if (provider === "CUSTOM") return g.card || g.wallet
      if (provider === "COINS") return g.coins
      return false
    } catch {
      return false
    }
  }
  function delegatingProvider(name: PaymentProviderName): PaymentProvider {
    return {
      name,
      charge: async (request) => {
        const provider = (await providersForMode())[name]
        if (provider === undefined) throw new Error(`Payment provider ${name} is not available`)
        return provider.charge(request)
      },
      verify: async (reference) => {
        const provider = (await providersForMode())[name]
        if (provider === undefined) throw new Error(`Payment provider ${name} is not available`)
        return provider.verify(reference)
      },
    }
  }
  const providers: Record<PaymentProviderName, PaymentProvider> = {
    CUSTOM: delegatingProvider("CUSTOM"),
    COINS: delegatingProvider("COINS"),
  }

  const startPayment = createStartPayment({ providers, payments, newId: clock })
  const startCheckoutPayment = createStartCheckoutPayment({ providers, payments, newId: clock })
  // Serializes payment starts for the same order/checkout within this server
  // process, so two concurrent starts cannot both pass the "no pending payment"
  // check and create two provider charges. Multi-instance deployments would
  // still need a database-level lock; this closes the realistic double-submit case.
  const pendingStarts = new Map<string, Promise<unknown>>()
  const queueStart = <T,>(key: string, fn: () => Promise<T>): Promise<T> => {
    const previous = pendingStarts.get(key) ?? Promise.resolve()
    const run = previous.catch(() => undefined).then(fn)
    const settled = run.then(
      () => undefined,
      () => undefined,
    )
    pendingStarts.set(key, settled)
    settled.then(() => {
      if (pendingStarts.get(key) === settled) pendingStarts.delete(key)
    })
    return run
  }
  const startPaymentQueued: ReturnType<typeof createStartPayment> = (input) =>
    queueStart(`order:${input.order.id}`, () => startPayment(input))
  const startCheckoutPaymentQueued: ReturnType<typeof createStartCheckoutPayment> = (input) =>
    queueStart(`checkout:${input.checkout.id}`, () => startCheckoutPayment(input))
  const confirmPayment = createConfirmPayment({ payments, orders })
  const expirePayments = createExpirePayments({ payments, now: () => new Date() })
  const payWithCoins = createPayWithCoins({ orders, wallets, payments, newId: clock })
  const refundOrder = createRefundOrder({ orders, wallets, now })
  const retryFailedRefunds = createRetryFailedRefunds({ orders, refund: refundOrder })
  const fulfilOrderBase = createFulfilOrder({ orders, distributor, treasury, refund: refundOrder, productReserveLedger })
  const fulfilOrder: ReturnType<typeof createFulfilOrder> = async (input) => {
    const g = await gatewaySettings()
    if (!g.fulfilmentEnabled) return input
    return fulfilOrderBase(input)
  }
  const syncFulfilment = createSyncFulfilment({ orders, distributor, treasury, refund: refundOrder, productReserveLedger })

  const recordedUsdt = async (): Promise<number> => (await treasury.snapshot()).usdtValue
  const liveUsdtValue = async (): Promise<number | null> => {
    try {
      return (await liveDistributor.getBalance()).balanceValue
    } catch {
      return null
    }
  }

  const recordDeposit = createRecordDeposit({
    deposits,
    treasury,
    wallets,
    coinSupply,
    recordedUsdt,
    liveUsdtValue,
    settings,
    coinValue: () => readCoinValue(settings),
    newId: clock,
    now,
  })

  const quoteDeposit = createQuoteDeposit({
    treasury,
    coinSupply,
    recordedUsdt,
    liveUsdtValue,
    settings,
    coinValue: () => readCoinValue(settings),
  })

  const startWalletFunding = createStartWalletFunding({
    quote: quoteDeposit,
    fundings: walletFundings,
    newId: clock,
    now,
  })

  const settleWalletFunding = createSettleWalletFunding({
    fundings: walletFundings,
    deposits,
    wallets,
    newId: clock,
    now,
  })

  const checkPrice = async (product: Product): Promise<PriceCheckResult> => {
    return createPriceCheck({
      fetchCatalogue: catalogueSource,
      tolerancePercent: await readPriceGuardTolerance(settings),
      enabled: await isPriceGuardEnabled(settings),
      alerts,
    })(product)
  }

  const withCheckoutTransaction: Container["withCheckoutTransaction"] = async (fn) =>
    db.$transaction(async (tx) => {
      const txOrders = createPrismaOrderRepository(tx)
      const txPromos = createPrismaPromoRepository(tx, { transaction: true })
      const txCheckouts = createPrismaCheckoutRepository(tx, { transaction: true })
      const txPayments = createPrismaPaymentRepository(tx)
      const txPlaceOrder = createPlaceOrder({
        orders: txOrders,
        newId: clock,
        newToken: clock,
        promos: txPromos,
        now,
        wac: async () => (await treasury.snapshot()).wacEgpValue,
      })
      return fn({ orders: txOrders, promos: txPromos, checkouts: txCheckouts, payments: txPayments, placeOrder: txPlaceOrder })
    })

  const confirmCheckoutPayment = createConfirmCheckoutPayment({
    runInTransaction: withCheckoutTransaction,
    now: () => new Date(now()),
  })

  const payCheckoutWithCoins = createPayCheckoutWithCoins({
    runInTransaction: async (fn) =>
      db.$transaction(async (tx) => {
        const txCheckouts = createPrismaCheckoutRepository(tx, { transaction: true })
        const txOrders = createPrismaOrderRepository(tx)
        const txPayments = createPrismaPaymentRepository(tx)
        const txWallets = createPrismaWalletRepository(tx)
        return fn({ checkouts: txCheckouts, orders: txOrders, payments: txPayments, wallets: txWallets })
      }),
    newId: clock,
    now: () => new Date(now()),
  })

  const workers = createPrismaWorkerRepository(db)
  const registry = createWorkerRegistry({
    poll: async () => {
      const poll = createPollOrders({ orders, syncFulfilment })
      const pollResult = await poll()
      const refundRetries = await retryFailedRefunds()
      return { ...pollResult, refundRetries }
    },
    sync: () => runCatalogueSync({ sync: syncCatalogue, history: products, force: false }),
    p2p: async () => {
      const rate = await p2pRate.read()
      return {
        ok: rate !== null,
        fetchedAt: rate?.fetchedAt ?? null,
        source: rate?.source ?? null,
        stale: rate?.stale ?? null,
        egpPerUsdtValue: rate?.egpPerUsdtValue ?? null,
      }
    },
    expirePayments: () => expirePayments(),
    sampleCatalogue: () => sampleCatalogue(),
  })
  const baseTick = createTick({ workers, registry, now: () => new Date() })
  const TRACKING_PRUNE_INTERVAL_MS = 60 * 60 * 1000
  let lastTrackingPruneMs = 0
  const tick = async (): Promise<TickResult> => {
    const result = await baseTick()
    if (result.locked) {
      return result
    }
    const pruneNowMs = Date.now()
    if (pruneNowMs - lastTrackingPruneMs >= TRACKING_PRUNE_INTERVAL_MS) {
      try {
        await tracking.pruneExpired(new Date(pruneNowMs))
        lastTrackingPruneMs = pruneNowMs
      } catch (error) {
        console.error("tracking prune failed", error)
      }
    }
    if (result.ran.length === 0) {
      return result
    }
    publishLiveChange("workers")
    for (const entry of result.ran) {
      if (entry.status !== "ok") continue
      if (entry.key === "p2p") {
        publishLiveChange("p2p")
        publishLiveChange("treasury")
      }
      if (entry.key === "poll") publishLiveChange("orders")
      if (entry.key === "sync") publishLiveChange("products")
      if (entry.key === "expire-payments") publishLiveChange("orders")
      if (entry.key === "catalogue-sample") publishLiveChange("products")
    }
    return result
  }

  // Fake rails and an empty g2bulk key mean live cannot start a payment/fulfilment.
  const liveReady = (env.allowFakePayments || env.paymentMode !== "fake") && env.g2bulkApiKey.trim() !== ""

  return {
    products,
    costHistory: products,
    clients,
    accounts,
    orders,
    achievements,
    activity,
    levelAchievements,
    payments,
    webhookEvents,
    settings,
    productPricing,
    sellPrices,
    productReserves,
    productActivity,
    gamingProfiles,
    socialProfileRepository,
    graphRepository,
    notificationRepository,
    contentRepository,
    moderationRepository,
    carts,
    checkouts,
    mergeGuestCart,
    wallets,
    deposits,
    alerts,
    coinSupply,
    fundings: treasuryRepos.fundings,
    consumptions: treasuryRepos.consumptions,
    orderReport,
    promos,
    treasury,
    productReserveLedger,
    syncCatalogue,
    sampleCatalogue,
    tracking,
    checkPrice,
    placeOrder,
    requestOrderPayment,
    startPayment: startPaymentQueued,
    startCheckoutPayment: startCheckoutPaymentQueued,
    payCheckoutWithCoins,
    confirmCheckoutPayment,
    confirmPayment,
    expirePayments,
    payWithCoins,
    fulfilOrder,
    syncFulfilment,
    refundOrder,
    retryFailedRefunds,
    distributor,
    recordDeposit,
    quoteDeposit,
    walletFundings,
    startWalletFunding,
    settleWalletFunding,
    p2pRate,
    workers,
    tick,
    withCheckoutTransaction,
    fakePaymentsEnabled,
    fakeFulfilmentEnabled: fakeFulfilment,
    fakeRailsEnabled,
    coinPurchasesEnabled: coinPurchases,
    paymentProviderAvailable,
    gatewaySettings,
    liveReady,
  }
}
