import { describe, expect, test } from "vitest"
import {
  CheckoutError,
  createCheckout,
  isCheckoutExpired,
  markCheckoutPaid,
  type Checkout,
} from "./checkout"

const now = new Date("2026-01-01T00:00:00.000Z")
const expiresAt = new Date("2026-01-01T00:15:00.000Z")
const termsAcceptedAt = new Date("2025-12-31T23:59:59.000Z")

function validInput(overrides: Partial<Parameters<typeof createCheckout>[0]> = {}) {
  return {
    id: "chk_1",
    token: "tok_1",
    clientId: "client_1",
    game: "mlbb",
    currency: "USD",
    totalValue: 1500,
    expiresAt,
    termsVersion: "2026-01",
    termsAcceptedAt,
    orderIds: ["ord_1"],
    now,
    ...overrides,
  }
}

function makeCheckout(overrides: Partial<Parameters<typeof createCheckout>[0]> = {}): Checkout {
  return createCheckout(validInput(overrides))
}

describe("checkout", () => {
  test("creates a valid checkout with a single order", () => {
    const checkout = makeCheckout()
    expect(checkout).toEqual({
      id: "chk_1",
      token: "tok_1",
      clientId: "client_1",
      game: "mlbb",
      currency: "USD",
      totalValue: 1500,
      status: "AWAITING_PAYMENT",
      expiresAt,
      termsVersion: "2026-01",
      termsAcceptedAt,
      orderIds: ["ord_1"],
      createdAt: now,
      updatedAt: now,
    })
  })

  test("creates a valid checkout with multiple orders and freezes output", () => {
    const orderIds = ["ord_1", "ord_2"]
    const checkout = makeCheckout({ orderIds })
    expect(checkout.orderIds).toEqual(["ord_1", "ord_2"])
    expect(Object.isFrozen(checkout)).toBe(true)
    expect(Object.isFrozen(checkout.orderIds)).toBe(true)
    expect(checkout.status).toBe("AWAITING_PAYMENT")
    expect(checkout.createdAt).toStrictEqual(now)
    expect(checkout.updatedAt).toStrictEqual(now)
  })

  test("rejects empty id, token, clientId, game, or termsVersion", () => {
    for (const field of ["id", "token", "clientId", "game", "termsVersion"] as const) {
      expect(() => makeCheckout({ [field]: "" })).toThrow(CheckoutError)
      expect(() => makeCheckout({ [field]: "   " })).toThrow(CheckoutError)
    }
  })

  test("rejects bad currency", () => {
    expect(() => makeCheckout({ currency: "usd" })).toThrow(CheckoutError)
    expect(() => makeCheckout({ currency: "US" })).toThrow(CheckoutError)
    expect(() => makeCheckout({ currency: "GBP" })).toThrow(CheckoutError)
    expect(() => makeCheckout({ currency: "12A" })).toThrow(CheckoutError)
  })

  test("rejects non-positive, non-integer, or unsafe totalValue", () => {
    expect(() => makeCheckout({ totalValue: 0 })).toThrow(CheckoutError)
    expect(() => makeCheckout({ totalValue: -1 })).toThrow(CheckoutError)
    expect(() => makeCheckout({ totalValue: 1.5 })).toThrow(CheckoutError)
    expect(() => makeCheckout({ totalValue: Number.MAX_SAFE_INTEGER + 1 })).toThrow(CheckoutError)
  })

  test("rejects invalid dates", () => {
    expect(() => makeCheckout({ expiresAt: new Date("invalid") })).toThrow(CheckoutError)
    expect(() => makeCheckout({ termsAcceptedAt: new Date("invalid") })).toThrow(CheckoutError)
    expect(() => makeCheckout({ now: new Date("invalid") })).toThrow(CheckoutError)
  })

  test("rejects expiry not after creation", () => {
    expect(() => makeCheckout({ expiresAt: now })).toThrow(CheckoutError)
    expect(() => makeCheckout({ expiresAt: new Date("2025-12-31T23:59:59.999Z") })).toThrow(CheckoutError)
  })

  test("rejects zero, duplicate, or blank order ids", () => {
    expect(() => makeCheckout({ orderIds: [] })).toThrow(CheckoutError)
    expect(() => makeCheckout({ orderIds: ["ord_1", "ord_1"] })).toThrow(CheckoutError)
    expect(() => makeCheckout({ orderIds: ["ord_1", ""] })).toThrow(CheckoutError)
    expect(() => makeCheckout({ orderIds: ["ord_1", "   "] })).toThrow(CheckoutError)
  })

  test("markCheckoutPaid marks awaiting checkout as paid", () => {
    const checkout = makeCheckout()
    const paidAt = new Date("2026-01-01T00:05:00.000Z")
    const paid = markCheckoutPaid(checkout, paidAt)
    expect(paid).not.toBe(checkout)
    expect(paid.status).toBe("PAID")
    expect(paid.updatedAt).toStrictEqual(paidAt)
    expect(paid.createdAt).toStrictEqual(now)
    expect(Object.isFrozen(paid)).toBe(true)
    expect(Object.isFrozen(paid.orderIds)).toBe(true)
  })

  test("markCheckoutPaid is idempotent for paid checkouts", () => {
    const checkout = makeCheckout()
    const paidAt = new Date("2026-01-01T00:05:00.000Z")
    const paid = markCheckoutPaid(checkout, paidAt)
    const paidAgain = markCheckoutPaid(paid, new Date("2026-01-01T00:06:00.000Z"))
    expect(paidAgain).toBe(paid)
  })

  test("markCheckoutPaid does not mutate input", () => {
    const checkout = makeCheckout()
    const snapshot = structuredClone(checkout)
    markCheckoutPaid(checkout, new Date("2026-01-01T00:05:00.000Z"))
    expect(checkout).toEqual(snapshot)
  })

  test("isCheckoutExpired returns false before deadline and true at/after deadline", () => {
    const checkout = makeCheckout()
    expect(isCheckoutExpired(checkout, new Date("2026-01-01T00:14:59.999Z"))).toBe(false)
    expect(isCheckoutExpired(checkout, expiresAt)).toBe(true)
    expect(isCheckoutExpired(checkout, new Date("2026-01-01T00:15:00.001Z"))).toBe(true)
  })
})
