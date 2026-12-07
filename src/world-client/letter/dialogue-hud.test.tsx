// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { StorefrontProductDto } from "@/api/contracts"
import { DialogueHud } from "./dialogue-hud"

const product: StorefrontProductDto = {
  id: "p1",
  name: "86",
  price: { value: 12000, currency: "USD" },
  egp: { value: 600000, currency: "EGP" },
  coins: 1200,
  isDiamond: true,
  directPayAvailable: true,
  buyable: true,
  coinsBuyable: true,
  coinsGap: 0,
  fundingGapValue: 0,
  unavailableReason: null,
}

const profile = {
  id: "g1",
  userId: "123",
  serverId: "456",
  game: "mlbb",
  playerName: "Player",
  createdAt: null,
  preferred: false,
}

function json(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === "/api/checkout") return json({ ok: true, redirectUrl: "/checkout/fake/fake_custom_1" })
      if (url === "/api/payments/fake/fake_custom_1") {
        if (init?.method === "POST") return json({ ok: true, redirectUrl: "/order/t1" })
        return json({ amount: { value: 600000, currency: "EGP" }, provider: "CUSTOM", purpose: "order" })
      }
      return json({ ok: true, redirectUrl: "/order/t1" })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("DialogueHud", () => {
  it("walks from greeting through fake payment without navigating away", async () => {
    const onClose = vi.fn()
    render(
      <DialogueHud
        locale="en"
        products={[product]}
        profiles={[profile]}
        gateways={{ card: true, wallet: true, crypto: false, coins: true }}
        signedIn
        defaultProductId="p1"
        defaultMethod="custom"
        onClose={onClose}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /show me the diamonds/i }))
    fireEvent.click(screen.getByRole("button", { name: /86/i }))
    fireEvent.click(screen.getByRole("button", { name: /bank transfer/i }))
    fireEvent.click(screen.getByRole("button", { name: /continue/i }))
    fireEvent.click(screen.getByRole("checkbox"))
    fireEvent.click(screen.getByRole("button", { name: /deal/i }))

    await waitFor(() => expect(screen.getByRole("button", { name: /pay now/i })).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: /pay now/i }))

    await waitFor(() => expect(screen.getByText(/done and delivered/i)).toBeTruthy())
    expect(screen.getByText("t1")).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })
})
