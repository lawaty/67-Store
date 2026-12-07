/**
 * Verifies the receipt reader selects only the checkout's orders and that the
 * retry path maps currency to provider without charging a paid checkout.
 */
import { describe, expect, it, vi } from "vitest"
import type { Container } from "@/container"
import { readCheckoutReceipt, startCheckoutReceiptPayment } from "./receipt"

const checkout = {
  id: "chk-1",
  token: "receipt-token-123",
  game: "mlbb",
  status: "PAID" as const,
  totalValue: 12345,
  currency: "EGP",
}

const order = (overrides: Record<string, unknown> = {}) => ({
  status: "PAID",
  product: { name: "86 Diamonds" },
  player: { userId: "111", serverId: "2222" },
  price: { value: 6000, currency: "USD" },
  discountValue: 1000,
  promoCodeId: "promo-1",
  ...overrides,
})

function container(overrides: Record<string, unknown> = {}): Container {
  return {
    checkouts: { findByToken: vi.fn(async () => checkout) },
    orders: { findByCheckoutId: vi.fn(async () => [order()]) },
    promos: { listAll: vi.fn(async () => [{ id: "promo-1", code: "SAVE" }]) },
    startCheckoutPayment: vi.fn(async () => ({
      ok: true as const,
      payment: {},
      redirectUrl: "/checkout/fake/ref",
    })),
    ...overrides,
  } as unknown as Container
}

describe("readCheckoutReceipt", () => {
  it("returns null without querying orders for an unknown token", async () => {
    const c = container({ checkouts: { findByToken: vi.fn(async () => null) } })

    expect(await readCheckoutReceipt(c, "missing")).toBeNull()
    expect(c.orders.findByCheckoutId).not.toHaveBeenCalled()
    expect(c.promos.listAll).not.toHaveBeenCalled()
  })

  it("loads the checkout's orders, total, discount and promo code", async () => {
    const c = container()
    const receipt = await readCheckoutReceipt(c, "receipt-token-123")

    expect(c.orders.findByCheckoutId).toHaveBeenCalledWith("chk-1")
    expect(receipt).toEqual({
      token: "receipt-token-123",
      game: "mlbb",
      status: "PAID",
      total: { value: 12345, currency: "EGP" },
      orders: [
        {
          status: "PAID",
          productName: "86 Diamonds",
          player: { userId: "111", serverId: "2222" },
          price: { value: 6000, currency: "USD" },
          discount: { value: 1000, currency: "USD" },
          promoCode: "SAVE",
        },
      ],
    })
  })

  it("does not query promo codes when no order carries one", async () => {
    const c = container({
      orders: {
        findByCheckoutId: vi.fn(async () => [
          order({ discountValue: 0, promoCodeId: null }),
        ]),
      },
    })

    const receipt = await readCheckoutReceipt(c, "receipt-token-123")

    expect(c.promos.listAll).not.toHaveBeenCalled()
    expect(receipt?.orders[0]).toMatchObject({ discount: null, promoCode: null })
  })
})

describe("startCheckoutReceiptPayment", () => {
  it("starts custom provider for an EGP checkout and returns the provider redirect", async () => {
    const awaiting = { ...checkout, status: "AWAITING_PAYMENT" as const }
    const c = container({ checkouts: { findByToken: vi.fn(async () => awaiting) } })
    const result = await startCheckoutReceiptPayment(c, "receipt-token-123")

    expect(c.startCheckoutPayment).toHaveBeenCalledWith({
      checkout: awaiting,
      provider: "CUSTOM",
      returnUrl: "/receipt/receipt-token-123",
    })
    expect(result).toEqual({ ok: true, redirectUrl: "/checkout/fake/ref" })
  })

  it("starts custom provider for a USDT checkout (single provider now)", async () => {
    const c = container({
      checkouts: {
        findByToken: vi.fn(async () => ({
          ...checkout,
          status: "AWAITING_PAYMENT" as const,
          currency: "USDT",
        })),
      },
    })

    await startCheckoutReceiptPayment(c, "receipt-token-123")

    expect(c.startCheckoutPayment).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "COINS" }),
    )
  })

  it("does not start a payment for a checkout that is not awaiting payment", async () => {
    const c = container()

    expect(await startCheckoutReceiptPayment(c, "receipt-token-123")).toEqual({
      ok: false,
      error: "already_paid",
    })
    expect(c.startCheckoutPayment).not.toHaveBeenCalled()
  })

  it("returns not_found for an unknown token", async () => {
    const c = container({ checkouts: { findByToken: vi.fn(async () => null) } })

    expect(await startCheckoutReceiptPayment(c, "missing")).toEqual({
      ok: false,
      error: "not_found",
    })
    expect(c.startCheckoutPayment).not.toHaveBeenCalled()
  })

  it("passes through provider failure and treats a thrown start as provider_failed", async () => {
    const failing = container({
      checkouts: { findByToken: vi.fn(async () => ({ ...checkout, status: "AWAITING_PAYMENT" })) },
      startCheckoutPayment: vi.fn(async () => ({ ok: false as const, error: "provider_failed" })),
    })
    expect(await startCheckoutReceiptPayment(failing, "receipt-token-123")).toEqual({
      ok: false,
      error: "provider_failed",
    })

    const throwing = container({
      checkouts: { findByToken: vi.fn(async () => ({ ...checkout, status: "AWAITING_PAYMENT" })) },
      startCheckoutPayment: vi.fn(async () => {
        throw new Error("boom")
      }),
    })
    expect(await startCheckoutReceiptPayment(throwing, "receipt-token-123")).toEqual({
      ok: false,
      error: "provider_failed",
    })
  })

  it("never charges again when the existing payment is already paid", async () => {
    const c = container({
      checkouts: { findByToken: vi.fn(async () => ({ ...checkout, status: "AWAITING_PAYMENT" })) },
      startCheckoutPayment: vi.fn(async () => ({ ok: false as const, error: "already_paid" })),
    })

    expect(await startCheckoutReceiptPayment(c, "receipt-token-123")).toEqual({
      ok: false,
      error: "already_paid",
    })
  })
})
