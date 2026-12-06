// @vitest-environment jsdom
/**
 * Covers the sidebar navigator's active-state derivation from the pathname
 * and the ?tab= search param, and its link targets.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

const { pathname, searchParams } = vi.hoisted(() => ({
  pathname: vi.fn<(path?: string) => string>(),
  searchParams: vi.fn<(query?: string) => string>(),
}))

vi.mock("next/navigation", () => ({
  usePathname: () => pathname(),
  useSearchParams: () => new URLSearchParams(searchParams()),
}))

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

import { AccountNav } from "./account-nav"

afterEach(() => {
  cleanup()
})

function renderNav(path: string, query = "") {
  pathname.mockReturnValue(path)
  searchParams.mockReturnValue(query)
  return render(<AccountNav locale="en" />)
}

describe("AccountNav", () => {
  it("renders the three items in the order Overview, Store coins, Profiles", () => {
    renderNav("/account")
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Overview",
      "Store coins",
      "Profiles",
    ])
  })

  it("marks Overview active on /account", () => {
    renderNav("/account")
    expect(screen.getByRole("link", { name: /overview/i }).getAttribute("aria-current")).toBe("page")
    expect(screen.getByRole("link", { name: /store coins/i }).getAttribute("aria-current")).toBeNull()
    expect(screen.getByRole("link", { name: /profiles/i }).getAttribute("aria-current")).toBeNull()
  })

  it("marks Store coins active for ?tab=wallet", () => {
    renderNav("/account", "tab=wallet")
    expect(screen.getByRole("link", { name: /store coins/i }).getAttribute("aria-current")).toBe("page")
    expect(screen.getByRole("link", { name: /overview/i }).getAttribute("aria-current")).toBeNull()
    expect(screen.getByRole("link", { name: /profiles/i }).getAttribute("aria-current")).toBeNull()
  })

  it("marks Profiles active on /account/profiles", () => {
    renderNav("/account/profiles")
    expect(screen.getByRole("link", { name: /profiles/i }).getAttribute("aria-current")).toBe("page")
    expect(screen.getByRole("link", { name: /overview/i }).getAttribute("aria-current")).toBeNull()
    expect(screen.getByRole("link", { name: /store coins/i }).getAttribute("aria-current")).toBeNull()
  })
})
