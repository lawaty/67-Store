import { describe, expect, it, vi } from "vitest"
import { createSyncFulfilment } from "./sync-fulfilment"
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

function makeFulfillingOrder() {
  const paid = makePaidOrder()
  let o = apply(paid, "FULFILMENT_STARTED")
  o = attachDistributorOrder(o, "D1")
  return o
}

describe("createSyncFulfilment", () => {
  it("a DELIVERED order is returned unchanged and the distributor is not called", async () => {
    const paid = makePaidOrder()
    let o = apply(paid, "FULFILMENT_STARTED")
    o = attachDistributorOrder(o, "D1")
    o = apply(o, "DELIVERY_SUCCEEDED")
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn(), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    const res = await sync(o)
    expect(res).toBe(o)
    expect(distributor.getOrder).not.toHaveBeenCalled()
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("COMPLETED on a FULFILLING order yields DELIVERED and one update", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    const res = await sync(o)
    expect(res.status).toBe("DELIVERED")
    expect(orders.update).toHaveBeenCalledTimes(1)
    expect(treasury.consumeForOrder).toHaveBeenCalledTimes(1)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: o.id, costUsdtValue: o.costValue! })
  })

  it("COMPLETED but consumption fails leaves the order retryable", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockRejectedValue(new RangeError("Insufficient treasury")) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await expect(sync(o)).rejects.toThrow("Insufficient treasury")
    expect(orders.update).not.toHaveBeenCalled()
  })

  it("COMPLETED consumes before persisting DELIVERED", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await sync(o)
    expect(treasury.consumeForOrder.mock.invocationCallOrder[0]).toBeLessThan((orders.update as any).mock.invocationCallOrder[0])
  })

  it("reprices persisted order using exact ledger basis when distributor actual debit differs", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: 72 }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 720, basisEgpValue: 3600, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await sync(o)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: o.id, costUsdtValue: 720 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costValue).toBe(720)
    expect(updated.costUsdtValue).toBe(720)
    expect(updated.cogsEgpValue).toBe(3600)
    expect(updated.tradingMarginValue).toBe(119280)
  })

  it("persists exact ledger basis even when it differs from cogsEgpValue(costUsdtValue, wacEgpValue) (7441 vs 7440)", async () => {
    const base = makeFulfillingOrder()
    const o = { ...base, costValue: 1490 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceUsdtValue: 1488 }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 1488, basisEgpValue: 7441, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await sync(o)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: o.id, costUsdtValue: 1488 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costValue).toBe(1488)
    expect(updated.cogsEgpValue).toBe(7441)
  })

  it("consumes 165 milli (0.165 USD distributor price) not 170 and derives costValue 17 with exact ledger basis", async () => {
    const base = makeFulfillingOrder()
    const o = { ...base, costValue: 170 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceUsdtValue: 165 }), getBalance: vi.fn() }
    const wac = 50
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 165, basisEgpValue: 8, wacEgpValue: wac, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await sync(o)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: o.id, costUsdtValue: 165 })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costValue).toBe(165)
    expect(updated.costUsdtValue).toBe(165)
    expect(updated.cogsEgpValue).toBe(8)
  })

  it("Distributor price within the 10%/5-value band -> consumeForOrder called with the distributor price", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: 75 }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await sync(o)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: o.id, costUsdtValue: 750 })
  })

  it("Distributor price outside the band (e.g. 164 when catalogue cost is 137) -> consumeForOrder called with order.costValue", async () => {
    const base = makeFulfillingOrder()
    const o = { ...base, costValue: 1370 }
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: 164 }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await sync(o)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: o.id, costUsdtValue: 1370 })
  })

  it("priceValue undefined -> consumeForOrder called with order.costValue (unchanged behaviour)", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED", priceValue: undefined }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await sync(o)
    expect(treasury.consumeForOrder).toHaveBeenCalledWith({ orderId: o.id, costUsdtValue: o.costValue! })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.costUsdtValue).toBe(o.costValue!)
    expect(updated.costValue).toBe(o.costValue!)
    expect(updated.cogsEgpValue).toBe(3650)
  })

  it("FAILED yields FAILED", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "FAILED" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    const res = await sync(o)
    expect(res.status).toBe("FAILED")
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("PROCESSING returns the same order and does not update", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "PROCESSING" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    const res = await sync(o)
    expect(res).toBe(o)
    expect(orders.update).not.toHaveBeenCalled()
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("a COMPLETED order with costValue null never consumes", async () => {
    const paid = makePaidOrder()
    const o0 = order({ id: paid.id, token: paid.token, profileId: paid.profileId, client: paid.client, product: paid.product, player: paid.player, price: paid.price, costValue: null, wacEgpValue: paid.wacEgpValue, cogsEgpValue: paid.cogsEgpValue ,
    markupPercent: 0,
  })
    const o1 = apply(o0, "REQUEST_PAYMENT")
    const o2 = apply(o1, "PAYMENT_CONFIRMED")
    let o = apply(o2, "FULFILMENT_STARTED")
    o = attachDistributorOrder(o, "D1")
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    const res = await sync(o)
    expect(res.status).toBe("DELIVERED")
    expect(treasury.consumeForOrder).not.toHaveBeenCalled()
  })

  it("a FULFILLING order without a distributor order id throws FulfilmentError", async () => {
    const paid = makePaidOrder()
    const o = apply(paid, "FULFILMENT_STARTED")
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn(), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    await expect(sync(o)).rejects.toBeInstanceOf(FulfilmentError)
  })

  it("allocates per-product reserve on COMPLETED sync and persists overflow", async () => {
    const base = makeFulfillingOrder()
    const o = { ...base, reserveShareValue: 450, guardSurchargeValue: 300 } as any
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const productReserveLedger = { allocateOrderEarnings: vi.fn().mockResolvedValue({ toReserveValue: 200, overflowValue: 250 }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund, productReserveLedger })
    const res = await sync(o)
    expect(productReserveLedger.allocateOrderEarnings).toHaveBeenCalledTimes(1)
    expect(productReserveLedger.allocateOrderEarnings).toHaveBeenCalledWith({
      orderId: o.id,
      productId: o.product.id,
      currency: o.price.currency,
      costValue: res.costValue,
      reserveShareValue: 450,
    })
    const updated = (orders.update as any).mock.calls[0][0]
    expect(updated.reserveOverflowValue).toBe(250)
    expect(res.reserveOverflowValue).toBe(250)
  })

  it("legacy order (reserveShareValue null) allocates guardSurchargeValue on sync", async () => {
    const base = makeFulfillingOrder()
    const o = { ...base, guardSurchargeValue: 300, reserveShareValue: null } as any
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const productReserveLedger = { allocateOrderEarnings: vi.fn().mockResolvedValue({ toReserveValue: 300, overflowValue: 0 }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund, productReserveLedger })
    await sync(o)
    expect(productReserveLedger.allocateOrderEarnings).toHaveBeenCalledWith(expect.objectContaining({ reserveShareValue: 300 }))
  })

  it("does not allocate when reserve share is 0 or null on sync", async () => {
    for (const [reserveShareValue, guardSurchargeValue] of [[0, 0], [null, null], [null, 0]] as const) {
      const base = makeFulfillingOrder()
      const o = { ...base, reserveShareValue, guardSurchargeValue } as any
      const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
      const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getBalance: vi.fn() }
      const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
      const productReserveLedger = { allocateOrderEarnings: vi.fn().mockResolvedValue({ toReserveValue: 0, overflowValue: 0 }) }
      const refund = vi.fn(async (value: any) => value)
      const sync = createSyncFulfilment({ orders, distributor, treasury, refund, productReserveLedger })
      await sync(o)
      expect(productReserveLedger.allocateOrderEarnings).not.toHaveBeenCalled()
    }
  })

  it("does not allocate when sync does not reach DELIVERED", async () => {
    const base = makeFulfillingOrder()
    const o = { ...base, reserveShareValue: 300 } as any
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "PROCESSING" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const productReserveLedger = { allocateOrderEarnings: vi.fn().mockResolvedValue({ toReserveValue: 300, overflowValue: 0 }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund, productReserveLedger })
    const res = await sync(o)
    expect(res.status).toBe("FULFILLING")
    expect(productReserveLedger.allocateOrderEarnings).not.toHaveBeenCalled()
  })

  it("omitted productReserveLedger preserves existing sync behaviour and does not throw", async () => {
    const o = makeFulfillingOrder()
    const orders: OrderRepository = { save: vi.fn(), findById: vi.fn(), findByToken: vi.fn(), update: vi.fn(), listRecent: vi.fn().mockResolvedValue([]), listByClient: vi.fn().mockResolvedValue([]), countByClient: vi.fn().mockResolvedValue(0), findByDistributorOrderId: vi.fn().mockResolvedValue(null), listByStatus: vi.fn().mockResolvedValue([]), listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]), search: vi.fn().mockResolvedValue({rows:[], total:0}), sumCoinsChargedSince: vi.fn().mockResolvedValue(0), summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), summarizeByProduct: vi.fn().mockResolvedValue({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }), }
    const distributor: Distributor = { checkPlayer: vi.fn(), placeOrder: vi.fn(), getOrder: vi.fn().mockResolvedValue({ distributorOrderId: "D1", status: "COMPLETED" }), getBalance: vi.fn() }
    const treasury = { consumeForOrder: vi.fn().mockResolvedValue({ id: "c1", orderId: "o1", usdtValue: 730, basisEgpValue: 3650, wacEgpValue: 50, createdAt: "2026-11-10T00:00:00.000Z" }) }
    const refund = vi.fn(async (value: any) => value)
    const sync = createSyncFulfilment({ orders, distributor, treasury, refund })
    const res = await sync(o)
    expect(res.status).toBe("DELIVERED")
    expect(treasury.consumeForOrder).toHaveBeenCalledTimes(1)
  })
})
