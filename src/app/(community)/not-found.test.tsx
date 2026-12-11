// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => key,
}))

import NotFound from "./not-found"

afterEach(() => {
  cleanup()
})

describe("Community not-found boundary", () => {
  it("renders the community skin and a link back home", async () => {
    const ui = await NotFound()
    render(ui)

    expect(document.querySelector(".community-skin")).not.toBeNull()
    const link = screen.getByRole("link")
    expect(link.getAttribute("href")).toBe("/")
  })
})
