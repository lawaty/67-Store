import { describe, expect, it, vi } from "vitest"
import { createRequestOrderPayment } from "./request-order-payment"
import { order } from "@/ordering"
import { money } from "../../shared/money"
import { product } from "@/catalogue"
import { player } from "@/ordering"
import { client } from "@/accounts"
import { coinsForUsdValue } from "@/treasury"
import { OrderRepository } from "@/ordering"

function makeCreatedOrder(overrides: Partial<Parameters<typeof order>[0]> = {}) {
  return order({
    id: "o1",
    token: "t1",
    profileId: "prof1",
    client: client("c1"),
    product: product({ id: "mlbb:2793", game: "mlbb", distributorId: "2793", name: "55", cost: money(73, "USD") }),
    player: player("1", "2"),
    price: money(12000, "USD"),
    markupPercent: 2000,
    coinValue: 100,
    ...overrides,
  })
}

describe("createRequestOrderPayment", () => {
  it("CREATED order with coinValue set → returns AWAITING_PAYMENT, coinsConsumed equals coinsForLegacyUsd(price.value, coinValue), and the repository was updated", async () => {
    const o = makeCreatedOrder()
    const orders: OrderRepository = {
      save: vi.fn(),
      findById: vi.fn().mockResolvedValue(o),
      findByToken: vi.fn(),
      update: vi.fn(),
      listRecent: vi.fn().mockResolvedValue([]),
      listByClient: vi.fn().mockResolvedValue([]),
      countByClient: vi.fn().mockResolvedValue(0),
      findByDistributorOrderId: vi.fn().mockResolvedValue(null),
      listByStatus: vi.fn().mockResolvedValue([]),
      listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]),
      search: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      sumCoinsChargedSince: vi.fn().mockResolvedValue(0),
      summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
      summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
    }
    const requestOrderPayment = createRequestOrderPayment({ orders })
    const res = await requestOrderPayment({ orderId: "o1" })
    expect(res.status).toBe("AWAITING_PAYMENT")
    expect(res.coinsConsumed).toBe(coinsForUsdValue(o.price.value, o.coinValue as number))
    expect(orders.update).toHaveBeenCalledTimes(1)
  })

  it("non-CREATED order → throws", async () => {
    const o = makeCreatedOrder()
    // Move to AWAITING_PAYMENT state
    const { apply } = await import("@/ordering")
    const awaiting = apply(o, "REQUEST_PAYMENT")
    const orders: OrderRepository = {
      save: vi.fn(),
      findById: vi.fn().mockResolvedValue(awaiting),
      findByToken: vi.fn(),
      update: vi.fn(),
      listRecent: vi.fn().mockResolvedValue([]),
      listByClient: vi.fn().mockResolvedValue([]),
      countByClient: vi.fn().mockResolvedValue(0),
      findByDistributorOrderId: vi.fn().mockResolvedValue(null),
      listByStatus: vi.fn().mockResolvedValue([]),
      listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]),
      search: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      sumCoinsChargedSince: vi.fn().mockResolvedValue(0),
      summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
      summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
    }
    const requestOrderPayment = createRequestOrderPayment({ orders })
    await expect(requestOrderPayment({ orderId: "o1" })).rejects.toThrow()
  })

  it("order with coinValue === null → throws", async () => {
    const o = makeCreatedOrder({ coinValue: null })
    const orders: OrderRepository = {
      save: vi.fn(),
      findById: vi.fn().mockResolvedValue(o),
      findByToken: vi.fn(),
      update: vi.fn(),
      listRecent: vi.fn().mockResolvedValue([]),
      listByClient: vi.fn().mockResolvedValue([]),
      countByClient: vi.fn().mockResolvedValue(0),
      findByDistributorOrderId: vi.fn().mockResolvedValue(null),
      listByStatus: vi.fn().mockResolvedValue([]),
      listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]),
      search: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      sumCoinsChargedSince: vi.fn().mockResolvedValue(0),
      summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
      summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
    }
    const requestOrderPayment = createRequestOrderPayment({ orders })
    await expect(requestOrderPayment({ orderId: "o1" })).rejects.toThrow()
  })

  it("missing order → throws", async () => {
    const orders: OrderRepository = {
      save: vi.fn(),
      findById: vi.fn().mockResolvedValue(null),
      findByToken: vi.fn(),
      update: vi.fn(),
      listRecent: vi.fn().mockResolvedValue([]),
      listByClient: vi.fn().mockResolvedValue([]),
      countByClient: vi.fn().mockResolvedValue(0),
      findByDistributorOrderId: vi.fn().mockResolvedValue(null),
      listByStatus: vi.fn().mockResolvedValue([]),
      listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]),
      search: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      sumCoinsChargedSince: vi.fn().mockResolvedValue(0),
      summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
      summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
    }
    const requestOrderPayment = createRequestOrderPayment({ orders })
    await expect(requestOrderPayment({ orderId: "o1" })).rejects.toThrow()
  })
})
