/**
 * Declares the persistence capability for orders: save, load, query, and
 * aggregate reads needed by ordering use cases.
 */
import { Order } from "../domain/order"
import { OrderStatus } from "../domain/order-status"

export class StaleOrder extends Error {
  constructor(message = "stale order") {
    super(message)
    this.name = "StaleOrder"
  }
}

export type ProductOrderSummary = {
  readonly orders: number
  readonly cogsValue: number
  readonly profitValue: number
  readonly cogsEgpValue: number
  readonly profitEgpValue: number
}

export interface OrderRepository {
  save(order: Order): Promise<void>
  findById(id: string): Promise<Order | null>
  findByToken(token: string): Promise<Order | null>
  findByCheckoutId?(checkoutId: string): Promise<Order[]>
  update(order: Order, expectedStatus?: OrderStatus): Promise<void>
  listRecent(limit: number): Promise<Order[]>
  listByClient(clientId: string, limit: number): Promise<Order[]>
  countByClient(clientId: string, since: string | null): Promise<number>
  findByDistributorOrderId(distributorOrderId: string): Promise<Order | null>
  listByStatus(status: OrderStatus, limit: number, skip?: number): Promise<Order[]>
  listRecentByProduct?(productId: string, statuses: readonly OrderStatus[], limit: number): Promise<Order[]>
  listFailedUnrefundedCoinOrders(limit: number): Promise<Order[]>
  search(input: { status: OrderStatus | null; source?: "STOREFRONT" | "MANUAL"; from: string | null; to: string | null; q: string | null; skip: number; take: number }): Promise<{ rows: Order[]; total: number }>
  sumCoinsChargedSince(since: string): Promise<number>
  summarizeByClient(
    clientId: string,
    monthStart: string,
  ): Promise<{ totalOrders: number; totalPaidCoins: number; monthlyPaidCoins: number }>
  summarizeByProduct(
    productId: string,
    monthStart: string,
  ): Promise<{
    readonly lifetime: ProductOrderSummary
    readonly thisMonth: ProductOrderSummary
  }>
}

