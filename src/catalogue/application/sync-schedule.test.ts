import { describe, expect, test } from "vitest"
import { isCatalogueSyncDue } from "./sync-schedule"

describe("isCatalogueSyncDue", () => {
  test("due when last sampled is null", () => {
    expect(isCatalogueSyncDue(null, new Date("2026-01-01T00:01:00.000Z"), 60)).toBe(true)
  })

  test("due when timestamp is unparseable", () => {
    expect(isCatalogueSyncDue("not-a-date", new Date("2026-01-01T00:01:00.000Z"), 60)).toBe(true)
  })

  test("due at exactly the interval", () => {
    const last = "2026-01-01T00:00:00.000Z"
    const now = new Date(Date.parse(last) + 60_000)
    expect(isCatalogueSyncDue(last, now, 60)).toBe(true)
  })

  test("not due one ms before the interval", () => {
    const last = "2026-01-01T00:00:00.000Z"
    const now = new Date(Date.parse(last) + 59_999)
    expect(isCatalogueSyncDue(last, now, 60)).toBe(false)
  })
})
