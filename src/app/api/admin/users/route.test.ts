import { beforeEach, describe, expect, test, vi } from "vitest"

vi.mock("@/api/auth", () => ({ isAdminRequest: vi.fn() }))
vi.mock("@/api/container", () => ({ getContainer: vi.fn() }))
vi.mock("@/api/admin", () => ({ listUsers: vi.fn() }))

import { isAdminRequest } from "@/api/auth"
import { getContainer } from "@/api/container"
import { listUsers } from "@/api/admin"
import { GET } from "./route"

const mockedIsAdminRequest = vi.mocked(isAdminRequest)
const mockedGetContainer = vi.mocked(getContainer)
const mockedListUsers = vi.mocked(listUsers)

describe("GET /api/admin/users", () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  test("returns 401 when the request is not from an admin", async () => {
    mockedIsAdminRequest.mockReturnValue(false)
    const response = await GET(new Request("http://localhost/api/admin/users"))
    expect(response.status).toBe(401)
    expect(mockedListUsers).not.toHaveBeenCalled()
  })

  test("passes trimmed q through", async () => {
    const container = {} as never
    mockedIsAdminRequest.mockReturnValue(true)
    mockedGetContainer.mockReturnValue(container)
    mockedListUsers.mockResolvedValue({ rows: [], total: 0, skip: 0 })

    const response = await GET(new Request("http://localhost/api/admin/users?q=%20ali%20&page=2"))

    expect(response.status).toBe(200)
    expect(mockedListUsers).toHaveBeenCalledWith(container, 20, 20, "ali")
  })

  test("does not pass blank or absent q", async () => {
    const container = {} as never
    mockedIsAdminRequest.mockReturnValue(true)
    mockedGetContainer.mockReturnValue(container)
    mockedListUsers.mockResolvedValue({ rows: [], total: 0, skip: 0 })

    await GET(new Request("http://localhost/api/admin/users?q=%20%20%20"))
    expect(mockedListUsers).toHaveBeenLastCalledWith(container, 0, 20, undefined)

    await GET(new Request("http://localhost/api/admin/users"))
    expect(mockedListUsers).toHaveBeenLastCalledWith(container, 0, 20, undefined)
  })
})
