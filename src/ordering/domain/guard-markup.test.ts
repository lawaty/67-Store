import { describe, expect, it } from "vitest"
import { roundHalfUp } from "@/shared/rounding"
import {
  BASE_RESERVE_PERCENT,
  DEFAULT_GUARD_CONFIG,
  GUARD_LIMITS,
  guardConfig,
  guardMarkupPercent,
  marketDeltaPercent,
  parseGuardConfig,
  serializeGuardConfig,
  type GuardConfig,
} from "./guard-markup"

describe("marketDeltaPercent", () => {
  it("returns 0 when market is null", () => {
    expect(marketDeltaPercent(null, 4850)).toBe(0)
  })

  it("returns 0 when wac is 0", () => {
    expect(marketDeltaPercent(5000, 0)).toBe(0)
  })

  it("returns 0 when market equals wac", () => {
    expect(marketDeltaPercent(4850, 4850)).toBe(0)
  })

  it("market above WAC gives a positive percent", () => {
    expect(marketDeltaPercent(5000, 4850)).toBeGreaterThan(0)
  })

  it("market below WAC gives a negative percent", () => {
    expect(marketDeltaPercent(4700, 4850)).toBeLessThan(0)
  })

  it("sign and rounding of a negative numerator (market < WAC) asserted exactly", () => {
    // (4700 - 4850) * 10000 = -1_500_000; -1_500_000/4850 = -309.278...
    // roundHalfUp(-1500000, 4850) = -309
    expect(roundHalfUp(-1_500_000, 4850)).toBe(-309)
    expect(marketDeltaPercent(4700, 4850)).toBe(-309)
  })

  it("rejects non-safe-integer or negative market/wac", () => {
    expect(() => marketDeltaPercent(1.5, 4850)).toThrow(RangeError)
    expect(() => marketDeltaPercent(-1, 4850)).toThrow(RangeError)
    expect(() => marketDeltaPercent(5000, 1.5)).toThrow(RangeError)
    expect(() => marketDeltaPercent(5000, -1)).toThrow(RangeError)
  })
})

describe("guardMarkupPercent", () => {
  it("returns the base reserve for null market, equal market/wac, or wac 0", () => {
    expect(guardMarkupPercent(null, 4850, DEFAULT_GUARD_CONFIG)).toBe(BASE_RESERVE_PERCENT)
    expect(guardMarkupPercent(4850, 4850, DEFAULT_GUARD_CONFIG)).toBe(BASE_RESERVE_PERCENT)
    expect(guardMarkupPercent(5000, 0, DEFAULT_GUARD_CONFIG)).toBe(BASE_RESERVE_PERCENT)
  })

  it("exact hand-computed case: market 5000, WAC 4850", () => {
    // market 5000, WAC 4850 → delta = roundHalfUp(150*10000, 4850) = 309; raw = roundHalfUp(250*309, 1000) = 77; 5% base carried through: 500 + 77 = 577.
    expect(marketDeltaPercent(5000, 4850)).toBe(309)
    expect(roundHalfUp(250 * 309, 1000)).toBe(77)
    expect(guardMarkupPercent(5000, 4850, DEFAULT_GUARD_CONFIG)).toBe(577)
  })

  it("market above WAC gives a positive percent", () => {
    expect(guardMarkupPercent(5000, 4850, DEFAULT_GUARD_CONFIG)).toBeGreaterThan(BASE_RESERVE_PERCENT)
  })

  it("market below WAC gives a negative percent", () => {
    expect(guardMarkupPercent(4700, 4850, DEFAULT_GUARD_CONFIG)).toBeLessThan(BASE_RESERVE_PERCENT)
  })

  it("hits capPercent", () => {
    const config: GuardConfig = { passThroughPercent: 5000, capPercent: 100, floorPercent: 300 }
    // large positive delta -> drift will exceed capPercent (clamp bounds the drift, not the total)
    expect(guardMarkupPercent(10000, 4850, config)).toBe(600)
  })

  it("hits -floorPercent", () => {
    const config: GuardConfig = { passThroughPercent: 5000, capPercent: 300, floorPercent: 100 }
    // large negative delta -> drift will go below -floorPercent (clamp bounds the drift, not the total)
    expect(guardMarkupPercent(1000, 4850, config)).toBe(400)
  })
})

