// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

const getMock = vi.fn(async (path: string) => {
  if (path === "/api/profile") return { handle: "alice", displayName: "Alice", avatarUrl: null, bio: null, interests: [], status: "VISIBLE" }
  if (path === "/api/notifications/unread-count") return { count: 2 }
  if (path.startsWith("/api/graph/followers")) return [{ handle: "b", displayName: "B" }]
  if (path.startsWith("/api/graph/following")) return [{ handle: "c", displayName: "C" }, { handle: "d", displayName: "D" }]
  return {}
})

vi.mock("@/frontend/server", () => ({
  serverApi: async () => ({ get: getMock }),
}))

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_l: string, key: string) => key,
}))

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ refresh: vi.fn() }) }))

import CommunityLayout from "./layout"

afterEach(() => cleanup())

describe("layout", () => {
  it("renders shell", async () => {
    const ui = await CommunityLayout({ children: <div>child</div> })
    render(ui as any)
    expect(screen.getByText("child")).toBeTruthy()
  })
})
