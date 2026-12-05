import { beforeEach, describe, expect, it, vi } from "vitest"
import { GET } from "./route"

const searchOrders = vi.fn<(container: unknown, query: unknown) => Promise<{ rows: never[]; total: number; skip: number }>>(
  async () => ({ rows: [], total: 0, skip: 0 }),
)
vi.mock("@/api/admin", () => ({ searchOrders: (...args: unknown[]) => searchOrders(...(args as [unknown, unknown])) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: () => true }))
vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))

describe("GET /api/admin/orders source filter", () => {
  beforeEach(() => searchOrders.mockClear())

  it("forwards ?source=MANUAL and ignores ?source=bogus", async () => {
    await GET(new Request("http://x/api/admin/orders?source=MANUAL"))
    expect((searchOrders.mock.calls[0] as any[])[1]).toMatchObject({ source: "MANUAL" })

    await GET(new Request("http://x/api/admin/orders?source=bogus"))
    expect((searchOrders.mock.calls[1] as any[])[1].source).toBeNull()
  })
})
