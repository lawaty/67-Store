// @vitest-environment jsdom
/**
 * Verifies the public /u/[handle] profile page renders a visible profile and
 * delegates hidden/unknown handles to notFound().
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

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("Public profile page /u/[handle]", () => {
  it("renders visible profile name, handle, and bio", async () => {
    getMock.mockResolvedValue(profile)

    const ui = await Page({ params: Promise.resolve({ handle: "alice" }) })
    render(ui)

    expect(screen.getByText("Alice")).toBeTruthy()
    expect(screen.getByText(/@alice/)).toBeTruthy()
    expect(screen.getByText("Hello there")).toBeTruthy()
    expect(screen.getByText("mlbb")).toBeTruthy()
    expect(screen.getByText("gaming")).toBeTruthy()
    expect(getMock).toHaveBeenCalledWith("/api/profiles/alice")
  })

  it("calls notFound when profile is missing (hidden/unknown)", async () => {
    getMock.mockRejectedValue(new ApiError(404, "not_found"))

    await expect(
      Page({ params: Promise.resolve({ handle: "missing" }) }),
    ).rejects.toThrow("NOT_FOUND")
    expect(notFound).toHaveBeenCalled()
  })
})
