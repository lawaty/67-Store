import { addItem, emptyCart, removeItem, setQuantity, totalQuantity, type Cart } from "@/cart/domain/cart"
import { createMergeGuestCart } from "@/cart/application/merge-guest-cart"
import type { Container } from "@/container"
import type { RequestSession } from "./auth"
import type { CartDto, CartLineDto } from "./contracts"

export type CartDeps = Pick<Container, "carts" | "products" | "mergeGuestCart">

export type CartReadResult = { readonly ok: true; readonly cart: Cart; readonly mergedGuest: boolean }
export type CartMutationResult =
  | { readonly ok: true; readonly cart: Cart; readonly mergedGuest: boolean }
  | { readonly ok: false; readonly error: "invalid" | "not_found" | "unavailable" | "conflict" }

function isCartError(error: unknown): error is Error {
  return error instanceof Error
}

function presentLines(cart: Cart): readonly CartLineDto[] {
  return cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity }))
}

export function presentCart(cart: Cart): CartDto {
  return {
    game: cart.game,
    items: presentLines(cart),
    totalQuantity: totalQuantity(cart),
  }
}

function isSession(v: RequestSession | null): v is RequestSession {
  return v !== null
}

async function loadMergedCart(c: CartDeps, session: RequestSession | null, guest: Cart): Promise<{ cart: Cart; mergedGuest: boolean }> {
  if (!isSession(session)) {
    return { cart: guest, mergedGuest: false }
  }
  if (guest.items.length > 0) {
    const cart = await c.mergeGuestCart(session.clientId, guest)
    return { cart, mergedGuest: true }
  }
  const cart = await c.carts.load(session.clientId)
  return { cart, mergedGuest: false }
}

export async function readCart(c: CartDeps, session: RequestSession | null, guest: Cart): Promise<CartReadResult> {
  const { cart, mergedGuest } = await loadMergedCart(c, session, guest)
  return { ok: true, cart, mergedGuest }
}

function normalizeProductId(productId: string): string | null {
  const trimmed = productId.trim()
  if (trimmed.length === 0) return null
  return trimmed
}

export async function addCartItem(
  c: CartDeps,
  session: RequestSession | null,
  guest: Cart,
  input: { productId: string; quantity?: number },
): Promise<CartMutationResult> {
  const productId = normalizeProductId(input.productId)
  if (productId === null) return { ok: false, error: "invalid" }

  const quantity = input.quantity ?? 1
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return { ok: false, error: "invalid" }

  const { cart: base, mergedGuest } = await loadMergedCart(c, session, guest)

  const found = await c.products.findByIds([productId])
  const product = found[0]
  if (product === undefined) return { ok: false, error: "not_found" }
  if (product.active !== true) return { ok: false, error: "unavailable" }

  let next: Cart
  try {
    next = addItem(base, productId, product.game, quantity)
  } catch (error) {
    if (error instanceof RangeError) return { ok: false, error: "invalid" }
    if (isCartError(error) && error.name === "CartError") return { ok: false, error: "conflict" }
    throw error
  }

  if (isSession(session)) {
    await c.carts.save(session.clientId, next)
  }

  return { ok: true, cart: next, mergedGuest }
}

export async function setCartItemQuantity(
  c: CartDeps,
  session: RequestSession | null,
  guest: Cart,
  productId: string,
  quantity: number,
): Promise<CartMutationResult> {
  const pid = normalizeProductId(productId)
  if (pid === null) return { ok: false, error: "invalid" }

  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) return { ok: false, error: "invalid" }

  const { cart: base, mergedGuest } = await loadMergedCart(c, session, guest)

  if (quantity === 0) {
    if (!base.items.some((item) => item.productId === pid)) {
      return { ok: true, cart: base, mergedGuest }
    }
    const next = removeItem(base, pid)
    if (isSession(session)) {
      await c.carts.save(session.clientId, next)
    }
    return { ok: true, cart: next, mergedGuest }
  }

  let next: Cart
  try {
    next = setQuantity(base, pid, quantity)
  } catch (error) {
    if (error instanceof RangeError) return { ok: false, error: "invalid" }
    if (isCartError(error) && error.name === "CartError") return { ok: false, error: "not_found" }
    throw error
  }

  if (isSession(session)) {
    await c.carts.save(session.clientId, next)
  }

  return { ok: true, cart: next, mergedGuest }
}

export async function removeCartItem(
  c: CartDeps,
  session: RequestSession | null,
  guest: Cart,
  productId: string,
): Promise<CartMutationResult> {
  const pid = normalizeProductId(productId)
  if (pid === null) return { ok: false, error: "invalid" }

  const { cart: base, mergedGuest } = await loadMergedCart(c, session, guest)

  if (!base.items.some((item) => item.productId === pid)) {
    return { ok: true, cart: base, mergedGuest }
  }

  const next = removeItem(base, pid)
  if (isSession(session)) {
    await c.carts.save(session.clientId, next)
  }
  return { ok: true, cart: next, mergedGuest }
}
