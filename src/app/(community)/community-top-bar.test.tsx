// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"

vi.mock("next/navigation", () => ({
  usePathname: () => "/u/alice",
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock("@/app/(storefront)/account/actions", () => ({
  signOut: vi.fn(),
}))

vi.mock("@/app/avatar", () => ({
  Avatar: () => <span data-testid="avatar" />,
}))

vi.mock("@/app/theme-toggle", () => ({
  ThemeToggle: ({ label }: { label: string }) => <button aria-label={label}>theme</button>,
}))

vi.mock("@/app/locale-switcher", () => ({
  LocaleSwitcher: () => <div data-testid="locale-switcher" />,
}))

vi.mock("./unread-badge", () => ({
  UnreadBadge: ({ initialCount }: { initialCount?: number }) =>
    initialCount && initialCount > 0 ? <span data-testid="unread-badge">{initialCount}</span> : null,
}))

import { CommunityTopBar } from "./community-top-bar"

afterEach(() => {
  cleanup()
  document.body.style.overflow = ""
})

describe("CommunityTopBar", () => {
  it("renders brand and store pill", () => {
    render(<CommunityTopBar locale="en" />)

    const storeLinks = screen.getAllByRole("link", { name: /Store/i })
    expect(storeLinks.some((l) => l.getAttribute("href") === "/top-up")).toBe(true)
  })

  it("shows sign-in link for guests", () => {
    render(<CommunityTopBar locale="en" />)
    expect(screen.getByRole("link", { name: /Sign in/i })).toBeTruthy()
  })

  it("shows bell and avatar menu for viewers", () => {
    render(
      <CommunityTopBar
        locale="en"
        viewer={{ handle: "alice", displayName: "Alice", avatarUrl: null }}
        unreadCount={2}
      />,
    )
    expect(screen.getByTestId("unread-badge")).toBeTruthy()
    expect(screen.getByRole("button", { name: /My profile/i })).toBeTruthy()
  })

  it("opens avatar menu and shows items", () => {
    render(
      <CommunityTopBar
        locale="en"
        viewer={{ handle: "alice", displayName: "Alice", avatarUrl: null }}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /My profile/i }))
    expect(screen.getByRole("menu")).not.toBeNull()
    expect(screen.getByRole("menuitem", { name: /My profile/i })).toBeTruthy()
    expect(screen.getByRole("menuitem", { name: /Account/i })).toBeTruthy()
    expect(screen.getByRole("menuitem", { name: /Store/i })).toBeTruthy()
  })

  it("closes avatar menu on Escape", () => {
    render(
      <CommunityTopBar
        locale="en"
        viewer={{ handle: "alice", displayName: "Alice", avatarUrl: null }}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /My profile/i }))
    expect(screen.getByRole("menu")).not.toBeNull()
    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByRole("menu")).toBeNull()
  })

  it("closes avatar menu on outside click", () => {
    render(
      <CommunityTopBar
        locale="en"
        viewer={{ handle: "alice", displayName: "Alice", avatarUrl: null }}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /My profile/i }))
    expect(screen.getByRole("menu")).not.toBeNull()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole("menu")).toBeNull()
  })
})