describe("guardConfig", () => {
  it("returns defaults for missing fields / undefined / null input", () => {
    expect(guardConfig()).toEqual(DEFAULT_GUARD_CONFIG)
    expect(guardConfig({})).toEqual(DEFAULT_GUARD_CONFIG)
    expect(guardConfig(null)).toEqual(DEFAULT_GUARD_CONFIG)
    expect(guardConfig({ passThroughPercent: 100 })).toEqual({
      passThroughPercent: 100,
      capPercent: DEFAULT_GUARD_CONFIG.capPercent,
      floorPercent: DEFAULT_GUARD_CONFIG.floorPercent,
    })
  })

  it("returns a frozen object", () => {
    const cfg = guardConfig()
    expect(Object.isFrozen(cfg)).toBe(true)
    expect(Object.isFrozen(DEFAULT_GUARD_CONFIG)).toBe(true)
    expect(Object.isFrozen(GUARD_LIMITS)).toBe(true)
    expect(Object.isFrozen(GUARD_LIMITS.passThroughPercent)).toBe(true)
    expect(Object.isFrozen(GUARD_LIMITS.capPercent)).toBe(true)
    expect(Object.isFrozen(GUARD_LIMITS.floorPercent)).toBe(true)
  })

  it("rejects non-integer or out-of-bounds fields", () => {
    expect(() => guardConfig({ passThroughPercent: 1.5 })).toThrow(RangeError)
    expect(() => guardConfig({ capPercent: -1 })).toThrow(RangeError)
    expect(() => guardConfig({ floorPercent: 5001 })).toThrow(RangeError)
    expect(() => guardConfig({ passThroughPercent: NaN as unknown as number })).toThrow(RangeError)
  })

  it("accepts boundary values", () => {
    expect(guardConfig({ passThroughPercent: 0, capPercent: 5000, floorPercent: 0 })).toEqual({
      passThroughPercent: 0,
      capPercent: 5000,
      floorPercent: 0,
    })
  })
})

describe("parseGuardConfig", () => {
  it("returns DEFAULT_GUARD_CONFIG for null/\"\"/\"x\"/\"[1]\"/non-object", () => {
    expect(parseGuardConfig(null)).toEqual(DEFAULT_GUARD_CONFIG)
    expect(parseGuardConfig(undefined)).toEqual(DEFAULT_GUARD_CONFIG)
    expect(parseGuardConfig("")).toEqual(DEFAULT_GUARD_CONFIG)
    expect(parseGuardConfig("x")).toEqual(DEFAULT_GUARD_CONFIG)
    expect(parseGuardConfig("[1]")).toEqual(DEFAULT_GUARD_CONFIG)
    expect(parseGuardConfig('"string"')).toEqual(DEFAULT_GUARD_CONFIG)
  })

  it("returns default for out-of-range or invalid field values", () => {
    expect(parseGuardConfig(JSON.stringify({ passThroughPercent: 50001 }))).toEqual(DEFAULT_GUARD_CONFIG)
    expect(parseGuardConfig(JSON.stringify({ capPercent: -1 }))).toEqual(DEFAULT_GUARD_CONFIG)
    expect(parseGuardConfig(JSON.stringify({ floorPercent: 1.5 }))).toEqual(DEFAULT_GUARD_CONFIG)
  })

  it("reads only known keys, ignores unknown, missing keys fall back per-field", () => {
    expect(
      parseGuardConfig(JSON.stringify({ passThroughPercent: 100, extra: 999 })),
    ).toEqual({
      passThroughPercent: 100,
      capPercent: DEFAULT_GUARD_CONFIG.capPercent,
      floorPercent: DEFAULT_GUARD_CONFIG.floorPercent,
    })
    expect(parseGuardConfig(JSON.stringify({}))).toEqual(DEFAULT_GUARD_CONFIG)
  })
})

describe("serializeGuardConfig / parseGuardConfig round-trip", () => {
  it("serializes exactly three fields and round-trips", () => {
    const config: GuardConfig = { passThroughPercent: 123, capPercent: 456, floorPercent: 789 }
    const json = serializeGuardConfig(config)
    expect(JSON.parse(json)).toEqual(config)
    expect(Object.keys(JSON.parse(json)).sort()).toEqual(["capPercent", "floorPercent", "passThroughPercent"])
    expect(parseGuardConfig(json)).toEqual(config)
  })
})
