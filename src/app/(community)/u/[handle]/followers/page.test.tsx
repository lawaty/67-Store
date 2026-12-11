// @vitest-environment jsdom
/**
 * Verifies the public /u/[handle]/followers page renders a list, empty state,
 * and notFound() for an unknown/hidden profile.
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
      "profile.followers": "Followers",
      "profile.noFollowers": "No followers yet.",
    }
    return messages[key] ?? key
  },
}))

import { ApiError } from "@/frontend/api"
import { notFound } from "next/navigation"
import Page from "./page"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("Followers page /u/[handle]/followers", () => {
  it("renders followers list with profile links", async () => {
    getMock.mockResolvedValue([
      { handle: "bob", displayName: "Bob" },
      { handle: "cara", displayName: "Cara" },
    ])

    const ui = await Page({ params: Promise.resolve({ handle: "alice" }) })
    render(ui)

    expect(screen.getByRole("heading", { name: "Followers" })).toBeTruthy()
    expect(screen.getByRole("link", { name: /Bob/ }).getAttribute("href")).toBe("/u/bob")
    expect(screen.getByRole("link", { name: /Cara/ }).getAttribute("href")).toBe("/u/cara")
    expect(screen.getByText("@bob")).toBeTruthy()
    expect(screen.getByText("@cara")).toBeTruthy()
    expect(getMock).toHaveBeenCalledWith("/api/graph/followers?handle=alice")
  })

  it("renders empty state when there are no followers", async () => {
    getMock.mockResolvedValue([])

    const ui = await Page({ params: Promise.resolve({ handle: "alice" }) })
    render(ui)

    expect(screen.getByText("No followers yet.")).toBeTruthy()
  })

  it("calls notFound when the graph endpoint returns 404", async () => {
    getMock.mockRejectedValue(new ApiError(404, "not_found"))

    await expect(Page({ params: Promise.resolve({ handle: "missing" }) })).rejects.toThrow(
      "NOT_FOUND",
    )
    expect(notFound).toHaveBeenCalled()
  })
})
