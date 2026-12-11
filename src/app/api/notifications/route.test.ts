import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const sessionFromRequestMock = vi.fn()
const listMock = vi.fn()
const unreadCountMock = vi.fn()
const markReadMock = vi.fn()
const markAllReadMock = vi.fn()

vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))
vi.mock("@/api/container", () => ({
  getNotificationsApi: () => ({
    list: (...args: unknown[]) => listMock(...args),
    unreadCount: (...args: unknown[]) => unreadCountMock(...args),
    markRead: (...args: unknown[]) => markReadMock(...args),
    markAllRead: (...args: unknown[]) => markAllReadMock(...args),
  }),
}))

const { GET } = await import("./route")
const { GET: GET_UNREAD } = await import("./unread-count/route")
const { POST: POST_READ } = await import("./[id]/read/route")
const { POST: POST_READ_ALL } = await import("./read-all/route")

function getList(url = "http://localhost/api/notifications"): Promise<Response> {
  return GET(new NextRequest(url))
}
function getUnread(): Promise<Response> {
  return GET_UNREAD(new NextRequest("http://localhost/api/notifications/unread-count"))
}
function postRead(id: string): Promise<Response> {
  return POST_READ(new NextRequest(`http://localhost/api/notifications/${id}/read`, { method: "POST" }), {
    params: Promise.resolve({ id }),
  })
}
function postReadAll(): Promise<Response> {
  return POST_READ_ALL(new NextRequest("http://localhost/api/notifications/read-all", { method: "POST" }))
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  listMock.mockResolvedValue([])
  unreadCountMock.mockResolvedValue(0)
  markReadMock.mockResolvedValue({ id: "n1" })
  markAllReadMock.mockResolvedValue(0)
})

describe("GET /api/notifications", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const response = await getList()
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(listMock).not.toHaveBeenCalled()
  })

  it("returns 200 with the notification list", async () => {
    const items = [
      {
        id: "n1",
        type: "NEW_FOLLOWER",
        actorClientId: "c2",
        targetType: "PROFILE",
        targetId: "c2",
        readAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]
    listMock.mockResolvedValue(items)

    const response = await getList()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(items)
    expect(listMock).toHaveBeenCalledWith("c1", undefined)
  })

  it("passes a valid limit", async () => {
    listMock.mockResolvedValue([])
    const response = await getList("http://localhost/api/notifications?limit=10")
    expect(response.status).toBe(200)
    expect(listMock).toHaveBeenCalledWith("c1", 10)
  })

  it("returns 400 for an invalid limit", async () => {
    const response = await getList("http://localhost/api/notifications?limit=0")
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
    expect(listMock).not.toHaveBeenCalled()
  })
})

describe("GET /api/notifications/unread-count", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const response = await getUnread()
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(unreadCountMock).not.toHaveBeenCalled()
  })

  it("returns 200 with the count", async () => {
    unreadCountMock.mockResolvedValue(3)
    const response = await getUnread()
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ count: 3 })
    expect(unreadCountMock).toHaveBeenCalledWith("c1")
  })
})

describe("POST /api/notifications/[id]/read", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const response = await postRead("n1")
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(markReadMock).not.toHaveBeenCalled()
  })

  it("returns 404 when the notification is not the caller's", async () => {
    markReadMock.mockResolvedValue(null)
    const response = await postRead("n-foreign")
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
    expect(markReadMock).toHaveBeenCalledWith("n-foreign", "c1")
  })

  it("returns 200 {} when marked read", async () => {
    markReadMock.mockResolvedValue({ id: "n1" })
    const response = await postRead("n1")
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({})
    expect(markReadMock).toHaveBeenCalledWith("n1", "c1")
  })
})

describe("POST /api/notifications/read-all", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const response = await postReadAll()
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(markAllReadMock).not.toHaveBeenCalled()
  })

  it("returns 200 with the updated count", async () => {
    markAllReadMock.mockResolvedValue(5)
    const response = await postReadAll()
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ count: 5 })
    expect(markAllReadMock).toHaveBeenCalledWith("c1")
  })
})
