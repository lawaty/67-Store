// @vitest-environment jsdom
/**
 * Verifies the community feed loading fallback: a busy status region with
 * post-card skeletons and no interactive elements.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "@testing-library/react"

import CommunityLoading from "./loading"

afterEach(() => {
  cleanup()
})

describe("Community feed loading", () => {
  it("renders a busy status region with post-card skeletons", () => {
    const { container } = render(<CommunityLoading />)

    expect(container.firstChild).not.toBeNull()

    const status = container.querySelector('[role="status"]')
    expect(status).not.toBeNull()
    expect(status?.getAttribute("aria-busy")).toBe("true")

    const cards = container.querySelectorAll(".card")
    expect(cards.length).toBeGreaterThanOrEqual(3)

    for (const card of cards) {
      // avatar circle
      expect(card.querySelector(".skeleton.rounded-full")).not.toBeNull()
      // title line + body lines
      expect(card.querySelectorAll(".skeleton").length).toBeGreaterThanOrEqual(2)
    }

    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThanOrEqual(3)

    expect(container.querySelector("a, input, select, textarea, button")).toBeNull()
  })
})
