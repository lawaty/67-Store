// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest"
import { render, cleanup, fireEvent, waitFor } from "@testing-library/react"

import { UserPicker } from "./user-picker"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("UserPicker", () => {
  it("searches users and selecting a row sets the hidden clientId", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        rows: [
          { id: "u1", clientId: "c1", email: "a@example.com", coinBalance: 0, createdAt: "2026-01-01" },
        ],
        total: 1,
        skip: 0,
      }),
    })
    vi.stubGlobal("fetch", fetchMock)

    const { container, getByPlaceholderText, getByText } = render(<UserPicker />)
    const input = getByPlaceholderText("ابحث بالإيميل") as HTMLInputElement
    fireEvent.change(input, { target: { value: "a@" } })
    fireEvent.click(getByText("بحث"))

    await waitFor(() => expect(getByText("a@example.com")).toBeTruthy())
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/users?q=a%40")

    fireEvent.click(getByText("a@example.com"))

    const hidden = container.querySelector<HTMLInputElement>('input[name="clientId"]')
    expect(hidden?.value).toBe("c1")
    expect(container.textContent).toContain("العميل المختار")
    expect(container.textContent).toContain("a@example.com")
  })
})
