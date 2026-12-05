import type { Checkout } from "../domain/checkout"

export interface CheckoutRepository {
  findById(id: string): Promise<Checkout | null>
  findByToken(token: string): Promise<Checkout | null>
  // Upserts the checkout row and links orderIds to it in one transaction.
  save(checkout: Checkout): Promise<void>
}
