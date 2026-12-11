// @vitest-environment jsdom
/**
 * Verifies the community home page: signed-in feed renders posts and scope
 * links, and 401 renders the guest landing.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

const getMock = vi.fn()

vi.mock("@/frontend/server", () => ({
  serverApi: async () => ({
    get: (...args: unknown[]) => getMock(...args),
  }),
}))

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  }),
}))

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "landing.eyebrow": "Community",
      "landing.title": "A community for players, in one place.",
      "landing.description": "Follow players, share your moments, and jump into the shop when you need diamonds or digital items.",
      "landing.signIn": "Sign in",
      "landing.register": "Create account",
      "landing.browseShop": "Browse the shop",
      "feed.kicker": "Community",
      "feed.title": "The Arena",
      "feed.subtitle": "What players are sharing right now.",
      "feed.scopeFollowing": "Following",
      "feed.scopeAll": "All",
      "feed.emptyFollowingTitle": "Your arena is quiet — for now.",
      "feed.emptyFollowingHint": "Follow players from their profiles and their posts show up here.",
      "feed.emptyAllTitle": "No posts yet. Be the first to share a moment.",
    }
    return messages[key] ?? key
  },
}))

import { ApiError } from "@/frontend/api"
import { redirect } from "next/navigation"
import Page from "./page"

const feed = {
  posts: [
    {
      id: "p1",
      author: { handle: "alice", displayName: "Alice" },
      body: "Hello world",
      mediaUrl: "https://example.com/pic.png",
      createdAt: "2026-12-01T10:00:00.000Z",
      editedAt: null,
    },
    {
      id: "p2",
      author: { handle: "bob", displayName: "Bob" },
      body: "Second post",
      mediaUrl: null,
      createdAt: "2026-12-02T12:00:00.000Z",
      editedAt: null,
    },
  ],
}

const profile = {
  handle: "alice",
  displayName: "Alice",
  bio: "hi",
  avatarUrl: null,
  interests: ["mlbb"],
  status: "VISIBLE",
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("Community home page", () => {
  it("renders scope tabs as links to /?scope=...", async () => {
    getMock.mockImplementation((url: string) => (url === "/api/profile" ? profile : feed))
    const ui = await Page({ searchParams: Promise.resolve({}) })
    render(ui)

    const following = screen.getByRole("link", { name: "Following" })
    const all = screen.getByRole("link", { name: "All" })
    expect(following.getAttribute("href")).toBe("/?scope=following")
    expect(all.getAttribute("href")).toBe("/?scope=all")
  })

  it("renders posts with author link, body, image, and createdAt", async () => {
    getMock.mockImplementation((url: string) => (url === "/api/profile" ? profile : feed))
    const ui = await Page({ searchParams: Promise.resolve({ scope: "all" }) })
    render(ui)

    expect(getMock).toHaveBeenCalledWith("/api/content/feed?scope=all")

    const authorLink = screen.getByRole("link", { name: /Alice/ })
    expect(authorLink.getAttribute("href")).toBe("/u/alice")
    expect(screen.getByText("Hello world")).toBeTruthy()
    expect(screen.getByText("Second post")).toBeTruthy()
    expect(screen.getByRole("link", { name: /Bob/ }).getAttribute("href")).toBe("/u/bob")

    const img = screen.getByRole("img", { name: "Post media" })
    expect(img.getAttribute("src")).toBe("https://example.com/pic.png")

    expect(screen.getByText(/2026-12-01/)).toBeTruthy()
  })

  it("defaults to following scope when scope is missing", async () => {
    getMock.mockImplementation((url: string) => (url === "/api/profile" ? profile : { posts: [] }))
    const ui = await Page({ searchParams: Promise.resolve({}) })
    render(ui)

    expect(getMock).toHaveBeenCalledWith("/api/content/feed?scope=following")
  })

  it("renders empty state for following scope", async () => {
    getMock.mockImplementation((url: string) => (url === "/api/profile" ? profile : { posts: [] }))
    const ui = await Page({ searchParams: Promise.resolve({ scope: "following" }) })
    render(ui)

    expect(screen.getByText("Your arena is quiet — for now.")).toBeTruthy()
    expect(screen.getByText("Follow players from their profiles and their posts show up here.")).toBeTruthy()
  })

  it("renders empty state for all scope", async () => {
    getMock.mockImplementation((url: string) => (url === "/api/profile" ? profile : { posts: [] }))
    const ui = await Page({ searchParams: Promise.resolve({ scope: "all" }) })
    render(ui)

    expect(screen.getByText("No posts yet. Be the first to share a moment.")).toBeTruthy()
  })

  it("renders the guest landing (not a redirect) on 401", async () => {
    getMock.mockRejectedValue(new ApiError(401, "unauthorized"))

    const ui = await Page({ searchParams: Promise.resolve({ scope: "following" }) })
    render(ui)

    expect(screen.getByRole("heading", { name: "A community for players, in one place." })).toBeTruthy()
    expect(screen.getByText("Follow players, share your moments, and jump into the shop when you need diamonds or digital items.")).toBeTruthy()
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe(
      "/account/login?next=/",
    )
    expect(screen.getByRole("link", { name: "Create account" }).getAttribute("href")).toBe(
      "/account/register",
    )
    expect(screen.getByRole("link", { name: "Browse the shop" }).getAttribute("href")).toBe(
      "/top-up",
    )
    expect(redirect).not.toHaveBeenCalled()
  })
})
