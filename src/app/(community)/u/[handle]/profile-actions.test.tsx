// @vitest-environment jsdom
/**
 * Verifies profile social action buttons render, call the graph endpoints, and
 * toggle their local state.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { ProfileActions } from "./profile-actions"

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "profile.actions.follow": "Follow",
      "profile.actions.unfollow": "Unfollow",
      "profile.actions.block": "Block",
      "profile.actions.unblock": "Unblock",
      "profile.actions.mute": "Mute",
      "profile.actions.unmute": "Unmute",
      "profile.actions.report": "Report",
      "profile.actions.blockConfirmTitle": "Block @{handle}?",
      "profile.actions.blockConfirmBody": "You won't see their posts.",
      "profile.actions.blockConfirm": "Block",
      "profile.actions.cancel": "Cancel",
      "profile.actions.muted": "Muted @{handle}",
      "profile.actions.unmuted": "Unmuted @{handle}",
      "profile.actions.blocked": "Blocked @{handle}",
      "profile.actions.unblocked": "Unblocked @{handle}",
      "profile.actions.followed": "Following @{handle}",
      "profile.actions.unfollowed": "Unfollowed @{handle}",
      "profile.actions.error": "Something went wrong. Try again.",
      "report.title": "Report content",
    }
    return messages[key] ?? key
  },
}))

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("ProfileActions", () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("renders nothing when isSelf", () => {
    const { container } = render(<ProfileActions targetHandle="alice" isSelf locale="en" />)
    expect(container.firstChild).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("renders follow, block, and mute buttons", () => {
    fetchMock.mockResolvedValue(jsonResponse({}))
    render(<ProfileActions targetHandle="bob" isSelf={false} locale="en" />)

    expect(screen.getByRole("button", { name: "Follow" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Block" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Mute" })).toBeTruthy()
  })

  it("calls follow endpoint and toggles label to Unfollow", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ created: true }))
    render(<ProfileActions targetHandle="bob" isSelf={false} initiallyFollowing={false} locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: "Follow" }))

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Unfollow" })).toBeTruthy()
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/graph/follow")
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ targetHandle: "bob" }),
    })
  })

  it("calls unfollow endpoint when initially following and toggles label", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))
    render(<ProfileActions targetHandle="bob" isSelf={false} initiallyFollowing locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: "Unfollow" }))

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Follow" })).toBeTruthy()
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/graph/unfollow")
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({ targetHandle: "bob" }),
    })
  })

  it("calls block endpoint after confirmation", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))
    render(<ProfileActions targetHandle="bob" isSelf={false} locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: "Block" }))
    const confirmButtons = screen.getAllByRole("button", { name: "Block" })
    fireEvent.click(confirmButtons[confirmButtons.length - 1])

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled()
    })

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/graph/block")
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({ targetHandle: "bob" }),
    })
  })

  it("calls mute endpoint", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))
    render(<ProfileActions targetHandle="bob" isSelf={false} locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: "Mute" }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled()
    })

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/graph/mute")
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({ targetHandle: "bob" }),
    })
  })
})
