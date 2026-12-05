import { describe, expect, test } from "vitest"
import {
  MAX_QUANTITY,
  addItem,
  emptyCart,
  hasProduct,
  mergeCarts,
  quantityOf,
  removeItem,
  setQuantity,
  totalQuantity,
} from "./cart"

describe("cart", () => {
  test("emptyCart() returns { game: null, items: [] }", () => {
    expect(emptyCart()).toEqual({ game: null, items: [] })
  })

  test("addItem sets the game on an empty cart", () => {
    const cart = addItem(emptyCart(), "p1", "mlbb", 2)
    expect(cart.game).toBe("mlbb")
    expect(cart.items).toEqual([{ productId: "p1", quantity: 2 }])
  })

  test("addItem adds a second product", () => {
    const cart = addItem(addItem(emptyCart(), "p1", "mlbb", 1), "p2", "mlbb", 3)
    expect(cart.items).toEqual([
      { productId: "p1", quantity: 1 },
      { productId: "p2", quantity: 3 },
    ])
  })

  test("addItem sums quantity when the product is already present", () => {
    const cart = addItem(addItem(emptyCart(), "p1", "mlbb", 2), "p1", "mlbb", 3)
    expect(cart.items).toEqual([{ productId: "p1", quantity: 5 }])
  })

  test("addItem saturates at MAX_QUANTITY when adding past the cap", () => {
    const cart = addItem(addItem(emptyCart(), "p1", "mlbb", 15), "p1", "mlbb", 10)
    expect(cart.items).toEqual([{ productId: "p1", quantity: MAX_QUANTITY }])
    expect(MAX_QUANTITY).toBe(20)
  })

  test("addItem throws for invalid quantity (0, 21, 1.5)", () => {
    const cart = emptyCart()
    expect(() => addItem(cart, "p1", "mlbb", 0)).toThrow()
    expect(() => addItem(cart, "p1", "mlbb", 21)).toThrow()
    expect(() => addItem(cart, "p1", "mlbb", 1.5)).toThrow()
  })

  test("addItem throws when adding a product from another game", () => {
    const cart = addItem(emptyCart(), "p1", "mlbb", 1)
    expect(() => addItem(cart, "p2", "pubg", 1)).toThrow()
  })

  test("addItem trims productId and game and rejects empty values", () => {
    const cart = addItem(emptyCart(), " p1 ", " mlbb ", 1)
    expect(cart).toEqual({ game: "mlbb", items: [{ productId: "p1", quantity: 1 }] })
    expect(() => addItem(emptyCart(), "", "mlbb", 1)).toThrow()
    expect(() => addItem(emptyCart(), "   ", "mlbb", 1)).toThrow()
    expect(() => addItem(emptyCart(), "p1", "", 1)).toThrow()
    expect(() => addItem(emptyCart(), "p1", "   ", 1)).toThrow()
  })

  test("setQuantity 0 removes the item", () => {
    const cart = addItem(addItem(emptyCart(), "p1", "mlbb", 1), "p2", "mlbb", 2)
    const next = setQuantity(cart, "p1", 0)
    expect(next.items).toEqual([{ productId: "p2", quantity: 2 }])
  })

  test("setQuantity 20 works", () => {
    const cart = addItem(emptyCart(), "p1", "mlbb", 1)
    const next = setQuantity(cart, "p1", 20)
    expect(next.items).toEqual([{ productId: "p1", quantity: 20 }])
  })

  test("setQuantity 21 throws", () => {
    const cart = addItem(emptyCart(), "p1", "mlbb", 1)
    expect(() => setQuantity(cart, "p1", 21)).toThrow()
  })

  test("setQuantity on an absent product throws", () => {
    const cart = addItem(emptyCart(), "p1", "mlbb", 1)
    expect(() => setQuantity(cart, "p2", 1)).toThrow()
  })

  test("removeItem on an absent product is a no-op", () => {
    const cart = addItem(emptyCart(), "p1", "mlbb", 1)
    const next = removeItem(cart, "p2")
    expect(next).toEqual(cart)
  })

  test("mergeCarts sums quantities and caps at MAX_QUANTITY", () => {
    const guest = addItem(addItem(emptyCart(), "p1", "mlbb", 15), "p2", "mlbb", 2)
    const account = addItem(addItem(emptyCart(), "p1", "mlbb", 10), "p3", "mlbb", 1)
    const merged = mergeCarts(guest, account)
    expect(merged.game).toBe("mlbb")
    expect(merged.items).toEqual([
      { productId: "p1", quantity: 20 },
      { productId: "p3", quantity: 1 },
      { productId: "p2", quantity: 2 },
    ])
  })

  test("mergeCarts with different games keeps the account cart", () => {
    const guest = addItem(emptyCart(), "p1", "mlbb", 1)
    const account = addItem(emptyCart(), "p2", "pubg", 2)
    expect(mergeCarts(guest, account)).toBe(account)
  })

  test("mergeCarts into/from an empty cart", () => {
    const guest = addItem(emptyCart(), "p1", "mlbb", 1)
    const account = addItem(emptyCart(), "p2", "mlbb", 2)
    expect(mergeCarts(emptyCart(), account)).toBe(account)
    expect(mergeCarts(guest, emptyCart())).toBe(guest)
  })

  test("inputs are not mutated", () => {
    const original = emptyCart()
    const added = addItem(original, "p1", "mlbb", 1)
    expect(original).toEqual({ game: null, items: [] })
    expect(added).not.toBe(original)

    const withTwo = addItem(added, "p2", "mlbb", 2)
    const afterSet = setQuantity(withTwo, "p1", 5)
    expect(withTwo).toEqual({ game: "mlbb", items: [{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 2 }] })
    expect(afterSet.items[0]).toEqual({ productId: "p1", quantity: 5 })

    const afterRemove = removeItem(withTwo, "p1")
    expect(withTwo.items).toHaveLength(2)
    expect(afterRemove.items).toEqual([{ productId: "p2", quantity: 2 }])

    const guest = addItem(emptyCart(), "p1", "mlbb", 1)
    const account = addItem(emptyCart(), "p1", "mlbb", 1)
    mergeCarts(guest, account)
    expect(guest).toEqual({ game: "mlbb", items: [{ productId: "p1", quantity: 1 }] })
    expect(account).toEqual({ game: "mlbb", items: [{ productId: "p1", quantity: 1 }] })
  })

  test("quantityOf, totalQuantity, and hasProduct", () => {
    const cart = addItem(addItem(emptyCart(), "p1", "mlbb", 2), "p2", "mlbb", 3)
    expect(quantityOf(cart, "p1")).toBe(2)
    expect(quantityOf(cart, "missing")).toBe(0)
    expect(totalQuantity(cart)).toBe(5)
    expect(hasProduct(cart, "p1")).toBe(true)
    expect(hasProduct(cart, "missing")).toBe(false)
  })
})
