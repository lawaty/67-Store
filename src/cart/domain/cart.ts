/**
 * Cart aggregate: a pure, immutable cart for one game. It holds product ids
 * and quantities only; pricing, persistence, and checkout live elsewhere.
 */
export const MAX_QUANTITY = 20

export type CartItem = { readonly productId: string; readonly quantity: number }

export type Cart = { readonly game: string | null; readonly items: readonly CartItem[] }

export class CartError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CartError"
  }
}

export function emptyCart(): Cart {
  return Object.freeze({ game: null, items: Object.freeze([]) })
}

function assertProductId(productId: string): string {
  const trimmed = productId.trim()
  if (trimmed.length === 0) {
    throw new RangeError("productId must be non-empty")
  }
  return trimmed
}

function assertGame(game: string): string {
  const trimmed = game.trim()
  if (trimmed.length === 0) {
    throw new RangeError("game must be non-empty")
  }
  return trimmed
}

function assertQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    throw new RangeError(`quantity must be an integer in 1..${MAX_QUANTITY}`)
  }
}

function freezeCart(game: string | null, items: readonly CartItem[]): Cart {
  return Object.freeze({
    game,
    items: Object.freeze(items.map((item) => Object.freeze({ productId: item.productId, quantity: item.quantity }))),
  })
}

export function addItem(cart: Cart, productId: string, game: string, quantity: number): Cart {
  const pid = assertProductId(productId)
  const g = assertGame(game)
  assertQuantity(quantity)
  if (cart.game !== null && cart.game !== g) {
    throw new CartError("A cart can contain products from only one game")
  }

  const existing = cart.items.find((item) => item.productId === pid)
  if (existing) {
    const nextQuantity = Math.min(MAX_QUANTITY, existing.quantity + quantity)
    return freezeCart(g, cart.items.map((item) => (item.productId === pid ? { ...item, quantity: nextQuantity } : item)))
  }

  return freezeCart(g, [...cart.items, { productId: pid, quantity }])
}

export function setQuantity(cart: Cart, productId: string, quantity: number): Cart {
  const pid = assertProductId(productId)
  if (quantity === 0) {
    if (!cart.items.some((item) => item.productId === pid)) {
      return cart
    }
    const items = cart.items.filter((item) => item.productId !== pid)
    return freezeCart(items.length === 0 ? null : cart.game, items)
  }

  assertQuantity(quantity)
  if (!cart.items.some((item) => item.productId === pid)) {
    throw new CartError("Cannot set quantity for a product that is not in the cart")
  }

  return freezeCart(cart.game, cart.items.map((item) => (item.productId === pid ? { ...item, quantity } : item)))
}

export function removeItem(cart: Cart, productId: string): Cart {
  const pid = assertProductId(productId)
  if (!cart.items.some((item) => item.productId === pid)) {
    return cart
  }
  const items = cart.items.filter((item) => item.productId !== pid)
  return freezeCart(items.length === 0 ? null : cart.game, items)
}

export function mergeCarts(guest: Cart, account: Cart): Cart {
  if (guest.items.length === 0) {
    return account
  }
  if (account.items.length === 0) {
    return guest
  }
  if (guest.game !== null && account.game !== null && guest.game !== account.game) {
    return account
  }

  const merged = account.items.map((item) => ({ ...item }))
  for (const guestItem of guest.items) {
    const existing = merged.find((item) => item.productId === guestItem.productId)
    if (existing) {
      existing.quantity = Math.min(MAX_QUANTITY, existing.quantity + guestItem.quantity)
    } else {
      merged.push({ ...guestItem })
    }
  }

  return freezeCart(account.game ?? guest.game, merged)
}

export function quantityOf(cart: Cart, productId: string): number {
  const pid = productId.trim()
  const item = cart.items.find((entry) => entry.productId === pid)
  return item ? item.quantity : 0
}

export function totalQuantity(cart: Cart): number {
  return cart.items.reduce((sum, item) => sum + item.quantity, 0)
}

export function hasProduct(cart: Cart, productId: string): boolean {
  const pid = productId.trim()
  return cart.items.some((item) => item.productId === pid)
}
