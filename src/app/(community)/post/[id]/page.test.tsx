// @vitest-environment jsdom
/**
 * Verifies the /post/[id] page renders post and comments, shows empty state, and
 * calls notFound on missing posts.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ApiError } from "@/frontend/api"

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
}))

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "postDetail.kicker": "Post",
      "postDetail.comments": "Comments",
    }
    return messages[key] ?? key
  },
}))

import { notFound } from "next/navigation"
import Page from "./page"

const post = {
  id: "p1",
  author: { handle: "alice", displayName: "Alice" },
  body: "Hello world",
  mediaUrl: null,
  createdAt: "2026-12-08T12:00:00.000Z",
  editedAt: null,
}

const comments = [
  {
    id: "c1",
    postId: "p1",
    author: { handle: "bob", displayName: "Bob" },
    body: "Nice post",
    createdAt: "2026-12-08T13:00:00.000Z",
  },
]

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("Post detail page /post/[id]", () => {
  it("renders post and comments", async () => {
    getMock.mockImplementation((path: string) => {
      if (path === "/api/content/posts/p1") return Promise.resolve(post)
      if (path === "/api/content/posts/p1/comments") return Promise.resolve(comments)
      return Promise.reject(new Error(`unexpected path: ${path}`))
    })

    const ui = await Page({ params: Promise.resolve({ id: "p1" }) })
    render(ui)

    expect(screen.getByText("Post detail")).toBeTruthy()
    expect(screen.getByText("@alice")).toBeTruthy()
    expect(screen.getByText("Hello world")).toBeTruthy()
    expect(screen.getByText("Comments")).toBeTruthy()
    expect(screen.getByText("@bob")).toBeTruthy()
    expect(screen.getByText("Nice post")).toBeTruthy()
  })

  it("renders empty comments state", async () => {
    getMock.mockImplementation((path: string) => {
      if (path === "/api/content/posts/p1") return Promise.resolve(post)
      if (path === "/api/content/posts/p1/comments") return Promise.resolve([])
      return Promise.reject(new Error(`unexpected path: ${path}`))
    })

    const ui = await Page({ params: Promise.resolve({ id: "p1" }) })
    render(ui)

    expect(screen.getByText("No comments yet.")).toBeTruthy()
  })

  it("calls notFound when post is missing (404)", async () => {
    getMock.mockRejectedValue(new ApiError(404, "not_found"))

    await expect(Page({ params: Promise.resolve({ id: "missing" }) })).rejects.toThrow("NOT_FOUND")
    expect(notFound).toHaveBeenCalled()
  })
})
