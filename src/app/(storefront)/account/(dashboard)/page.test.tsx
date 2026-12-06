// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, within } from "@testing-library/react"
import type { AccountDto } from "@/api/contracts/account"

const { accountFixture } = vi.hoisted(() => ({
  accountFixture: {
    wallet: { coinBalance: 250 },
    entries: [
      { id: "e1", amount: 100, reason: "topup", createdAt: "2026-10-01T00:00:00Z" },
      { id: "e2", amount: -20, reason: "order", createdAt: "2026-10-02T00:00:00Z" },
    ],
    orders: [
      {
        id: "o1",
        token: "ordertoken1",
        status: "PAID",
        productName: "86 Diamonds",
        price: { value: 500, currency: "EGP" },
        createdAt: "2026-10-03T00:00:00Z",
        userId: "111",
        serverId: "2222",
        playerName: "Player One",
      },
      {
        id: "o2",
        token: "ordertoken2",
        status: "CREATED",
        productName: "172 Diamonds",
        price: { value: 900, currency: "EGP" },
        createdAt: null,
        userId: "333",
        serverId: "4444",
        playerName: null,
      },
    ],
    profiles: [
      {
        id: "p1",
        userId: "111",
        serverId: "2222",
        game: "mlbb",
        playerName: "Player One",
        createdAt: "2026-09-01T00:00:00Z",
        preferred: true,
      },
      {
        id: "p2",
        userId: "555",
        serverId: "6666",
        game: "mlbb",
        playerName: null,
        createdAt: null,
        preferred: false,
      },
    ],
    levels: {
      volume30d: 400,
      current: { key: "silver", title: "Silver", icon: "sparkles", color: "sky", coins: 200, percent: 300 },
      next: { key: "gold", title: "Gold", icon: "sparkles", color: "gold", coins: 600, percent: 200 },
      toNext: 200,
      percent: 50,
      effectiveMarginPercent: 300,
      levels: [
        { key: "silver", title: "Silver", icon: "sparkles", color: "sky", coins: 200, percent: 300 },
        { key: "gold", title: "Gold", icon: "sparkles", color: "gold", coins: 600, percent: 200 },
      ],
      earnedBadges: [
        { levelKey: "silver", title: "Silver", icon: "sparkles", color: "sky", coins: 200, earnedAt: "2026-08-01T00:00:00Z" },
      ],
    },
    identity: { username: "player", email: "player@example.com", avatar: null },
    achievements: [
      { key: "silver", source: "level", title: "Silver", description: "", icon: "sparkles", color: "sky", count: 1, target: 200, earned: true },
      { key: "gold", source: "level", title: "Gold", description: "", icon: "sparkles", color: "gold", count: 0, target: 600, earned: false },
    ],
    fundingAvailable: true,
  } satisfies AccountDto,
}))

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("@/i18n/server", () => ({
  getLocale: vi.fn().mockResolvedValue("en"),
}))

vi.mock("@/frontend/account", () => ({
  getAccount: vi.fn().mockResolvedValue(accountFixture),
}))

import AccountPage from "./page"

afterEach(() => {
  cleanup()
})

async function renderPage(tab?: string, funded?: string) {
  const searchParams = Promise.resolve({ tab, funded })
  return render(await AccountPage({ searchParams }))
}

describe("AccountPage", () => {
  it("renders the overview by default with editable avatar, level summary, and order history", async () => {
    const { container } = await renderPage()

    expect(screen.getByRole("button", { name: "Edit profile" })).not.toBeNull()
    expect(screen.getByText("Current level")).not.toBeNull()
    expect(screen.getByRole("heading", { level: 2, name: "Order history" })).not.toBeNull()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("player")
    expect(screen.getAllByText("player@example.com").length).toBeGreaterThan(0)

    const orderLinks = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .filter((href): href is string => href?.startsWith("/order/") ?? false)
    expect(orderLinks).toEqual(
      expect.arrayContaining(["/order/ordertoken1", "/order/ordertoken2"]),
    )
    expect(screen.getAllByText("Player One").length).toBeGreaterThan(0)
    expect(screen.getAllByText("333 · 4444").length).toBeGreaterThan(0)

    expect(container.querySelector(".account-rail")).toBeNull()
    expect(container.querySelector(".account-body")).toBeNull()
    expect(container.querySelector("nav.segmented")).toBeNull()
    expect(screen.queryByRole("navigation")).toBeNull()
    expect(screen.queryByRole("button", { name: /sign out/i })).toBeNull()
  })

  it("renders the wallet tab with balance, entries, and fund trigger", async () => {
    await renderPage("wallet")

    const heading = screen.getByRole("heading", { level: 1 })
    expect(heading.textContent?.toLowerCase()).toContain("store coins")
    expect(screen.getAllByText("250").length).toBeGreaterThan(0)
    expect(screen.getAllByText("topup").length).toBeGreaterThan(0)
    expect(screen.getAllByText("order").length).toBeGreaterThan(0)
    expect(screen.getByRole("button", { name: /buy store coins/i })).not.toBeNull()
  })

  it("renders the funded toast when ?funded=1", async () => {
    const { container } = await renderPage("wallet", "1")
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Store coins added to your store credit")
  })
})
