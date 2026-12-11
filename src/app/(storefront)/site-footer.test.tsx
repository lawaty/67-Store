// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, within } from "@testing-library/react"

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}))
vi.mock("@/app/currency-switcher", () => ({ CurrencySwitcher: () => null }))
vi.mock("@/app/locale-switcher", () => ({ LocaleSwitcher: () => null }))
vi.mock("@/app/theme-toggle", () => ({ ThemeToggle: () => null }))

import { SiteFooter } from "./site-footer"
import { SiteHeader } from "./site-header"

afterEach(() => {
  cleanup()
})

describe("storefront chrome legal links", () => {
  it("renders the legal column with six links in order", () => {
    render(<SiteFooter locale="en" />)

    expect(screen.getByRole("heading", { level: 3, name: "Policies" })).not.toBeNull()

    const legalHeading = screen.getByRole("heading", { level: 3, name: "Policies" })
    const legalColumn = legalHeading.parentElement
    expect(legalColumn).not.toBeNull()

    const links = within(legalColumn!).getAllByRole("link")
    expect(links).toHaveLength(6)
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/terms",
      "/privacy",
      "/refund-policy",
      "/delivery",
      "/cookies",
      "/contact",
    ])
  })

  it("renders shop links to top-up and products and a community link", () => {
    render(<SiteFooter locale="en" />)

    const shopHeading = screen.getByRole("heading", { level: 3, name: "Shop" })
    const shopColumn = shopHeading.parentElement
    expect(shopColumn).not.toBeNull()

    const shopLinks = within(shopColumn!).getAllByRole("link")
    expect(shopLinks.map((link) => link.getAttribute("href"))).toEqual([
      "/top-up",
      "/products",
    ])

    const communityHeading = screen.getByRole("heading", { level: 3, name: "Community" })
    const communityColumn = communityHeading.parentElement
    expect(communityColumn).not.toBeNull()
    const communityLinks = within(communityColumn!).getAllByRole("link")
    expect(communityLinks.map((link) => link.getAttribute("href"))).toEqual(["/"])
    expect(communityLinks[0]?.textContent).toContain("Community")
  })

  it("renders header primary links: Community /, Store /top-up, Contact /contact", () => {
    render(<SiteHeader locale="en" method="custom" />)

    const communityLinks = screen.getAllByRole("link", { name: /Community/i })
    expect(communityLinks.some((link) => link.getAttribute("href") === "/")).toBe(true)

    const storeLinks = screen.getAllByRole("link", { name: /Store/i })
    expect(storeLinks.some((link) => link.getAttribute("href") === "/top-up")).toBe(true)

    const contactLinks = screen.getAllByRole("link", { name: /Contact us/i })
    expect(contactLinks.some((link) => link.getAttribute("href") === "/contact")).toBe(true)
  })
})
