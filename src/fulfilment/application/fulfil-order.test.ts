import { describe, expect, it, vi } from "vitest"
import { createFulfilOrder } from "./fulfil-order"
import { FulfilmentError } from "../domain/fulfilment-error"
import { order, apply, attachDistributorOrder } from "@/ordering"
import { money } from "../../shared/money"
import { product } from "@/catalogue"
import { player } from "@/ordering"
import { client } from "@/accounts"
import { Distributor } from "../ports/distributor"
import { OrderRepository } from "@/ordering"

function makePaidOrder() {
  const o = order({
    id: "o1",
    token: "t1",
    profileId: "p1",
    client: client("c1"),
    product: product({ id: "mlbb:2793", game: "mlbb", distributorId: "2793", name: "55", cost: money(730, "USD") }),
    player: player("1", "2"),
    price: money(120000, "USD"),
    costValue: 730,
    wacEgpValue: 50,
    cogsEgpValue: 100,
    markupPercent: 2000,
  })
  const o2 = apply(o, "REQUEST_PAYMENT")
  const o3 = apply(o2, "PAYMENT_CONFIRMED")
  return o3
}

describe("createFulfilOrder", () => {
  it("calls the distributor with the order id, game, product and player", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "PENDING" }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(distributor.placeOrder).toHaveBeenCalledWith({ orderId: paid.id, game: paid.product.game, product: paid.product, player: paid.player })
  })

  it("a COMPLETED distributor response yields status DELIVERED and one update call", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    const res = await fulfil(paid)
    expect(res.status).toBe("DELIVERED")
    expect(orders.update).toHaveBeenCalledTimes(1)
    expect(treasury.consumeForOrder).toHaveBeenCalledTimes(1)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: paid.costValue! })
  })

  it("reprices persisted order using exact ledger basis when distributor actual debit differs", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: 72 }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 720, basisEgpValue: 3600, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: 720 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costValue).toBe(720)
    expect(updated.costUsdtValue).toBe(720)
    expect(updated.cogsEgpValue).toBe(3600)
    expect(updated.tradingMarginValue).toBe(119280)
  })

  it("persists exact ledger basis even when it differs from cogsEgpValue(costUsdtValue, wacEgpValue) (7441 vs 7440)", async () => {
    const base = makePaidOrder()
    const paid = { ...base, costValue: 1490 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceUsdtValue: 1488 }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 1488, basisEgpValue: 7441, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: 1488 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costValue).toBe(1488)
    expect(updated.cogsEgpValue).toBe(7441)
  })

  it("consumes 165 milli (0.165 USD) not 170 and derives costValue 17 with exact ledger basis", async () => {
    const base = makePaidOrder()
    const paid = { ...base, costValue: 170 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceUsdtValue: 165 }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const wac = 50
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 165, basisEgpValue: 8, wacEgpValue: wac, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: 165 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costValue).toBe(165)
    expect(updated.costUsdtValue).toBe(165)
    expect(updated.cogsEgpValue).toBe(8)
  })

  it("uses distributor priceUsdtValue 1367 when catalogue costValue is 136 (1360 milli) -> consumes 1367, stores costUsdtValue 1367, costValue 137, COGS uses exact consumption basis", async () => {
    const base = makePaidOrder()
    const paid = { ...base, costValue: 1360 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceUsdtValue: 1367 }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 1367, basisEgpValue: 5000, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: 1367 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costUsdtValue).toBe(1367)
    expect(updated.costValue).toBe(1367)
    expect(updated.cogsEgpValue).toBe(5000)
  })

  it("falls back to usdtMilliFromUsdMinor(priceValue) when priceUsdtValue undefined and stores that value", async () => {
    const base = makePaidOrder()
    const paid = { ...base, costValue: 730 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: 73 }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: 730 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costUsdtValue).toBe(730)
    expect(updated.costValue).toBe(730)
    expect(updated.cogsEgpValue).toBe(3650)
  })

  it("COMPLETED but consumption fails leaves the order retryable", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockRejectedValue(new RangeError("Insufficient treasury")) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await expect(fulfil(paid)).rejects.toThrow("Insufficient treasury")
    expect(orders.update).not.toHaveBeenCalled()
  })

  it("COMPLETED consumes before persisting DELIVERED", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder.mock.invocationCallOrder[0]).toBeLessThan((orders.update as any).mock.invocationCallOrder[0])
  })

  it("Distributor price within the 10%/5-value band -> consumeForOrder called with the distributor price", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: 75 }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: 750 })
  })

  it("Distributor price outside the band (e.g. 164 when catalogue cost is 137) -> consumeForOrder called with order.costValue", async () => {
    const base = makePaidOrder()
    const paid = { ...base, costValue: 1370 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: 164 }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: 1370 })
  })

  it("priceValue undefined -> consumeForOrder called with order.costValue (unchanged behaviour)", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: undefined }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: paid.costValue! })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costUsdtValue).toBe(paid.costValue!)
  })

  it("uses exact distributor priceUsdtValue inside tolerance when catalogue cost differs (1360 -> 1367)", async () => {
    const base = makePaidOrder()
    const paid = { ...base, costValue: 1360 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceUsdtValue: 1367 }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 1367, basisEgpValue: 6835, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await fulfil(paid)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: paid.id, costUsdtValue: 1367 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costValue).toBe(1367)
    expect(updated.costUsdtValue).toBe(1367)
    expect(updated.cogsEgpValue).toBe(6835)
  })

  it("a FAILED response yields status FAILED", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "FAILED" }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    const res = await fulfil(paid)
    expect(res.status).toBe("FAILED")
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("a PENDING response leaves FULFILLING with the distributor order id attached", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "PENDING" }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    const res = await fulfil(paid)
    expect(res.status).toBe("FULFILLING")
    expect(res.distributorOrderId).toBe("D1")
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("throws FulfilmentError when the order is not PAID (use a CREATED order) and never calls the distributor", async () => {
    const o = order({
      id: "o1",
      token: "t1",
      profileId: "p1",
      client: client("c1"),
      product: product({ id: "mlbb:2793", game: "mlbb", distributorId: "2793", name: "55", cost: money(73, "USD") }),
      player: player("1", "2"),
      price: money(12000, "USD"),
      markupPercent: 2000,
    })
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn(),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await expect(fulfil(o)).rejects.toBeInstanceOf(FulfilmentError)
    expect(distributor.placeOrder).not.toHaveBeenCalled()
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("a COMPLETED order with costValue null never consumes", async () => {
    const paid = makePaidOrder()
    const o = apply(apply(order({ id: paid.id, token: paid.token, profileId: paid.profileId, client: paid.client, product: paid.product, player: paid.player, price: paid.price, costValue: null, wacEgpValue: paid.wacEgpValue, cogsEgpValue: paid.cogsEgpValue ,
    markupPercent: 0,
  }), "REQUEST_PAYMENT"), "PAYMENT_CONFIRMED")
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    const res = await fulfil(o)
    expect(res.status).toBe("DELIVERED")
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("a rejecting placeOrder propagates and update is never called", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = {
      checkPlayer: vi.fn(),
      placeOrder: vi.fn().mockRejectedValue(new Error("boom")),
      getOrder: vi.fn(),
      getBalance: vi.fn(),
    }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    await expect(fulfil(paid)).rejects.toThrow("boom")
    expect(orders.update).not.toHaveBeenCalled()
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("allocates per-product reserve on DELIVERED and persists overflow", async () => {
    const base = makePaidOrder()
    const paid = { ...base, reserveShareValue: 450, guardSurchargeValue: 300 } as any
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getOrder: vi.fn(), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const productReserveLedger = { allocateOrderEarnings: vi.fn().mockResolvedValue({ toReserveValue: 200, overflowValue: 250 }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund, productReserveLedger })
    const res = await fulfil(paid)
    expect(productReserveLedger.allocateOrderEarnings).toHaveBeenCalledTimes(1)
    expect(productReserveLedger.allocateOrderEarnings).toHaveBeenCalledWith({
      orderId: paid.id,
      productId: paid.product.id,
      currency: paid.price.currency,
      costValue: res.costValue,
      reserveShareValue: 450,
    })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.reserveOverflowValue).toBe(250)
    expect(res.reserveOverflowValue).toBe(250)
  })

  it("legacy order (reserveShareValue null) allocates guardSurchargeValue", async () => {
    const base = makePaidOrder()
    const paid = { ...base, guardSurchargeValue: 300, reserveShareValue: null } as any
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getOrder: vi.fn(), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const productReserveLedger = { allocateOrderEarnings: vi.fn().mockResolvedValue({ toReserveValue: 300, overflowValue: 0 }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund, productReserveLedger })
    await fulfil(paid)
    expect(productReserveLedger.allocateOrderEarnings).toHaveBeenCalledWith(expect.objectContaining({ reserveShareValue: 300 }))
  })

  it("does not allocate when reserve share is 0 or null", async () => {
    for (const [reserveShareValue, guardSurchargeValue] of [[0, 0], [null, null], [null, 0]] as const) {
      const base = makePaidOrder()
      const paid = { ...base, reserveShareValue, guardSurchargeValue } as any
      const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
      const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getOrder: vi.fn(), getBalance: vi.fn() }
      const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
      const productReserveLedger = { allocateOrderEarnings: vi.fn().mockResolvedValue({ toReserveValue: 0, overflowValue: 0 }) }
      const refund = vi.fn(async (value: any) => value)
      const fulfil = createFulfilOrder({ orders, distributor, treasury, refund, productReserveLedger })
      await fulfil(paid)
      expect(productReserveLedger.allocateOrderEarnings).not.toHaveBeenCalled()
    }
  })

  it("does not allocate when order does not reach DELIVERED", async () => {
    const base = makePaidOrder()
    const paid = { ...base, reserveShareValue: 300 } as any
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "PENDING" }), getOrder: vi.fn(), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const productReserveLedger = { allocateOrderEarnings: vi.fn().mockResolvedValue({ toReserveValue: 300, overflowValue: 0 }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund, productReserveLedger })
    const res = await fulfil(paid)
    expect(res.status).toBe("FULFILLING")
    expect(productReserveLedger.allocateOrderEarnings).not.toHaveBeenCalled()
  })

  it("omitted productReserveLedger preserves existing behaviour and does not throw", async () => {
    const paid = makePaidOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getOrder: vi.fn(), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const fulfil = createFulfilOrder({ orders, distributor, treasury, refund })
    const res = await fulfil(paid)
    expect(res.status).toBe("DELIVERED")
    expect(treasury.consumeForOrder).toHaveBeenCalledTimes(1)
  })
})
