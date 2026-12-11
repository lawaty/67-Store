// @vitest-environment jsdom
/**
 * Verifies the AI Coach page renders the title and the honest "Planned. No commitments." status with no fake chat.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "coaching.ai.eyebrow": "Coaching",
      "coaching.ai.title": "AI Coach",
      "coaching.ai.lede": "AI-assisted coaching may build on verified expert knowledge and coaching content. The exact product shape is not decided.",
      "coaching.ai.status.label": "Status",
      "coaching.ai.status.planned": "Planned. No commitments.",
      "coaching.ai.note.title": "What this means",
      "coaching.ai.note.body": "This page records the direction, not a shipped feature. There is no chat, no automated review, and no guaranteed advice.",
      "coaching.title": "Coaching",
    }
    return messages[key] ?? key
  },
}))

import Page from "./page"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("AI Coach page", () => {
  it("renders title and planned-no-commitments status with no chat UI", async () => {
    const ui = await Page()
    render(ui)

    expect(screen.getByRole("heading", { name: "AI Coach" })).toBeTruthy()
    expect(screen.getByText("Planned. No commitments.")).toBeTruthy()
    expect(screen.getByText(/no chat, no automated review/i)).toBeTruthy()

    // no fake chat affordances
    expect(screen.queryByRole("textbox")).toBeNull()
    expect(screen.queryByRole("button", { name: /send/i })).toBeNull()

    const back = screen.getByRole("link", { name: /Coaching/ })
    expect(back.getAttribute("href")).toBe("/coaching")
  })
})
