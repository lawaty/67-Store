// @vitest-environment jsdom
/**
 * Verifies the notifications page: redirects guests to login, renders the list
 * with read/unread state and target links, and shows an empty state.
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
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  }),
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string, vars?: Record<string, string | number>) => {
    const messages: Record<string, string> = {
      "nav.notifications": "Notifications",
      "notifications.title": "Notifications",
      "notifications.empty": "No notifications yet.",
      "notifications.markAllRead": "Mark all as read",
      "notifications.unreadCount": `${vars?.count ?? 0} unread`,
      "notifications.read": "Read",
      "notifications.unread": "Unread",
      "notifications.type.NEW_FOLLOWER": "started following you",
      "notifications.type.COMMENT": "commented on your post",
      "notifications.type.REPLY": "replied to your comment",
      "notifications.type.COURSE_ENQUIRY": "new course enquiry",
      "notifications.type.ENQUIRY_ANSWERED": "your enquiry was answered",
      "notifications.actorSystem": "System",
      "notifications.viewTarget": "View",
      "notifications.error": "Something went wrong. Try again.",
    }
    return messages[key] ?? key
  },
}))

import { redirect } from "next/navigation"
import Page from "./page"

const notifications = [
  {
    id: "n1",
    type: "COMMENT",
    actorClientId: "client-actor",
    targetType: "POST",
    targetId: "post-1",
    readAt: null,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "n2",
    type: "ENQUIRY_ANSWERED",
    actorClientId: null,
    targetType: "ENQUIRY",
    targetId: "enq-1",
    readAt: "2026-12-02T10:00:00.000Z",
    createdAt: "2026-12-02T09:00:00.000Z",
  },
  {
    id: "n3",
    type: "COURSE_ENQUIRY",
    actorClientId: "client-2",
    targetType: "COURSE",
    targetId: "course-1",
    readAt: null,
    createdAt: "2026-12-03T09:00:00.000Z",
  },
  {
    id: "n4",
    type: "REPLY",
    actorClientId: "client-3",
    targetType: "COMMENT",
    targetId: "comment-1",
    readAt: null,
    createdAt: "2026-12-04T09:00:00.000Z",
  },
]

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("Notifications page", () => {
  it("redirects to login on 401", async () => {
    getMock.mockRejectedValue(new ApiError(401, "unauthorized"))

    await expect(Page()).rejects.toThrow("REDIRECT:/account/login?next=/notifications")
    expect(redirect).toHaveBeenCalledWith("/account/login?next=/notifications")
  })

  it("renders the notifications list with unread count, type, read state, and target link", async () => {
    getMock.mockImplementation((path: string) => {
      if (path === "/api/notifications") return Promise.resolve(notifications)
      if (path === "/api/notifications/unread-count") return Promise.resolve({ count: 1 })
      return Promise.reject(new Error(`unexpected path: ${path}`))
    })

    const ui = await Page()
    render(ui)

    expect(screen.getByRole("heading", { name: "Notifications" })).toBeTruthy()
    expect(screen.getByText("1 unread")).toBeTruthy()
    expect(screen.getByText("commented on your post")).toBeTruthy()
    expect(screen.getByText("your enquiry was answered")).toBeTruthy()
    expect(screen.getAllByText("Unread").length).toBeGreaterThan(0)
    expect(screen.getByText("Read")).toBeTruthy()

    const viewLinks = screen.getAllByRole("link", { name: "View" })
    expect(viewLinks).toHaveLength(1)
    expect(viewLinks[0].getAttribute("href")).toBe("/post/post-1")

    // COMMENT/PROFILE/COURSE targets carry no "View" link.
    expect(screen.queryByText("/courses/course-1")).toBeNull()

    expect(screen.getByRole("button", { name: "Mark all as read" })).toBeTruthy()
  })

  it("renders empty state when there are no notifications", async () => {
    getMock.mockImplementation((path: string) => {
      if (path === "/api/notifications") return Promise.resolve([])
      if (path === "/api/notifications/unread-count") return Promise.resolve({ count: 0 })
      return Promise.reject(new Error(`unexpected path: ${path}`))
    })

    const ui = await Page()
    render(ui)

    expect(screen.getByText("No notifications yet.")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Mark all as read" })).toBeNull()
  })
})
