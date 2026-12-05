// @vitest-environment jsdom
/**
 * Renders the public checkout receipt, verifying paid and awaiting states,
 * money formatting, order details, retry affordance and unknown-token 404.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { CheckoutReceiptDto } from "@/api/contracts"

vi.mock("@/api/receipt", () => ({
  loadCheckoutReceipt: vi.fn(),
}))

vi.mock("@/i18n/server", () => ({
  getLocale: vi.fn(async () => "en"),
}))

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND")
  }),
}))

vi.mock("./actions", () => ({
  retryReceiptPayment: vi.fn(),
}))

import { loadCheckoutReceipt } from "@/api/receipt"
import ReceiptPage from "./page"

const paidReceipt: CheckoutReceiptDto = {
  token: "receipt-token-123",
  game: "mlbb",
  status: "PAID",
  total: { value: 12345, currency: "EGP" },
  orders: [
    {
      status: "PAID",
      productName: "86 Diamonds",
      player: { userId: "111", serverId: "2222" },
      price: { value: 6000, currency: "EGP" },
      discount: { value: 1000, currency: "EGP" },
      promoCode: "SAVE",
    },
    {
      status: "PAID",
      productName: "172 Diamonds",
      player: { userId: "111", serverId: "2222" },
      price: { value: 6345, currency: "EGP" },
      discount: null,
      promoCode: null,
    },
  ],
}

const awaitingReceipt: CheckoutReceiptDto = {
  ...paidReceipt,
  status: "AWAITING_PAYMENT",
  orders: [
    {
      status: "AWAITING_PAYMENT",
      productName: "86 Diamonds",
      player: { userId: "111", serverId: "2222" },
      price: { value: 6000, currency: "EGP" },
      discount: null,
      promoCode: null,
    },
  ],
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

async function renderPage(receipt: CheckoutReceiptDto | null, searchParams: Record<string, string | undefined> = {}) {
  vi.mocked(loadCheckoutReceipt).mockResolvedValue(receipt)
  const ui = await ReceiptPage({
    params: Promise.resolve({ token: receipt?.token ?? "missing-token" }),
    searchParams: Promise.resolve(searchParams),
  })
  return render(ui)
}

describe("ReceiptPage", () => {
  it("renders the receipt total and every order using formatMinor", async () => {
    await renderPage(paidReceipt)

    expect(screen.getByRole("heading", { level: 1, name: "Checkout receipt" })).toBeTruthy()
    expect(screen.getAllByText("Paid").length).toBeGreaterThan(0)
    expect(screen.getByText(/12\.35/)).toBeTruthy()
    expect(screen.queryByText(/12345/)).toBeNull()

    expect(screen.getByText("86 Diamonds")).toBeTruthy()
    expect(screen.getByText("172 Diamonds")).toBeTruthy()
    expect(screen.getAllByText(/111\s*\/\s*2222/).length).toBe(2)
    expect(screen.getByText(/6\.00/)).toBeTruthy()
    expect(screen.getByText(/6\.35/)).toBeTruthy()
    expect(screen.getByText(/1\.00/)).toBeTruthy()
    expect(screen.getByText(/SAVE/)).toBeTruthy()
    expect(screen.getAllByText("receipt-token-123").length).toBeGreaterThan(0)
  })

  it("renders only the orders returned for this checkout", async () => {
    await renderPage({
      ...paidReceipt,
      orders: [paidReceipt.orders[0]!],
    })

    expect(screen.getByText("86 Diamonds")).toBeTruthy()
    expect(screen.queryByText("172 Diamonds")).toBeNull()
  })

  it("offers a retry payment form for an awaiting checkout", async () => {
    const { container } = await renderPage(awaitingReceipt)

    expect(screen.getByRole("button", { name: "Retry payment" })).toBeTruthy()
    expect(container.querySelector('input[name="token"][value="receipt-token-123"]')).not.toBeNull()
  })

  it("does not offer retry once the checkout is paid", async () => {
    await renderPage(paidReceipt)

    expect(screen.queryByRole("button", { name: "Retry payment" })).toBeNull()
  })

  it("shows retry failure feedback when the query carries a retry error", async () => {
    await renderPage(awaitingReceipt, { retry: "provider_failed" })

    expect(screen.getByText("Payment could not be started. Please try again.")).toBeTruthy()
  })

  it("returns 404 for an unknown checkout token", async () => {
    vi.mocked(loadCheckoutReceipt).mockResolvedValue(null)

    await expect(
      ReceiptPage({
        params: Promise.resolve({ token: "missing-token" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NOT_FOUND")
  })
})
