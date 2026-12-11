// @vitest-environment jsdom
/**
 * Verifies the coaching hub page renders the title, planned status, key sections,
 * and links to the AI Coach and Experts sub-pages.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "coaching.eyebrow": "Coaching",
      "coaching.title": "Coaching",
      "coaching.lede": "Verified experts share lessons and content, and players can reach out through enquiries.",
      "coaching.status.label": "Status",
      "coaching.status.planned": "Planned",
      "coaching.hub.experts.title": "Verified experts",
      "coaching.hub.experts.body": "Verification is manual: proposal → manual review → verified expert. Only verified experts can publish coaching content.",
      "coaching.hub.lessons.title": "Lessons & content",
      "coaching.hub.lessons.body": "Lessons and content published by verified experts. No content is published yet.",
      "coaching.hub.enquiries.title": "Enquiries",
      "coaching.hub.enquiries.body": "In v1 this is a classifieds-style flow with verified sellers. The platform does not process coaching payments.",
      "coaching.hub.links.title": "Explore",
      "coaching.hub.links.aiCoach": "AI Coach",
      "coaching.hub.links.experts": "Experts & verification",
    }
    return messages[key] ?? key
  },
}))

import Page from "./page"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("Coaching hub page", () => {
  it("renders title, planned status, sections, and sub-page links", async () => {
    const ui = await Page()
    render(ui)

    expect(screen.getByRole("heading", { name: "Coaching" })).toBeTruthy()
    expect(screen.getByText("Planned")).toBeTruthy()
    expect(screen.getByText("Verified experts")).toBeTruthy()
    expect(screen.getByText("Lessons & content")).toBeTruthy()
    expect(screen.getByText("Enquiries")).toBeTruthy()

    const expertsLink = screen.getByRole("link", { name: /Experts & verification/ })
    expect(expertsLink.getAttribute("href")).toBe("/coaching/experts")

    const aiLink = screen.getByRole("link", { name: /AI Coach/ })
    expect(aiLink.getAttribute("href")).toBe("/coaching/ai-coach")
  })
})
