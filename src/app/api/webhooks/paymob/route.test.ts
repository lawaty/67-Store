import { beforeEach, describe, expect, it, vi } from "vitest"
import { createHmac } from "node:crypto"
import { money } from "@/shared/money"
import { paymobHmacPayload } from "@/integration/paymob/webhook-signature"
import { apply, order, player, type Order } from "@/ordering"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { createCheckout } from "@/checkout/domain/checkout"
import { payment as makePayment, type PaymentProviderName, type PaymentStatus } from "@/payments"
import { createConfirmCheckoutPayment } from "@/checkout/application/confirm-checkout-payment"
import type { OrderRepository } from "@/ordering"
import type { CheckoutRepository } from "@/checkout/ports/checkout-repository"
import type { PaymentRepository } from "@/payments/ports/payment-repository"

const webhookRecordMock = vi.fn()
const paymentsFindByProviderReferenceMock = vi.fn()
const checkoutsFindByIdMock = vi.fn()
const confirmCheckoutPaymentMock = vi.fn()
const confirmPaymentMock = vi.fn()
const fulfilOrderMock = vi.fn()

const containerMock: { current: Record<string, any> } = { current: {} }

vi.mock("@/api/container", () => ({
  getContainer: () => containerMock.current,
}))

const { POST } = await import("./route")

const secret = "test-paymob-hmac-secret"
const fixture = {
  amount_cents: 15000,
  created_at: "2026-11-11T10:00:00.000000Z",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 555001,
  integration_id: 1001,
  is_3d_secure: false,
  is_auth: false,
  is_capture: true,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: 9001, merchant_order_id: "pm-ref-1" },
  owner: 7,
  pending: false,
  source_data: { pan: "111111", sub_type: "Visa", type: "card" },
  success: true,
}

function sign(t: Record<string, unknown> = fixture): string {
  return createHmac("sha512", secret).update(paymobHmacPayload(t)).digest("hex")
}

function request(t: Record<string, unknown> = fixture, hmac?: string): Request {
  const value = hmac === undefined ? sign(t) : hmac
  const url = value === null ? "http://localhost/api/webhooks/paymob" : `http://localhost/api/webhooks/paymob?hmac=${encodeURIComponent(value)}`
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ obj: t }),
  })
}

const payment = { id: "p1", orderId: "o1", provider: "PAYMOB", providerReference: "pm-ref-1", amount: money(150000, "EGP"), status: "PENDING" }
const paidOrder = { id: "o1", status: "PAID" }

function makeSettlementHarness() {
  const checkout = createCheckout({
    id: "chk_1",
    token: "chk-tok",
    clientId: "c1",
    game: "mlbb",
    currency: "EGP",
    totalValue: 150000,
    expiresAt: new Date("2026-01-01T01:00:00.000Z"),
    termsVersion: "2026-01",
    termsAcceptedAt: new Date("2025-12-31T23:59:59.000Z"),
    orderIds: ["o1", "o2"],
    now: new Date("2026-01-01T00:00:00.000Z"),
  })
  const checkoutRows = new Map([[checkout.id, checkout]])
  const orderRows = new Map<string, Order>()
  for (const id of ["o1", "o2"]) {
    const placed = order({
      id,
      token: `tok-${id}`,
      profileId: "prof1",
      client: client("c1"),
      product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "EGP"), game: "mlbb" }),
      player: player("u1", "s1"),
      price: money(75000, "EGP"),
      markupPercent: 0,
      checkoutId: checkout.id,
    })
    orderRows.set(id, apply(placed, "REQUEST_PAYMENT"))
  }
  const p = makePayment({
    id: "p1",
    checkoutId: checkout.id,
    provider: "PAYMOB",
    providerReference: "pm-ref-1",
    amount: money(150000, "EGP"),
    status: "PENDING",
  })
  const paymentRows = new Map([[p.providerReference, p]])

  const checkouts: CheckoutRepository = {
    findById: async (id) => checkoutRows.get(id) ?? null,
    findByToken: async () => null,
    save: async (c) => {
      checkoutRows.set(c.id, c)
    },
  }
  const orders: OrderRepository = {
    findById: async (id: string) => orderRows.get(id) ?? null,
    update: async (o: Order) => {
      orderRows.set(o.id, o)
    },
    save: async (o: Order) => {
      orderRows.set(o.id, o)
    },
  } as unknown as OrderRepository
  const payments: PaymentRepository = {
    findByProviderReference: async (_provider: PaymentProviderName, reference: string) =>
      paymentRows.get(reference) ?? null,
    markStatus: async (_provider: PaymentProviderName, reference: string, status: PaymentStatus) => {
      const row = paymentRows.get(reference)
      if (row !== undefined) paymentRows.set(reference, Object.freeze({ ...row, status }))
    },
  } as unknown as PaymentRepository

  const confirmCheckoutPayment = createConfirmCheckoutPayment({
    runInTransaction: async (fn) => fn({ checkouts, orders, payments }),
    now: () => new Date("2026-01-01T00:05:00.000Z"),
  })

  return { checkout, checkoutRows, orderRows, paymentRows, payments, checkouts, confirmCheckoutPayment }
}

