// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, within } from "@testing-library/react"

let pathname = "/u/alice"
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock("./unread-badge", () => ({
  UnreadBadge: ({ initialCount }: { initialCount?: number }) =>
    initialCount && initialCount > 0 ? <span data-testid="unread-badge">{initialCount}</span> : null,
}))

import { AppSidebar } from "./app-sidebar"

afterEach(() => {
  cleanup()
  pathname = "/u/alice"
})

describe("AppSidebar", () => {
  it("renders primary links", () => {
    render(<AppSidebar locale="en" viewerHandle="alice" initialUnread={0} />)

    const nav = screen.getByRole("navigation", { name: "Community" })
    const links = within(nav).getAllByRole("link")
    expect(links.map((l) => [l.textContent?.trim(), l.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Notifications", "/notifications"],
      ["Coaching", "/coaching"],
      ["My profile", "/u/alice"],
    ])
  })

  it("shows unread badge for viewers", () => {
    render(<AppSidebar locale="en" viewerHandle="alice" initialUnread={3} />)
    expect(screen.getByTestId("unread-badge")).toBeTruthy()
  })

  it("hides unread badge for guests", () => {
    render(<AppSidebar locale="en" viewerHandle={null} initialUnread={0} />)
    expect(screen.queryByTestId("unread-badge")).toBeNull()
  })

  it("marks the active route based on pathname", () => {
    pathname = "/account"
    render(<AppSidebar locale="en" viewerHandle="alice" />)

    // My profile not active on /account; Home not active
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull()
  })

  it("marks home active only on the exact home route", () => {
    pathname = "/"
    render(<AppSidebar locale="en" viewerHandle="alice" />)

    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBe("page")
  })

  it("marks store active on nested top-up routes", () => {
    pathname = "/top-up/mlbb"
    render(<AppSidebar locale="en" viewerHandle="alice" />)

    expect(screen.getByRole("link", { name: "Store" }).getAttribute("aria-current")).toBe("page")
  })

  it("renders legal links at the bottom", () => {
    render(<AppSidebar locale="en" viewerHandle="alice" />)

    const legalNav = screen.getByRole("navigation", { name: "Policies" })
    const links = within(legalNav).getAllByRole("link")
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/terms",
      "/privacy",
      "/refund-policy",
      "/delivery",
      "/cookies",
      "/contact",
    ])
  })

  it("shows guest sign-in actions when no viewer", () => {
    render(<AppSidebar locale="en" viewerHandle={null} />)
    expect(screen.getByRole("link", { name: "Sign in" })).toBeTruthy()
  })
})
