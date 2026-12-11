// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ReactionButton } from "./reaction-button"

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("ReactionButton", () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
      writable: true,
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("toggles post reaction and updates aria-pressed", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "r1", postId: "p1" }, 200))
    render(<ReactionButton postId="p1" locale="en" />)

    const btn = screen.getByRole("button", { name: /Gem/i })
    expect(btn.getAttribute("aria-pressed")).toBe("false")

    fireEvent.click(btn)

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/content/posts/p1/reactions")
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "POST" })

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Gem/i }).getAttribute("aria-pressed")).toBe("true")
    })
  })

  it("flips to reacted on 409", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "already" }, 409))
    render(<ReactionButton postId="p1" locale="en" />)

    const btn = screen.getByRole("button", { name: /Gem/i })
    fireEvent.click(btn)

    await waitFor(() => {
      expect(btn.getAttribute("aria-pressed")).toBe("true")
    })
  })

  it("uses comment endpoint for comments", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "r1", commentId: "c1" }, 200))
    render(<ReactionButton commentId="c1" locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: /Gem/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/content/comments/c1/reactions")
  })

  it("applies pop animation class", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "r1", postId: "p1" }, 200))
    render(<ReactionButton postId="p1" locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: /Gem/i }))

    await waitFor(() => {
      const btn = screen.getByRole("button", { name: /Gem/i })
      expect(btn.className).toContain("pop")
    })
  })
})
