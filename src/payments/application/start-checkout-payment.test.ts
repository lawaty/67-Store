import { describe, expect, it } from "vitest"
import { money } from "@/shared/money"
import type { Checkout } from "@/checkout/domain/checkout"
import type { PaymentProvider } from "../ports/payment-provider"
import type { PaymentRepository } from "../ports/payment-repository"
import { payment } from "../domain/payment"
import { createStartCheckoutPayment } from "./start-checkout-payment"

function makeCheckout(overrides: Partial<Checkout> = {}): Checkout {
  return Object.freeze({
    id: "chk_1",
    token: "tok_1",
    clientId: "client_1",
    game: "mlbb",
    currency: "USD",
    totalValue: 1500,
    status: "AWAITING_PAYMENT",
    expiresAt: new Date("2026-01-01T00:15:00.000Z"),
    termsVersion: "2026-01",
    termsAcceptedAt: new Date("2025-12-31T23:59:59.000Z"),
    orderIds: Object.freeze(["ord_1"]),
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  })
}

function makeRepo(overrides: Partial<PaymentRepository> = {}): PaymentRepository & { saved: any[] } {
  const saved: any[] = []
  return {
    saved,
    save: async (p) => {
      saved.push(p)
    },
    saveIfAbsent: async () => true,
    findByProviderReference: async () => null,
    findByOrderId: async () => [],
    findByCheckoutId: async () => null,
    markStatus: async () => {},
    ...overrides,
  }
}

function makeProvider(charge: PaymentProvider["charge"]): Record<"PAYMOB" | "CRYPTO" | "COINS", PaymentProvider> {
  const p: PaymentProvider = { name: "PAYMOB", charge, verify: async () => "PAID" }
  return { PAYMOB: p, CRYPTO: { ...p, name: "CRYPTO" }, COINS: { ...p, name: "COINS" } }
}

describe("start-checkout-payment", () => {
  it("creates a PENDING checkout-owned payment and returns redirect url", async () => {
    const checkout = makeCheckout()
    const chargeCalls: any[] = []
    const repo = makeRepo()
    const start = createStartCheckoutPayment({
      providers: makeProvider(async (req) => {
        chargeCalls.push(req)
        return { providerReference: "ref_123", redirectUrl: "/r/123" }
      }),
      payments: repo,
      newId: () => "pay_1",
    })

    const res = await start({ checkout, provider: "PAYMOB", returnUrl: "https://x/y" })

    expect(res).toEqual({
      ok: true,
      payment: expect.objectContaining({
        id: "pay_1",
        checkoutId: "chk_1",
        provider: "PAYMOB",
        providerReference: "ref_123",
        amount: money(1500, "USD"),
        status: "PENDING",
      }),
      redirectUrl: "/r/123",
    })
    expect(chargeCalls).toEqual([{ reference: "chk_1", amount: money(1500, "USD"), returnUrl: "https://x/y" }])
    expect(repo.saved).toHaveLength(1)
    expect(repo.saved[0].checkoutId).toBe("chk_1")
    expect(repo.saved[0].orderId).toBeUndefined()
  })

  it("returns already_paid when a PAID payment exists for checkout", async () => {
    const checkout = makeCheckout()
    const paid = payment({
      id: "p-paid",
      checkoutId: checkout.id,
      provider: "PAYMOB",
      providerReference: "ref-paid",
      amount: money(1500, "USD"),
      status: "PAID",
    })
    const chargeCalls: any[] = []
    const repo = makeRepo({ findByCheckoutId: async () => paid })
    const start = createStartCheckoutPayment({
      providers: makeProvider(async (req) => {
        chargeCalls.push(req)
        return { providerReference: "ref_123", redirectUrl: "/r/123" }
      }),
      payments: repo,
      newId: () => "pay_1",
    })

    await expect(start({ checkout, provider: "PAYMOB", returnUrl: "https://x/y" })).resolves.toEqual({
      ok: false,
      error: "already_paid",
    })
    expect(chargeCalls).toHaveLength(0)
    expect(repo.saved).toHaveLength(0)
  })

  it("reuses existing PENDING payment without charging", async () => {
    const checkout = makeCheckout()
    const pending = payment({
      id: "p-pending",
      checkoutId: checkout.id,
      provider: "PAYMOB",
      providerReference: "fake_paymob_existing",
      amount: money(1500, "USD"),
      status: "PENDING",
    })
    const chargeCalls: any[] = []
    const repo = makeRepo({ findByCheckoutId: async () => pending })
    const start = createStartCheckoutPayment({
      providers: makeProvider(async (req) => {
        chargeCalls.push(req)
        return { providerReference: "ref_123", redirectUrl: "/r/123" }
      }),
      payments: repo,
      newId: () => "pay_1",
    })

    await expect(start({ checkout, provider: "PAYMOB", returnUrl: "https://x/y" })).resolves.toEqual({
      ok: true,
      payment: pending,
      redirectUrl: "/checkout/fake/fake_paymob_existing",
    })
    expect(chargeCalls).toHaveLength(0)
    expect(repo.saved).toHaveLength(0)
  })

  it("rejects invalid checkout status", async () => {
    const repo = makeRepo()
    const start = createStartCheckoutPayment({
      providers: makeProvider(async () => ({ providerReference: "ref", redirectUrl: "/r" })),
      payments: repo,
      newId: () => "pay_1",
    })

    await expect(
      start({ checkout: makeCheckout({ status: "PAID" }), provider: "PAYMOB", returnUrl: "https://x/y" }),
    ).resolves.toEqual({ ok: false, error: "invalid_status" })
    expect(repo.saved).toHaveLength(0)
  })

  it("rejects invalid total", async () => {
    const repo = makeRepo()
    const start = createStartCheckoutPayment({
      providers: makeProvider(async () => ({ providerReference: "ref", redirectUrl: "/r" })),
      payments: repo,
      newId: () => "pay_1",
    })

    await expect(
      start({ checkout: makeCheckout({ totalValue: 0 }), provider: "PAYMOB", returnUrl: "https://x/y" }),
    ).resolves.toEqual({ ok: false, error: "invalid_total" })
    expect(repo.saved).toHaveLength(0)
  })

  it("returns provider_failed and saves nothing when provider charge fails", async () => {
    const repo = makeRepo()
    const start = createStartCheckoutPayment({
      providers: makeProvider(async () => {
        throw new Error("boom")
      }),
      payments: repo,
      newId: () => "pay_1",
    })

    await expect(start({ checkout: makeCheckout(), provider: "PAYMOB", returnUrl: "https://x/y" })).resolves.toEqual({
      ok: false,
      error: "provider_failed",
    })
    expect(repo.saved).toHaveLength(0)
  })
})
