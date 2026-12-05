// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, refresh: nav.refresh }),
}))

import { CartCheckoutForm } from "./cart-checkout-form"

type Gateways = { card: boolean; wallet: boolean; crypto: boolean; coins: boolean }
type Profile = { id: string; game: string; userId: string; serverId: string; playerName?: string | null }

function renderForm(options?: {
  locale?: "en" | "ar"
  items?: { productId: string; quantity: number }[]
  profiles?: Profile[]
  signedIn?: boolean
  gateways?: Gateways
  defaultMethod?: "paymob" | "crypto" | "coins"
}) {
  return render(
    <CartCheckoutForm
      locale={options?.locale ?? "en"}
      items={options?.items ?? [{ productId: "p1", quantity: 2 }]}
      profiles={options?.profiles ?? []}
      signedIn={options?.signedIn ?? false}
      gateways={options?.gateways ?? { card: true, wallet: true, crypto: true, coins: true }}
      defaultMethod={options?.defaultMethod ?? "paymob"}
    />,
  )
}

function jsonResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function mockFetch(handler: (url: string, init?: RequestInit) => unknown) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    if (url.includes("/api/players/verify")) {
      return jsonResponse({ valid: true, name: "Hero" })
    }
    return handler(url, init) as any
  })
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

async function submitForm() {
  const form = document.getElementById("cart-checkout-form") as HTMLFormElement
  await act(async () => {
    fireEvent.submit(form)
  })
}

function quoteBody(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    quote: {
      currency: "USD",
      subtotalValue: 24000,
      discountValue: 1000,
      totalValue: 23000,
      orderCount: 2,
      items: [
        {
          productId: "p1",
          quantity: 2,
          unitPriceValue: 12000,
          discountValue: 1000,
          lineTotalValue: 23000,
          orderCount: 2,
        },
      ],
    },
    ...overrides,
  }
}

function createdBody(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    status: "created",
    checkoutId: "chk_1",
    receiptToken: "rcpt_1",
    orders: [{ id: "o1", number: "o1" }, { id: "o2", number: "o2" }],
    payment: { ok: true, redirectUrl: "/checkout/fake/ref" },
    ...overrides,
  }
}

async function fillPlayer(userId = "12345", serverId = "6789") {
  fireEvent.change(screen.getByLabelText("Player ID"), { target: { value: userId } })
  fireEvent.change(screen.getByLabelText("Zone/server"), { target: { value: serverId } })
  await screen.findByText(/Player verified/, {}, { timeout: 2000 })
}

function acceptTerms() {
  fireEvent.click(screen.getByRole("checkbox"))
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  nav.push.mockReset()
  nav.refresh.mockReset()
})

