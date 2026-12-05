// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import MoveBar from "./move-bar"

afterEach(() => {
  cleanup()
})

describe("MoveBar", () => {
  it("renders default behaviour without a custom unit label", () => {
    render(<MoveBar movePercent={120} capPercent={1500} />)
    expect(screen.getByText("+1.20%")).toBeTruthy()
    expect(screen.getByText("15.00%")).toBeTruthy()
    expect(screen.queryByText("نقطة أساس")).toBeNull()
  })

  it("renders a custom unit label when provided", () => {
    render(<MoveBar movePercent={120} capPercent={1500} unitLabel="نقطة أساس" />)
    expect(screen.getByText("نقطة أساس")).toBeTruthy()
  })
})
