/**
 * Prisma adapter for `OrderRepository`: persists and queries order aggregates
 * with related client/product data, summing delivered coins since a cutoff.
 */
import type { Prisma, PrismaClient } from "@prisma/client"
import { StaleOrder } from "@/ordering"
import { OrderRepository } from "@/ordering"
import { Order, order } from "@/ordering"
import { OrderStatus, type OrderSource } from "@/ordering"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { player } from "@/ordering"
import { money, CurrencyCode, roundMilliToIsoMinor, milliFromIsoMinor } from "../../shared/money"

function assertNonNegativeSafeInteger(n: number): void {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError()
  }
}

export function createPrismaOrderRepository(db: PrismaClient | Prisma.TransactionClient): OrderRepository {
  const toOrder = (row: any): Order => {
    const clientAccount = row.client?.account
      ? { id: row.client.account.id, username: row.client.account.username, email: row.client.account.email }
      : null
    const productCurrency = row.product.currency as CurrencyCode
    const orderCurrency = row.currency as CurrencyCode
    const created = order({
      id: row.id,
      token: row.token,
      profileId: row.profileId,
      client: client(row.client.id),
      clientAccount,
      product: product({
        id: row.product.id,
        distributorId: row.product.distributorId,
        name: row.product.name,
        cost: money(milliFromIsoMinor(row.product.costValue, productCurrency), productCurrency),
        game: row.product.game,
      }),
      player: player(row.userId, row.serverId),
      price: money(milliFromIsoMinor(row.priceValue, orderCurrency), orderCurrency),
      markupPercent: row.markupPercent ?? null,
      coinValue: row.coinValue == null ? null : milliFromIsoMinor(row.coinValue, orderCurrency),
      termsVersion: row.termsVersion ?? null,
      termsAcceptedAt:
        row.termsAcceptedAt === null || row.termsAcceptedAt === undefined
          ? null
          : new Date(row.termsAcceptedAt).toISOString(),
      source: row.source as OrderSource,
    })
    return Object.freeze({
      id: created.id,
      token: created.token,
      profileId: row.profileId,
      client: created.client,
      clientAccount: created.clientAccount ?? null,
      product: created.product,
      player: created.player,
      price: created.price,
      status: row.status as OrderStatus,
      source: created.source,
      paymentReference: row.paymentReference,
      distributorOrderId: row.distributorOrderId,
      createdAt: row.createdAt,
      discountValue: row.discountValue == null ? row.discountValue : milliFromIsoMinor(row.discountValue, orderCurrency),
      costValue: row.costValue == null ? null : milliFromIsoMinor(row.costValue, orderCurrency),
      costUsdtValue: row.costUsdtValue == null ? null : Number(row.costUsdtValue),
      promoCodeId: row.promoCodeId,
      playerName: row.playerName,
      wacEgpValue: row.wacEgpValue,
      cogsEgpValue: row.cogsEgpValue,
      tradingMarginValue: row.tradingMarginValue == null ? null : milliFromIsoMinor(row.tradingMarginValue, orderCurrency),
      coinsCharged: row.coinsCharged,
      coinValue: row.coinValue == null ? null : milliFromIsoMinor(row.coinValue, orderCurrency),
      coinsConsumed: row.coinsConsumed,
      markupPercent: row.markupPercent ?? null,
      refundedAt:
        row.refundedAt === null || row.refundedAt === undefined
          ? null
          : new Date(row.refundedAt).toISOString(),
      termsVersion: row.termsVersion ?? null,
      termsAcceptedAt:
        row.termsAcceptedAt === null || row.termsAcceptedAt === undefined
          ? null
          : new Date(row.termsAcceptedAt).toISOString(),
      pricingTrace: row.pricingTrace ?? null,
      guardSurchargeValue: row.guardSurchargeValue == null ? null : milliFromIsoMinor(row.guardSurchargeValue, orderCurrency),
      sellPriceLevelKey: row.sellPriceLevelKey ?? null,
      reserveShareValue: row.reserveShareValue == null ? null : milliFromIsoMinor(row.reserveShareValue, orderCurrency),
      profitShareValue: row.profitShareValue == null ? null : milliFromIsoMinor(row.profitShareValue, orderCurrency),
      reserveOverflowValue: row.reserveOverflowValue == null ? null : milliFromIsoMinor(row.reserveOverflowValue, orderCurrency),
      otherValue: row.otherValue == null ? null : milliFromIsoMinor(row.otherValue, orderCurrency),
      checkoutId: row.checkoutId ?? undefined,
    })
  }

  const updateData = (o: Order) => {
    const currency = o.price.currency
    return {
      status: o.status as never,
      paymentReference: o.paymentReference,
      distributorOrderId: o.distributorOrderId,
      priceValue: roundMilliToIsoMinor(o.price.value, currency),
      currency: o.price.currency,
      costValue: o.costValue == null ? null : roundMilliToIsoMinor(o.costValue, currency),
      costUsdtValue: o.costUsdtValue == null ? null : BigInt(o.costUsdtValue),
      discountValue: o.discountValue == null ? 0 : roundMilliToIsoMinor(o.discountValue, currency),
      promoCodeId: o.promoCodeId ?? null,
      playerName: o.playerName ?? null,
      wacEgpValue: o.wacEgpValue ?? null,
      cogsEgpValue: o.cogsEgpValue ?? null,
      tradingMarginValue: o.tradingMarginValue == null ? null : roundMilliToIsoMinor(o.tradingMarginValue, currency),
      coinsCharged: o.coinsCharged ?? null,
      coinValue: o.coinValue == null ? null : roundMilliToIsoMinor(o.coinValue, currency),
      coinsConsumed: o.coinsConsumed ?? null,
      markupPercent: o.markupPercent ?? null,
      refundedAt: o.refundedAt === null ? null : new Date(o.refundedAt),
      termsVersion: o.termsVersion ?? null,
      termsAcceptedAt: o.termsAcceptedAt === null ? null : new Date(o.termsAcceptedAt),
      pricingTrace: (o.pricingTrace ?? null) as any,
      guardSurchargeValue: o.guardSurchargeValue == null ? null : roundMilliToIsoMinor(o.guardSurchargeValue, currency),
      sellPriceLevelKey: o.sellPriceLevelKey ?? null,
      reserveShareValue: o.reserveShareValue == null ? null : roundMilliToIsoMinor(o.reserveShareValue, currency),
      profitShareValue: o.profitShareValue == null ? null : roundMilliToIsoMinor(o.profitShareValue, currency),
      reserveOverflowValue: o.reserveOverflowValue == null ? null : roundMilliToIsoMinor(o.reserveOverflowValue, currency),
      otherValue: o.otherValue == null ? null : roundMilliToIsoMinor(o.otherValue, currency),
    }
  }

  return {
    save: async (input: Order) => {
      await db.order.create({
        data: {
          id: input.id,
          token: input.token,
          profileId: input.profileId,
          clientId: input.client.id,
          productId: input.product.id,
          userId: input.player.userId,
          serverId: input.player.serverId,
          source: input.source,
          checkoutId: input.checkoutId ?? null,
          ...updateData(input),
        },
      })
    },
    update: async (o: Order, expectedStatus?: OrderStatus) => {
      if (expectedStatus === undefined) {
        await db.order.update({
          where: { id: o.id },
          data: updateData(o),
        })
        return
      }
      const result = await db.order.updateMany({
        where: { id: o.id, status: expectedStatus as never },
        data: updateData(o),
      })
      if (result.count === 0) {
        throw new StaleOrder()
      }
    },
    findById: async (id: string) => {
      const row = await db.order.findUnique({
        where: { id },
        include: { client: true, product: true },
      })
      if (row === null) {
        return null
      }
      return toOrder(row)
    },
    findByToken: async (token: string) => {
      const row = await db.order.findUnique({
        where: { token },
        include: { client: true, product: true },
      })
      if (row === null) {
        return null
      }
      return toOrder(row)
    },
    findByCheckoutId: async (checkoutId: string) => {
      const rows = await db.order.findMany({
        where: { checkoutId },
        orderBy: { createdAt: "asc" },
        include: { client: true, product: true },
      })
      return rows.map((row) => toOrder(row))
    },
    listRecent: async (limit: number) => {
      const rows = await db.order.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        include: { client: true, product: true },
      })
      return rows.map((row) => toOrder(row))
    },
    listByClient: async (clientId: string, limit: number) => {
      const rows = await db.order.findMany({
        where: { clientId },
        orderBy: { createdAt: "desc" },
        take: limit,
        include: { client: { include: { account: true } }, product: true },
      })
      return rows.map((row) => toOrder(row))
    },
    countByClient: async (clientId: string, since: string | null) => {
      // Achievement progress must reflect actual purchases, not abandoned or
      // refunded checkouts, so only paid/fulfilling/delivered orders count.
      // Customer-facing/achievement volume is global across treasuries.
      return db.order.count({
        where: {
          clientId,
          status: { in: ["PAID", "FULFILLING", "DELIVERED"] },
          ...(since === null ? {} : { createdAt: { gte: new Date(since) } }),
        },
      })
    },
    findByDistributorOrderId: async (distributorOrderId: string) => {
      const row = await db.order.findFirst({
        where: { distributorOrderId },
        include: { client: true, product: true },
      })
      if (row === null) {
        return null
      }
      return toOrder(row)
    },
    listByStatus: async (status: OrderStatus, limit: number, skip = 0) => {
      const rows = await db.order.findMany({
        where: { status: status as never },
        orderBy: { createdAt: "asc" },
        take: limit,
        skip,
        include: { client: true, product: true },
      })
      return rows.map((row) => toOrder(row))
    },
    listRecentByProduct: async (productId: string, statuses: readonly OrderStatus[], limit: number) => {
      const rows = await db.order.findMany({
        where: { productId, status: { in: statuses as never } },
        orderBy: { createdAt: "desc" },
        take: limit,
        include: { client: true, product: true },
      })
      return rows.map((row) => toOrder(row))
    },
    listFailedUnrefundedCoinOrders: async (limit: number) => {
      const rows = await db.order.findMany({
        where: {
          status: "FAILED" as never,
          refundedAt: null,
          coinsCharged: { not: null, gt: 0 },
        },
        orderBy: { createdAt: "asc" },
        take: limit,
        include: { client: true, product: true },
      })
      return rows.map((row) => toOrder(row))
    },
    search: async (input) => {
      const where: any = {}
      if (input.status !== null) {
        where.status = input.status as never
      }
      if (input.source === "STOREFRONT" || input.source === "MANUAL") {
        where.source = input.source
      }
      if (input.from || input.to) {
        where.createdAt = {}
        if (input.from) {
          where.createdAt.gte = new Date(input.from)
        }
        if (input.to) {
          const to = new Date(input.to)
          to.setHours(23, 59, 59, 999)
          where.createdAt.lte = to
        }
      }
      if (input.q && input.q.trim() !== "") {
        const q = input.q.trim()
        where.OR = [
          { token: { contains: q } },
          { userId: { contains: q } },
          { serverId: { contains: q } },
        ]
      }
      const [rows, total] = await Promise.all([
        db.order.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: input.skip,
          take: input.take,
          include: { client: { include: { account: true } }, product: true },
        }),
        db.order.count({ where }),
      ])
      return { rows: rows.map((row) => toOrder(row)), total }
    },
      sumCoinsChargedSince: async (since: string) => {
        // Customer/VIP/achievement volume is global across treasuries.
        const agg = await db.order.aggregate({
          _sum: { coinsCharged: true },
          where: { status: "DELIVERED", createdAt: { gte: new Date(since) } },
        })
        const sum = agg._sum.coinsCharged
        if (sum === null || sum === undefined) {
          return 0
        }
        assertNonNegativeSafeInteger(sum)
        return sum
      },
      summarizeByClient: async (clientId: string, monthStart: string) => {
        // Customer-facing account summary is global across treasuries.
        const [totalOrders, totalAgg, monthlyAgg] = await Promise.all([
          db.order.count({ where: { clientId } }),
          db.order.aggregate({
            _sum: { coinsCharged: true },
            where: { clientId, status: { in: ["PAID", "FULFILLING", "DELIVERED"] } },
          }),
          db.order.aggregate({
            _sum: { coinsCharged: true },
            where: {
              clientId,
              status: { in: ["PAID", "FULFILLING", "DELIVERED"] },
              createdAt: { gte: new Date(monthStart) },
            },
          }),
        ])
        const totalSum = totalAgg._sum.coinsCharged
        const monthlySum = monthlyAgg._sum.coinsCharged
        const totalPaidCoins = totalSum === null || totalSum === undefined ? 0 : totalSum
        const monthlyPaidCoins = monthlySum === null || monthlySum === undefined ? 0 : monthlySum
        assertNonNegativeSafeInteger(totalPaidCoins)
        assertNonNegativeSafeInteger(monthlyPaidCoins)
        return { totalOrders, totalPaidCoins, monthlyPaidCoins }
      },
      summarizeByProduct: async (productId: string, monthStart: string) => {
        // Stored order money columns are ISO minor for the legacy USD columns
        // (converted to milli below) and already milli for the EGP treasury
        // columns. EGP profit derives from the order's USD profit at its WAC.
        const query = `SELECT
  COUNT(*) AS lifetimeOrders,
  COALESCE(SUM(COALESCE(costValue, 0)), 0) AS lifetimeCogsValue,
  COALESCE(SUM(COALESCE(profitShareValue, tradingMarginValue, 0)), 0) AS lifetimeProfitValue,
  COALESCE(SUM(COALESCE(cogsEgpValue, 0)), 0) AS lifetimeCogsEgpValue,
  COALESCE(SUM(ROUND(COALESCE(profitShareValue, tradingMarginValue, 0) * COALESCE(wacEgpValue, 0) / 100)), 0) AS lifetimeProfitEgpValue,
  COALESCE(SUM(CASE WHEN createdAt >= ? THEN 1 ELSE 0 END), 0) AS monthOrders,
  COALESCE(SUM(CASE WHEN createdAt >= ? THEN COALESCE(costValue, 0) ELSE 0 END), 0) AS monthCogsValue,
  COALESCE(SUM(CASE WHEN createdAt >= ? THEN COALESCE(profitShareValue, tradingMarginValue, 0) ELSE 0 END), 0) AS monthProfitValue,
  COALESCE(SUM(CASE WHEN createdAt >= ? THEN COALESCE(cogsEgpValue, 0) ELSE 0 END), 0) AS monthCogsEgpValue,
  COALESCE(SUM(CASE WHEN createdAt >= ? THEN ROUND(COALESCE(profitShareValue, tradingMarginValue, 0) * COALESCE(wacEgpValue, 0) / 100) ELSE 0 END), 0) AS monthProfitEgpValue
FROM \`Order\`
WHERE productId = ? AND status = 'DELIVERED'`
        const rows = await db.$queryRawUnsafe(query, new Date(monthStart), new Date(monthStart), new Date(monthStart), new Date(monthStart), new Date(monthStart), productId) as Array<any>
        const r = rows[0] ?? {}
        const toMilli = (value: unknown): number => {
          const n = Number(value ?? 0)
          assertNonNegativeSafeInteger(n)
          return milliFromIsoMinor(n, "USD")
        }
        const toMilliAlready = (value: unknown): number => {
          const n = Number(value ?? 0)
          assertNonNegativeSafeInteger(n)
          return n
        }
        return {
          lifetime: {
            orders: toMilliAlready(r.lifetimeOrders),
            cogsValue: toMilli(r.lifetimeCogsValue),
            profitValue: toMilli(r.lifetimeProfitValue),
            cogsEgpValue: toMilliAlready(r.lifetimeCogsEgpValue),
            profitEgpValue: toMilliAlready(r.lifetimeProfitEgpValue),
          },
          thisMonth: {
            orders: toMilliAlready(r.monthOrders),
            cogsValue: toMilli(r.monthCogsValue),
            profitValue: toMilli(r.monthProfitValue),
            cogsEgpValue: toMilliAlready(r.monthCogsEgpValue),
            profitEgpValue: toMilliAlready(r.monthProfitEgpValue),
          },
        }
      },

   }
}

