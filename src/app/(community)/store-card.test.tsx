// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"

import { StoreCard } from "./store-card"

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

describe("StoreCard", () => {
  it("renders store link", () => {
    render(<StoreCard locale="en" />)
    expect(screen.getByRole("link", { name: /Shop now/i }).getAttribute("href")).toBe("/top-up")
  })

  it("dismisses", () => {
    render(<StoreCard locale="en" />)
    fireEvent.click(screen.getByRole("button", { name: /Dismiss/i }))
    expect(screen.queryByTestId("store-card")).toBeNull()
  })
})
