// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

const nav = vi.hoisted(() => ({ refresh: vi.fn() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: nav.refresh }),
}))

import type { AdminAchievementDto } from "@/api/contracts"
import { AchievementForm } from "./achievement-form"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  nav.refresh.mockClear()
})

function stubOkFetch() {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({}),
  })
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

describe("AchievementForm", () => {
  it("creates via POST and calls onSaved after a successful save", async () => {
    const fetchMock = stubOkFetch()
    const onSaved = vi.fn()

    const { container } = render(<AchievementForm onSaved={onSaved} />)

    fireEvent.change(screen.getByLabelText("العنوان"), { target: { value: "أول طلب" } })
    fireEvent.change(screen.getByLabelText("الهدف"), { target: { value: "5" } })
    fireEvent.submit(container.querySelector("form")!)

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/achievements",
      expect.objectContaining({ method: "POST" }),
    )
    expect(nav.refresh).toHaveBeenCalledTimes(1)
  })

  it("edits via PATCH to the achievement endpoint when initial is provided", async () => {
    const fetchMock = stubOkFetch()
    const onSaved = vi.fn()
    const initial: AdminAchievementDto = {
      id: "ach-1",
      title: "أول طلب",
      description: "أكمل طلبك الأول",
      icon: "shield",
      color: "sky",
      type: "TOTAL_ORDERS",
      target: 5,
      active: true,
      sortOrder: 2,
    }

    const { container } = render(<AchievementForm initial={initial} onSaved={onSaved} />)

    fireEvent.submit(container.querySelector("form")!)

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/achievements/ach-1",
      expect.objectContaining({ method: "PATCH" }),
    )
  })
})
