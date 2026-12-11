// @vitest-environment jsdom
/**
 * Verifies the Experts page renders the title, planned status, and the
 * verification concept (proposal → manual review → verified expert) with the
 * lessons/content publishing note.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/i18n/server", () => ({
  getLocale: async () => "en",
}))

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "coaching.experts.eyebrow": "Coaching",
      "coaching.experts.title": "Experts & verification",
      "coaching.experts.lede": "Verification turns an expertise claim into a verified-expert status. It is a trust signal derived from verification records, not a permission role.",
      "coaching.experts.status.label": "Status",
      "coaching.experts.status.planned": "Planned",
      "coaching.experts.how.title": "How it works",
      "coaching.experts.how.step1.title": "Proposal",
      "coaching.experts.how.step1.body": "A client applies with the expertise they claim, supporting evidence, and the game identity the claim relates to.",
      "coaching.experts.how.step2.title": "Manual review",
      "coaching.experts.how.step2.body": "An admin reviews the proposal and records one decision: approve or reject with a reason. There is no automated or AI review.",
      "coaching.experts.how.step3.title": "Verified expert",
      "coaching.experts.how.step3.body": "Approval grants verified-expert status and permission to publish coaching content. Rejection or revocation is recorded, and revocation removes publishing permission.",
      "coaching.experts.publishing.title": "Lessons & content",
      "coaching.experts.publishing.body": "Only verified experts can publish lessons and coaching content. Coaching content is subject to platform moderation. No content is published yet.",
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

describe("Experts & verification page", () => {
  it("renders title, planned status, verification steps, and publishing note", async () => {
    const ui = await Page()
    render(ui)

    expect(screen.getByRole("heading", { name: "Experts & verification" })).toBeTruthy()
    expect(screen.getByText("Planned")).toBeTruthy()

    expect(screen.getByText("Proposal")).toBeTruthy()
    expect(screen.getByText("Manual review")).toBeTruthy()
    expect(screen.getByText("Verified expert")).toBeTruthy()
    expect(screen.getByText(/no automated or AI review/i)).toBeTruthy()

    expect(screen.getByText("Lessons & content")).toBeTruthy()
    expect(screen.getByText(/Only verified experts can publish/i)).toBeTruthy()

    const back = screen.getByRole("link", { name: /Coaching/ })
    expect(back.getAttribute("href")).toBe("/coaching")
  })
})
