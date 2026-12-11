// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

let pathname = "/"
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
}))

vi.mock("./unread-badge", () => ({
  UnreadBadge: ({ initialCount }: { initialCount?: number }) =>
    initialCount && initialCount > 0 ? <span data-testid="unread-badge">{initialCount}</span> : null,
}))

import { BottomNav } from "./bottom-nav"

afterEach(() => {
  cleanup()
  pathname = "/"
})

describe("BottomNav", () => {
  it("renders viewer links", () => {
    render(<BottomNav locale="en" viewerHandle="alice" initialUnread={2} />)

    const links = screen.getAllByRole("link")
    const hrefs = links.map((l) => l.getAttribute("href"))
    expect(hrefs).toContain("/")
    expect(hrefs).toContain("/coaching")
    expect(hrefs).toContain("/notifications")
    expect(hrefs).toContain("/u/alice")
  })

  it("renders guest links", () => {
    render(<BottomNav locale="en" viewerHandle={null} initialUnread={0} />)

    const links = screen.getAllByRole("link")
    const hrefs = links.map((l) => l.getAttribute("href"))
    expect(hrefs).toContain("/account/login?next=/notifications")
    expect(hrefs).toContain("/account/login?next=/")
  })

  it("marks active tab based on pathname", () => {
    pathname = "/coaching"
    render(<BottomNav locale="en" viewerHandle="alice" />)

    const coaching = screen.getByRole("link", { name: /Coaching/i })
    expect(coaching.getAttribute("aria-current")).toBe("page")
    const home = screen.getByRole("link", { name: /Home/i })
    expect(home.getAttribute("aria-current")).toBeNull()
  })

  it("shows badge only when unread present", () => {
    const { unmount } = render(<BottomNav locale="en" viewerHandle="alice" initialUnread={3} />)
    expect(screen.getByTestId("unread-badge")).toBeTruthy()
    expect(screen.getByTestId("unread-badge").textContent).toBe("3")
    unmount()

    render(<BottomNav locale="en" viewerHandle="alice" initialUnread={0} />)
    expect(screen.queryByTestId("unread-badge")).toBeNull()
  })
})
