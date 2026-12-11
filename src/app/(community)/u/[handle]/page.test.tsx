// @vitest-environment jsdom
/**
 * Verifies the public /u/[handle] profile page renders a visible profile,
 * wall posts, and follower/following count links to sub-pages (no inline lists).
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { ProfileDto } from "@/api/contracts/profiles"

const getMock = vi.fn()

vi.mock("@/frontend/server", () => ({
  serverApi: async () => ({
    get: (...args: unknown[]) => getMock(...args),
  }),
}))

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND")
  }),
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "nav.profile": "Profile",
      "profile.stats.posts": "Posts",
      "profile.noPosts": "No posts yet.",
      "profile.stats.followers": "Followers",
      "profile.stats.following": "Following",
      "profile.actions.follow": "Follow",
      "profile.actions.unfollow": "Unfollow",
      "profile.actions.block": "Block",
      "profile.actions.unblock": "Unblock",
      "profile.actions.mute": "Mute",
      "profile.actions.unmute": "Unmute",
    }
    return messages[key] ?? key
  },
}))

import { ApiError } from "@/frontend/api"
import { notFound } from "next/navigation"
import Page from "./page"

const profile: ProfileDto = {
  handle: "alice",
  displayName: "Alice",
  bio: "Hello there",
  avatarUrl: null,
  interests: ["mlbb", "gaming"],
  status: "VISIBLE",
}

const viewer: ProfileDto = {
  handle: "viewer",
  displayName: "Viewer",
  bio: null,
  avatarUrl: null,
  interests: [],
  status: "VISIBLE",
}

const followers = [
  { handle: "bob", displayName: "Bob" },
  { handle: "cara", displayName: "Cara" },
]
const following = [{ handle: "dave", displayName: "Dave" }]
const wall = {
  posts: [
    {
      id: "p1",
      author: { handle: "alice", displayName: "Alice" },
      body: "First post",
      mediaUrl: "https://example.com/pic.png",
      createdAt: "2026-12-01T10:00:00.000Z",
      editedAt: null,
    },
  ],
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("Public profile page /u/[handle]", () => {
  it("renders profile, wall posts, and follower/following counts linking to sub-pages", async () => {
    getMock.mockImplementation((path: string) => {
      if (path === "/api/profiles/alice") return Promise.resolve(profile)
      if (path === "/api/profile") return Promise.resolve(viewer)
      if (path === "/api/graph/followers?handle=alice") return Promise.resolve(followers)
      if (path === "/api/graph/following?handle=alice") return Promise.resolve(following)
      if (path === "/api/profiles/alice/posts") return Promise.resolve(wall)
      return Promise.reject(new Error(`unexpected path: ${path}`))
    })

    const ui = await Page({ params: Promise.resolve({ handle: "alice" }) })
    render(ui)

    expect(screen.getByRole("heading", { name: "Alice" })).toBeTruthy()
    expect(screen.getAllByText(/@alice/).length).toBeGreaterThan(0)
    expect(screen.getByText("Hello there")).toBeTruthy()
    expect(screen.getByText("mlbb")).toBeTruthy()
    expect(screen.getByText("gaming")).toBeTruthy()

    // social actions shown for other user's profile
    expect(screen.getByRole("button", { name: "Follow" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Block" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Mute" })).toBeTruthy()

    // wall posts render
    expect(screen.getByRole("heading", { name: "Posts" })).toBeTruthy()
    expect(screen.getByText("First post")).toBeTruthy()
    expect(screen.getByRole("img", { name: "Post media" }).getAttribute("src")).toBe(
      "https://example.com/pic.png",
    )

    // counts link to sub-pages (no inline lists)
    const followersLink = screen.getByRole("link", { name: /2\s*Followers/ })
    expect(followersLink.getAttribute("href")).toBe("/u/alice/followers")
    const followingLink = screen.getByRole("link", { name: /1\s*Following/ })
    expect(followingLink.getAttribute("href")).toBe("/u/alice/following")
    expect(screen.queryByRole("link", { name: /^Bob$/ })).toBeNull()
    expect(screen.queryByRole("link", { name: /^Dave$/ })).toBeNull()
    expect(screen.queryByText("@bob")).toBeNull()

    expect(getMock).toHaveBeenCalledWith("/api/profiles/alice")
    expect(getMock).toHaveBeenCalledWith("/api/profile")
    expect(getMock).toHaveBeenCalledWith("/api/graph/followers?handle=alice")
    expect(getMock).toHaveBeenCalledWith("/api/graph/following?handle=alice")
    expect(getMock).toHaveBeenCalledWith("/api/profiles/alice/posts")
  })

  it("renders wall empty state when profile has no posts", async () => {
    getMock.mockImplementation((path: string) => {
      if (path === "/api/profiles/alice") return Promise.resolve(profile)
      if (path === "/api/profile") return Promise.resolve(viewer)
      if (path.startsWith("/api/graph/followers?")) return Promise.resolve([])
      if (path.startsWith("/api/graph/following?")) return Promise.resolve([])
      if (path === "/api/profiles/alice/posts") return Promise.resolve({ posts: [] })
      return Promise.reject(new Error(`unexpected path: ${path}`))
    })

    const ui = await Page({ params: Promise.resolve({ handle: "alice" }) })
    render(ui)

    expect(screen.getByText("No posts yet.")).toBeTruthy()
    // count links still present
    expect(screen.getByRole("link", { name: /0\s*Followers/ }).getAttribute("href")).toBe(
      "/u/alice/followers",
    )
    expect(screen.getByRole("link", { name: /0\s*Following/ }).getAttribute("href")).toBe(
      "/u/alice/following",
    )
  })

  it("treats unauthenticated viewer as not self and shows actions", async () => {
    getMock.mockImplementation((path: string) => {
      if (path === "/api/profiles/alice") return Promise.resolve(profile)
      if (path === "/api/profile") return Promise.reject(new ApiError(401, "unauthorized"))
      if (path.startsWith("/api/graph/followers?")) return Promise.resolve([])
      if (path.startsWith("/api/graph/following?")) return Promise.resolve([])
      if (path === "/api/profiles/alice/posts") return Promise.resolve({ posts: [] })
      return Promise.reject(new Error(`unexpected path: ${path}`))
    })

    const ui = await Page({ params: Promise.resolve({ handle: "alice" }) })
    render(ui)

    expect(screen.getByRole("button", { name: "Follow" })).toBeTruthy()
  })

  it("hides social actions when viewing own profile", async () => {
    getMock.mockImplementation((path: string) => {
      if (path === "/api/profiles/alice") return Promise.resolve(profile)
      if (path === "/api/profile") return Promise.resolve({ ...viewer, handle: "alice" })
      if (path.startsWith("/api/graph/followers?")) return Promise.resolve([])
      if (path.startsWith("/api/graph/following?")) return Promise.resolve([])
      if (path === "/api/profiles/alice/posts") return Promise.resolve({ posts: [] })
      return Promise.reject(new Error(`unexpected path: ${path}`))
    })

    const ui = await Page({ params: Promise.resolve({ handle: "alice" }) })
    render(ui)

    expect(screen.queryByRole("button", { name: "Follow" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Block" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Mute" })).toBeNull()
  })

  it("calls notFound when profile is missing (hidden/unknown)", async () => {
    getMock.mockRejectedValue(new ApiError(404, "not_found"))

    await expect(
      Page({ params: Promise.resolve({ handle: "missing" }) }),
    ).rejects.toThrow("NOT_FOUND")
    expect(notFound).toHaveBeenCalled()
  })
})
