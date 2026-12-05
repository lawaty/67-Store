// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

import { Avatar } from "./avatar"

afterEach(() => {
  cleanup()
})

describe("Avatar", () => {
  it("renders initials fallback when avatar is absent", () => {
    const { container } = render(<Avatar name="Alice" />)

    expect(screen.getByText("A")).not.toBeNull()
    expect(container.querySelector("svg")).toBeNull()
  })

  it("renders initials fallback when avatar is unknown", () => {
    const { container } = render(<Avatar name="Bob" avatar="unknown" />)

    expect(screen.getByText("B")).not.toBeNull()
    expect(container.querySelector("svg")).toBeNull()
  })

  it("renders icon when a valid avatar id is passed", () => {
    const { container } = render(<Avatar name="Cara" avatar="spark" />)

    expect(screen.queryByText("C")).toBeNull()
    expect(container.querySelector("svg")).not.toBeNull()
  })
})
