/**
 * Verifies the receipt retry action forwards the token to the receipt API and
 * redirects either to the provider or back to the receipt with an error.
 */
import { afterEach, describe, expect, it, vi } from "vitest"

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  }),
}))

vi.mock("@/api/receipt", () => ({
  retryCheckoutReceiptPayment: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}))

import { retryCheckoutReceiptPayment } from "@/api/receipt"
import { retryReceiptPayment } from "./actions"

function formData(token: string): FormData {
  const data = new FormData()
  data.set("token", token)
  return data
}

afterEach(() => {
  vi.clearAllMocks()
})

describe("retryReceiptPayment", () => {
  it("redirects to the provider when payment starts", async () => {
    vi.mocked(retryCheckoutReceiptPayment).mockResolvedValue({
      ok: true,
      redirectUrl: "/checkout/fake/ref-1",
    })

    await expect(retryReceiptPayment(formData("receipt-token-123"))).rejects.toThrow(
      "REDIRECT:/checkout/fake/ref-1",
    )

    expect(retryCheckoutReceiptPayment).toHaveBeenCalledWith("receipt-token-123")
  })

  it("returns to the receipt with not_found for an unknown token", async () => {
    vi.mocked(retryCheckoutReceiptPayment).mockResolvedValue({ ok: false, error: "not_found" })

    await expect(retryReceiptPayment(formData("missing-token"))).rejects.toThrow(
      "REDIRECT:/receipt/missing-token?retry=not_found",
    )
  })

  it("returns to the receipt with already_paid without starting a payment", async () => {
    vi.mocked(retryCheckoutReceiptPayment).mockResolvedValue({
      ok: false,
      error: "already_paid",
    })

    await expect(retryReceiptPayment(formData("receipt-token-123"))).rejects.toThrow(
      "REDIRECT:/receipt/receipt-token-123?retry=already_paid",
    )
  })

  it("returns to the receipt with the provider error", async () => {
    vi.mocked(retryCheckoutReceiptPayment).mockResolvedValue({
      ok: false,
      error: "provider_failed",
    })

    await expect(retryReceiptPayment(formData("receipt-token-123"))).rejects.toThrow(
      "REDIRECT:/receipt/receipt-token-123?retry=provider_failed",
    )
  })
})