describe("CartCheckoutForm", () => {
  it("gets a quote and shows subtotal, discount, total and per-line totals using formatMinor", async () => {
    const fetchMock = mockFetch((url) => {
      if (url.includes("/api/players/verify")) return jsonResponse({ valid: true, name: "Hero" })
      return jsonResponse(quoteBody())
    })

    renderForm()
    await fillPlayer()
    acceptTerms()
    await submitForm()

    await waitFor(() => {
      const checkoutCalls = fetchMock.mock.calls.filter((c: any[]) => String(c[0]).includes("/api/checkout/cart"))
      expect(checkoutCalls.length).toBe(1)
    })
    await waitFor(() => expect(screen.queryByText("Checkout could not be completed. Please try again.")).toBeNull())
    await waitFor(() => expect(screen.getAllByText(/23\.00/).length).toBeGreaterThan(0))
    expect(screen.getAllByText(/24\.00/).length).toBeGreaterThan(0) // subtotal
    expect(screen.getAllByText(/-1\.00/).length).toBeGreaterThan(0) // discount

    const checkoutCalls = fetchMock.mock.calls.filter((c: any[]) => String(c[0]).includes("/api/checkout/cart"))
    expect(checkoutCalls.length).toBe(1)
    const [url, init] = checkoutCalls[0] as [string, RequestInit]
    expect(url).toBe("/api/checkout/cart")
    expect(init.method).toBe("POST")
    const sent = JSON.parse(String(init.body))
    expect(sent).toMatchObject({
      items: [{ productId: "p1", quantity: 2 }],
      method: "egp",
      userId: "12345",
      serverId: "6789",
      termsAccepted: true,
    })
    expect(sent.expectedTotalValue).toBeUndefined()
  })

  it("confirms after quote and redirects on created payment with redirectUrl", async () => {
    const calls: Array<{url:string, body:any}> = []
    const fetchMock = mockFetch((url, init) => {
      if (url === "/api/checkout/cart") {
        calls.push({ url, body: JSON.parse(String(init?.body ?? "{}")) })
        return calls.length === 1 ? jsonResponse(quoteBody()) : jsonResponse(createdBody())
      }
      return jsonResponse({})
    })
    const assign = vi.fn()
    vi.stubGlobal("location", { ...window.location, assign })

    renderForm()
    await fillPlayer()
    acceptTerms()
    await submitForm()
    await waitFor(() => expect(screen.getAllByText(/23\.00/).length).toBeGreaterThan(0))

    await submitForm()

    await waitFor(() => expect(assign).toHaveBeenCalledWith("/checkout/fake/ref"))
    const checkoutCalls = fetchMock.mock.calls.filter((c: any[]) => String(c[0]).includes("/api/checkout/cart"))
    const confirmBody = JSON.parse(String((checkoutCalls[1] as [string, RequestInit])[1].body))
    expect(confirmBody.expectedTotalValue).toBe(23000)
  })

  it("navigates to receipt for coins/paid result without redirectUrl", async () => {
    let cartCalls = 0
    const fetchMock = mockFetch((url) => {
      if (url === "/api/checkout/cart") {
        cartCalls++
        return cartCalls === 1
          ? jsonResponse(quoteBody({ quote: { currency: "USD", subtotalValue: 12000, discountValue: 0, totalValue: 12000, orderCount: 1, items: [{ productId: "p1", quantity: 2, unitPriceValue: 6000, discountValue: 0, lineTotalValue: 12000, orderCount: 1 }] } }))
          : jsonResponse(createdBody({ receiptToken: "rcpt_coins", payment: { ok: true, redirectUrl: "" } }))
      }
      return jsonResponse({})
    })
    const assign = vi.fn()
    vi.stubGlobal("location", { ...window.location, assign })

    renderForm({ signedIn: true, defaultMethod: "coins", profiles: [{ id: "prof1", game: "mlbb", userId: "111", serverId: "222", playerName: "Hero" }] })
    // signed-in with profile preselected
    acceptTerms()
    await submitForm()
    await waitFor(() => expect(screen.getAllByText(/12\.00/).length).toBeGreaterThan(0))

    await submitForm()
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/receipt/rcpt_coins"))
  })

  it("shows price_changed and requires a second explicit confirm with new total", async () => {
    const changed = {
      ok: true,
      status: "price_changed",
      quote: { currency: "USD", subtotalValue: 26000, discountValue: 0, totalValue: 26000, orderCount: 2, items: [{ productId: "p1", quantity: 2, unitPriceValue: 13000, discountValue: 0, lineTotalValue: 26000, orderCount: 2 }] },
    }
    let cartCalls = 0
    const fetchMock = mockFetch((url) => {
      if (url === "/api/checkout/cart") {
        cartCalls++
        if (cartCalls === 1) return jsonResponse(quoteBody())
        if (cartCalls === 2) return jsonResponse(changed, 409)
        return jsonResponse(createdBody({ payment: { ok: true, redirectUrl: "/checkout/fake/ref2" } }))
      }
      return jsonResponse({})
    })
    const assign = vi.fn()
    vi.stubGlobal("location", { ...window.location, assign })

    renderForm()
    await fillPlayer()
    acceptTerms()
    await submitForm()
    await waitFor(() => expect(screen.getAllByText(/23\.00/).length).toBeGreaterThan(0))

    await submitForm()

    await waitFor(() => expect(screen.getByText("The total changed. Review the new total before paying.")).toBeTruthy())
    expect(screen.getAllByText(/26\.00/).length).toBeGreaterThan(0)
    expect(assign).not.toHaveBeenCalled()
    // no automatic third request
    const checkoutCallsSoFar = fetchMock.mock.calls.filter((c: any[]) => String(c[0]).includes("/api/checkout/cart"))
    expect(checkoutCallsSoFar).toHaveLength(2)

    // second explicit confirm uses new total
    await submitForm()
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/checkout/fake/ref2"))
    const checkoutCalls = fetchMock.mock.calls.filter((c: any[]) => String(c[0]).includes("/api/checkout/cart"))
    const confirmBody = JSON.parse(String((checkoutCalls[2] as [string, RequestInit])[1].body))
    expect(confirmBody.expectedTotalValue).toBe(26000)
  })

  it("shows a readable failure and leaves checkout resumable when payment start fails", async () => {
    let cartCalls = 0
    const fetchMock = mockFetch((url) => {
      if (url === "/api/checkout/cart") {
        cartCalls++
        return cartCalls === 1
          ? jsonResponse(quoteBody())
          : jsonResponse(createdBody({ receiptToken: "rcpt_fail", payment: { ok: false, error: "provider_failed" } }))
      }
      return jsonResponse({})
    })
    const assign = vi.fn()
    vi.stubGlobal("location", { ...window.location, assign })

    renderForm()
    await fillPlayer()
    acceptTerms()
    await submitForm()
    await waitFor(() => expect(screen.getAllByText(/23\.00/).length).toBeGreaterThan(0))
    await submitForm()

    await waitFor(() => expect(screen.getByText("Payment could not be started. Your checkout is saved — you can retry from the receipt.")).toBeTruthy())
    const link = screen.getByRole("link", { name: "Go to receipt" })
    expect(link.getAttribute("href")).toBe("/receipt/rcpt_fail")
    expect(assign).not.toHaveBeenCalled()
  })

  it.each([
    ["game", "Mixed games in one checkout are not supported."],
    ["unavailable", "A product in your cart is unavailable."],
    ["quantity", "A product quantity is invalid."],
    ["promo-unknown", "Promo code was not found."],
    ["coverage", "This product is not available for direct payment right now."],
    ["terms", "You must accept the terms before checkout."],
    ["product", "A product in your cart is unavailable."],
    ["player", "Check the player ID and zone, then try again."],
    ["coins", "Not enough coins for this checkout."],
    ["login", "Sign in to continue with coins."],
    ["payment", "Payment could not be started. Please try again."],
  ])("maps %s error to readable copy", async (code, message) => {
    const fetchMock = mockFetch((url) => url === "/api/checkout/cart" ? jsonResponse({ error: code }, 409) : jsonResponse({}))

    renderForm()
    await fillPlayer()
    acceptTerms()
    await submitForm()

    await waitFor(() => expect(screen.getByText(message)).toBeTruthy())
  })

  it("renders guest player fields and submits guest payload", async () => {
    const fetchMock = mockFetch((url) => url === "/api/checkout/cart" ? jsonResponse(quoteBody()) : jsonResponse({ valid: true, name: "Hero" }))

    renderForm({ signedIn: false, profiles: [] })
    // no profile selector
    expect(screen.queryByLabelText("Saved profile")).toBeNull()
    await fillPlayer("999", "888")
    acceptTerms()
    await submitForm()

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body))
    expect(sent.profileId).toBe("")
    expect(sent.userId).toBe("999")
    expect(sent.serverId).toBe("888")
  })

  it("uses selected saved profile for signed-in user", async () => {
    const fetchMock = mockFetch((url) => url === "/api/checkout/cart" ? jsonResponse(quoteBody()) : jsonResponse({ valid: true, name: "Hero" }))

    renderForm({
      signedIn: true,
      profiles: [{ id: "prof_1", game: "mlbb", userId: "111", serverId: "222", playerName: "Hero" }],
    })
    // profile selector exists and defaults to first profile
    expect(screen.getByLabelText("Player profile")).toBeTruthy()
    acceptTerms()
    await submitForm()

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body))
    expect(sent.profileId).toBe("prof_1")
  })

  it("disables submit while a request is in flight and does not submit twice", async () => {
    let resolveFetch!: (value: unknown) => void
    const fetchMock = mockFetch((url) => {
      if (url.includes("/api/players/verify")) return jsonResponse({ valid: true, name: "Hero" })
      return new Promise((resolve) => { resolveFetch = resolve }) as any
    })

    renderForm()
    await fillPlayer()
    acceptTerms()
    const form = document.getElementById("cart-checkout-form") as HTMLFormElement
    await act(async () => {
      fireEvent.submit(form)
    })

    await waitFor(() => {
      const checkoutCalls = fetchMock.mock.calls.filter((c: any[]) => String(c[0]).includes("/api/checkout/cart"))
      expect(checkoutCalls).toHaveLength(1)
    })
    // second submit while pending is ignored by component guard
    await act(async () => {
      fireEvent.submit(form)
    })
    const checkoutCalls = fetchMock.mock.calls.filter((c: any[]) => String(c[0]).includes("/api/checkout/cart"))
    expect(checkoutCalls).toHaveLength(1)
    expect((screen.getByRole("button", { name: "Review order" }) as HTMLButtonElement).disabled).toBe(true)

    await act(async () => {
      resolveFetch(jsonResponse(quoteBody()))
    })
    await waitFor(() => expect(screen.getAllByText(/23\.00/).length).toBeGreaterThan(0))
  })
})
