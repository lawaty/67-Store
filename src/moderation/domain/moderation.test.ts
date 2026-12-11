import { describe, expect, it } from "vitest"
import {
  AUTO_HIDE_THRESHOLD,
  IMMEDIATE_HIDE_REASONS,
  shouldAutoHide,
} from "./moderation"

describe("moderation domain", () => {
  it("exposes the auto-hide threshold as 3 distinct reporters", () => {
    expect(AUTO_HIDE_THRESHOLD).toBe(3)
  })

  it("marks SEXUAL and SELF_HARM as immediate-hide reasons", () => {
    expect(IMMEDIATE_HIDE_REASONS.has("SEXUAL")).toBe(true)
    expect(IMMEDIATE_HIDE_REASONS.has("SELF_HARM")).toBe(true)
    expect(IMMEDIATE_HIDE_REASONS.size).toBe(2)
  })

  it("auto-hides for immediate reasons regardless of reporter count", () => {
    expect(shouldAutoHide({ distinctReporters: 1, reason: "SEXUAL" })).toBe(true)
    expect(shouldAutoHide({ distinctReporters: 0, reason: "SELF_HARM" })).toBe(true)
  })

  it("auto-hides when distinct reporters reach the threshold for non-immediate reasons", () => {
    expect(shouldAutoHide({ distinctReporters: 3, reason: "SPAM" })).toBe(true)
    expect(shouldAutoHide({ distinctReporters: 10, reason: "HARASSMENT" })).toBe(true)
  })

  it("does not auto-hide below the threshold for non-immediate reasons", () => {
    expect(shouldAutoHide({ distinctReporters: 2, reason: "SPAM" })).toBe(false)
    expect(shouldAutoHide({ distinctReporters: 1, reason: "HATE" })).toBe(false)
    expect(shouldAutoHide({ distinctReporters: 0, reason: "VIOLENCE" })).toBe(false)
    expect(shouldAutoHide({ distinctReporters: 2, reason: "OTHER" })).toBe(false)
  })
})
