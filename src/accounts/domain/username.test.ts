import { describe, expect, test } from "vitest"
import { normalizeUsername } from "./username"
import { AccountError } from "./account-error"

describe("normalizeUsername", () => {
  test("trims surrounding whitespace", () => {
    expect(normalizeUsername("  abc  ")).toBe("abc")
  })

  test("accepts 3-32 characters of letters, digits and underscores", () => {
    expect(normalizeUsername("abc")).toBe("abc")
    expect(normalizeUsername("a_b1")).toBe("a_b1")
    expect(normalizeUsername("A".repeat(32))).toBe("A".repeat(32))
  })

  test("rejects empty", () => {
    expect(() => normalizeUsername("")).toThrow(AccountError)
    expect(() => normalizeUsername("   ")).toThrow(AccountError)
  })

  test("rejects too short", () => {
    expect(() => normalizeUsername("ab")).toThrow(AccountError)
  })

  test("rejects too long", () => {
    expect(() => normalizeUsername("a".repeat(33))).toThrow(AccountError)
  })

  test("rejects spaces", () => {
    expect(() => normalizeUsername("a b")).toThrow(AccountError)
  })

  test("rejects punctuation", () => {
    expect(() => normalizeUsername("bad-name")).toThrow(AccountError)
  })

  test("reports the thrown AccountError message", () => {
    try {
      normalizeUsername("ab")
      throw new Error("expected throw")
    } catch (e) {
      expect(e).toBeInstanceOf(AccountError)
      expect((e as Error).message).toBe("invalid_username")
    }
  })
})
