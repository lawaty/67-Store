/**
 * Declares cart persistence capabilities for the application layer.
 * Supports loading and saving a cart for a client.
 */
import type { Cart } from "../domain/cart"

export type CartRepository = {
  load(clientId: string): Promise<Cart>
  save(clientId: string, cart: Cart): Promise<void>
}
