import { describe, expect, it } from "vitest"

import {
  RESERVED_HANDLES,
  deriveHandle,
  isReservedHandle,
  normalizeHandle,
} from "./handle"

describe("normalizeHandle", () => {
  it("lowercases and replaces spaces/underscores/punctuation with a single dash", () => {
    expect(normalizeHandle("  John_Doe!!  ")).toBe("john-doe")
  })

  it("collapses repeated separators and trims leading/trailing dashes", () => {
    expect(normalizeHandle("---Hello___World---")).toBe("hello-world")
    expect(normalizeHandle("..a...b..")).toBe("a-b")
  })

  it("returns empty string for Arabic/non-ASCII input", () => {
    expect(normalizeHandle("مرحبا")).toBe("")
    expect(normalizeHandle("こんにちは")).toBe("")
  })

  it("normalizes unicode to NFC before processing", () => {
    // "e" + combining acute accent (NFD) normalizes to NFC "é" then becomes non-ascii => stripped
    expect(normalizeHandle("cafe\u0301")).toBe("caf")
  })

  it("caps at 64 chars and re-strips trailing dash after truncation", () => {
    const long = "a".repeat(63) + "-" + "b".repeat(10)
    // after normalize: "a...a-b..." (74 chars) -> truncate to 64 gives "a"*63 + "-" then re-strip => "a"*63
    const normalized = normalizeHandle(long)
    expect(normalized).toBe("a".repeat(63))
    expect(normalized.length).toBe(63)
  })

  it("caps at exactly 64 chars", () => {
    expect(normalizeHandle("a".repeat(80))).toBe("a".repeat(64))
  })
})

describe("isReservedHandle", () => {
  it("rejects reserved handles", () => {
    expect(isReservedHandle("api")).toBe(true)
    expect(isReservedHandle("management")).toBe(true)
    expect(isReservedHandle("u")).toBe(true)
    expect(isReservedHandle("top-up")).toBe(true)
    expect(isReservedHandle("receipt")).toBe(true)
    expect(isReservedHandle("world")).toBe(true)
  })

  it("allows non-reserved handles", () => {
    expect(isReservedHandle("john-doe")).toBe(false)
    expect(isReservedHandle("user-123")).toBe(false)
  })
})

describe("RESERVED_HANDLES", () => {
  it("contains the required reserved entries", () => {
    for (const name of ["api", "management", "receipt", "world", "u", "top-up"]) {
      expect(RESERVED_HANDLES.has(name)).toBe(true)
    }
  })
})

describe("deriveHandle", () => {
  it("derives from a normal username", () => {
    const handle = deriveHandle({
      username: "John Doe",
      fallbackSeed: "abc123",
      isTaken: () => false,
    })
    expect(handle).toBe("john-doe")
  })

  it("appends -2 on collision", () => {
    const taken = new Set(["john-doe"])
    const handle = deriveHandle({
      username: "John Doe",
      fallbackSeed: "abc123",
      isTaken: (h) => taken.has(h),
    })
    expect(handle).toBe("john-doe-2")
  })

  it("falls back to user-<seed> when username is reserved", () => {
    const handle = deriveHandle({
      username: "admin? no",
      fallbackSeed: "ABC_123",
      isTaken: () => false,
    })
    // "admin? no" normalizes to "admin-no" which is not reserved; "api" is reserved
    // use a reserved username explicitly
    const handle2 = deriveHandle({
      username: "API",
      fallbackSeed: "Seed99",
      isTaken: () => false,
    })
    expect(handle2).toBe("user-seed99")
    expect(handle).toBe("admin-no")
  })

  it("falls back to user-<seed> when normalized username is empty (Arabic)", () => {
    const handle = deriveHandle({
      username: "مرحبا",
      fallbackSeed: "XyZ_77",
      isTaken: () => false,
    })
    expect(handle).toBe("user-xyz-77")
  })

  it("uses plain 'user' when fallback seed is also empty", () => {
    const handle = deriveHandle({
      username: "!!!",
      fallbackSeed: "???",
      isTaken: () => false,
    })
    expect(handle).toBe("user")
  })

  it("handles fallback collision with numeric suffix", () => {
    const taken = new Set(["user-seed", "user-seed-2"])
    const handle = deriveHandle({
      username: "مرحبا",
      fallbackSeed: "seed",
      isTaken: (h) => taken.has(h),
    })
    expect(handle).toBe("user-seed-3")
  })

  it("handles reserved username that falls back then collides", () => {
    const taken = new Set(["user-abc"])
    const handle = deriveHandle({
      username: "management",
      fallbackSeed: "abc",
      isTaken: (h) => taken.has(h),
    })
    expect(handle).toBe("user-abc-2")
  })

  it("keeps result <= 64 chars when appending suffix", () => {
    const base = "a".repeat(64)
    const taken = new Set([base])
    const handle = deriveHandle({
      username: base,
      fallbackSeed: "seed",
      isTaken: (h) => taken.has(h),
    })
    expect(handle.length).toBeLessThanOrEqual(64)
    expect(handle).toBe("a".repeat(62) + "-2")
  })

  it("keeps result <= 64 chars for larger suffixes", () => {
    const base = "b".repeat(64)
    // take base and -2 through -9 (8 names) so next is -10 (3 chars)
    const taken = new Set<string>([base])
    for (let i = 2; i <= 10; i++) taken.add("b".repeat(62) + "-" + i) // wrong sizes maybe
    // easier: make isTaken true for base and base-with--2..-9 trimmed form
    const taken2 = new Set<string>([base])
    for (let i = 2; i <= 9; i++) {
      const suffix = `-${i}`
      taken2.add(base.slice(0, 64 - suffix.length) + suffix)
    }
    const handle = deriveHandle({
      username: base,
      fallbackSeed: "seed",
      isTaken: (h) => taken2.has(h),
    })
    expect(handle.length).toBeLessThanOrEqual(64)
    expect(handle).toBe("b".repeat(61) + "-10")
  })
})
