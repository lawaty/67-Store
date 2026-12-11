// @vitest-environment jsdom
/**
 * Verifies the mark-all-read action posts to the API, refreshes on success,
 * and shows an error on failure.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

const refreshMock = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "notifications.markAllRead": "Mark all as read",
      "notifications.error": "Something went wrong. Try again.",
      "notifications.empty": "No notifications yet.",
    }
    return messages[key] ?? key
  },
}))

import { MarkAllReadButton } from "./mark-all-read"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe("MarkAllReadButton", () => {
  it("POSTs /api/notifications/read-all and refreshes on success", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ count: 2 }) })
    vi.stubGlobal("fetch", fetchMock)

    render(<MarkAllReadButton locale="en" />)

    const button = screen.getByRole("button", { name: "Mark all as read" })
    fireEvent.click(button)

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/notifications/read-all", { method: "POST" })
      expect(refreshMock).toHaveBeenCalled()
    })
  })

  it("shows an error on failure and does not refresh", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "unauthorized" }) })
    vi.stubGlobal("fetch", fetchMock)

    render(<MarkAllReadButton locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }))

    await waitFor(() => {
      expect(screen.getByText("Something went wrong. Try again.")).toBeTruthy()
    })
    expect(refreshMock).not.toHaveBeenCalled()
  })
})
