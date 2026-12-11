// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => key,
}))

import CommunityError from "./error"

afterEach(() => {
  cleanup()
})

describe("Community error boundary", () => {
  it("renders an alert and calls reset on retry", () => {
    const reset = vi.fn()
    render(<CommunityError error={new Error("boom")} reset={reset} />)

    expect(screen.getByRole("alert")).not.toBeNull()
    const button = screen.getByRole("button", { name: "common.retry" })
    fireEvent.click(button)
    expect(reset).toHaveBeenCalled()
  })
})