function baseContainer(): Record<string, any> {
  return {
    webhookEvents: { record: (...args: unknown[]) => webhookRecordMock(...args) },
    payments: {
      findByProviderReference: (...args: unknown[]) => paymentsFindByProviderReferenceMock(...args),
    },
    checkouts: { findById: (...args: unknown[]) => checkoutsFindByIdMock(...args) },
    confirmCheckoutPayment: (...args: unknown[]) => confirmCheckoutPaymentMock(...args),
    confirmPayment: (...args: unknown[]) => confirmPaymentMock(...args),
    fulfilOrder: (...args: unknown[]) => fulfilOrderMock(...args),
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  process.env.PAYMOB_HMAC_SECRET = secret
  process.env.G2BULK_API_KEY = process.env.G2BULK_API_KEY || "test-key"
  containerMock.current = baseContainer()
  webhookRecordMock.mockResolvedValue(true)
  paymentsFindByProviderReferenceMock.mockResolvedValue(payment)
  checkoutsFindByIdMock.mockResolvedValue(null)
  confirmCheckoutPaymentMock.mockResolvedValue({ changed: true, orders: [] })
  confirmPaymentMock.mockResolvedValue(paidOrder)
  fulfilOrderMock.mockResolvedValue(undefined)
})

describe("POST /api/webhooks/paymob", () => {
  it("confirms PAID on valid HMAC + success true and returns 200", async () => {
    const res = await POST(request({ ...fixture, success: true }))
    expect(res.status).toBe(200)
    expect(confirmPaymentMock).toHaveBeenCalledWith({ provider: "PAYMOB", reference: "pm-ref-1", status: "PAID" })
    expect(confirmCheckoutPaymentMock).not.toHaveBeenCalled()
    expect(fulfilOrderMock).toHaveBeenCalledWith(paidOrder)
  })

  it("confirms FAILED on valid HMAC + success false and returns 200", async () => {
    confirmPaymentMock.mockResolvedValue({ id: "o1", status: "FAILED" })
    const res = await POST(request({ ...fixture, success: false }))
    expect(res.status).toBe(200)
    expect(confirmPaymentMock).toHaveBeenCalledWith({ provider: "PAYMOB", reference: "pm-ref-1", status: "FAILED" })
    expect(fulfilOrderMock).not.toHaveBeenCalled()
  })

  it("returns 401 on invalid HMAC and never confirms", async () => {
    const res = await POST(request(fixture, "deadbeef"))
    expect(res.status).toBe(401)
    expect(confirmPaymentMock).not.toHaveBeenCalled()
    expect(webhookRecordMock).not.toHaveBeenCalled()
  })

  it("reprocesses a duplicate delivery and still confirms (idempotent)", async () => {
    webhookRecordMock.mockResolvedValue(false)
    const res = await POST(request())
    expect(res.status).toBe(200)
    expect(confirmPaymentMock).toHaveBeenCalledWith({ provider: "PAYMOB", reference: "pm-ref-1", status: "PAID" })
    expect(webhookRecordMock).toHaveBeenCalledWith("paymob", "555001", expect.anything())
  })

  it("returns 400 amount mismatch when amount_cents differs and never confirms", async () => {
    const res = await POST(request({ ...fixture, amount_cents: 999 }))
    expect(res.status).toBe(400)
    await expect(res.text()).resolves.toBe("amount mismatch")
    expect(confirmPaymentMock).not.toHaveBeenCalled()
  })

  it("returns 400 when hmac query param is missing", async () => {
    const res = await POST(new Request("http://localhost/api/webhooks/paymob", { method: "POST", body: JSON.stringify({ obj: fixture }) }))
    expect(res.status).toBe(400)
    await expect(res.text()).resolves.toBe("missing hmac")
  })

  it("returns 404 when reference payment is unknown", async () => {
    paymentsFindByProviderReferenceMock.mockResolvedValue(null)
    const res = await POST(request())
    expect(res.status).toBe(404)
    expect(confirmPaymentMock).not.toHaveBeenCalled()
  })

  it("settles a checkout-owned paid payment and does not use the single-order path", async () => {
    const checkoutPayment = {
      id: "p1",
      checkoutId: "chk1",
      provider: "PAYMOB",
      providerReference: "pm-ref-1",
      amount: money(150000, "EGP"),
      status: "PENDING",
    }
    const checkout = { id: "chk1", status: "AWAITING_PAYMENT", orderIds: ["o1", "o2"] }
    paymentsFindByProviderReferenceMock.mockResolvedValue(checkoutPayment)
    checkoutsFindByIdMock.mockResolvedValue(checkout)
    const res = await POST(request({ ...fixture, success: true }))
    expect(res.status).toBe(200)
    expect(checkoutsFindByIdMock).toHaveBeenCalledWith("chk1")
    expect(confirmCheckoutPaymentMock).toHaveBeenCalledWith({ payment: checkoutPayment, checkout })
    expect(confirmPaymentMock).not.toHaveBeenCalled()
    expect(fulfilOrderMock).not.toHaveBeenCalled()
  })

  it("falls back to marking the payment when a checkout-owned payment has no checkout", async () => {
    paymentsFindByProviderReferenceMock.mockResolvedValue({
      id: "p1",
      checkoutId: "chk1",
      provider: "PAYMOB",
      providerReference: "pm-ref-1",
      amount: money(150000, "EGP"),
      status: "PENDING",
    })
    checkoutsFindByIdMock.mockResolvedValue(null)
    const res = await POST(request({ ...fixture, success: true }))
    expect(res.status).toBe(200)
    expect(confirmCheckoutPaymentMock).not.toHaveBeenCalled()
    expect(confirmPaymentMock).toHaveBeenCalledWith({ provider: "PAYMOB", reference: "pm-ref-1", status: "PAID" })
    expect(fulfilOrderMock).not.toHaveBeenCalled()
  })

  it("a failed checkout-owned payment still marks the payment through confirmPayment", async () => {
    paymentsFindByProviderReferenceMock.mockResolvedValue({
      id: "p1",
      checkoutId: "chk1",
      provider: "PAYMOB",
      providerReference: "pm-ref-1",
      amount: money(150000, "EGP"),
      status: "PENDING",
    })
    confirmPaymentMock.mockResolvedValue(null)
    const res = await POST(request({ ...fixture, success: false }))
    expect(res.status).toBe(200)
    expect(confirmCheckoutPaymentMock).not.toHaveBeenCalled()
    expect(confirmPaymentMock).toHaveBeenCalledWith({ provider: "PAYMOB", reference: "pm-ref-1", status: "FAILED" })
    expect(fulfilOrderMock).not.toHaveBeenCalled()
  })

  it("settles a checkout and all its orders, and a repeated delivery is idempotent", async () => {
    const h = makeSettlementHarness()
    containerMock.current = {
      ...baseContainer(),
      payments: { findByProviderReference: h.payments.findByProviderReference },
      checkouts: { findById: h.checkouts.findById },
      confirmCheckoutPayment: h.confirmCheckoutPayment,
    }

    const first = await POST(request())
    expect(first.status).toBe(200)
    expect(h.checkoutRows.get("chk_1")?.status).toBe("PAID")
    expect(h.orderRows.get("o1")?.status).toBe("PAID")
    expect(h.orderRows.get("o2")?.status).toBe("PAID")
    expect(h.paymentRows.get("pm-ref-1")?.status).toBe("PAID")

    const second = await POST(request())
    expect(second.status).toBe(200)
    expect(h.checkoutRows.get("chk_1")?.status).toBe("PAID")
    expect(h.orderRows.get("o1")?.status).toBe("PAID")
    expect(h.orderRows.get("o2")?.status).toBe("PAID")
    expect([...h.paymentRows.values()]).toHaveLength(1)
  })
})
