import { describe, expect, it } from "vitest"
import {
  DEFAULT_PRICING_RULES,
  MAX_EFFECTIVE_PERCENT,
  PRICING_FORMULA_LIMITS,
  applicableBand,
  linearPercent,
  parsePricingRules,
  pricingBand,
  pricingRules,
  resolvePricingFormula,
  serializePricingRules,
} from "./pricing-rules"

describe("linearPercent", () => {
  it("base only", () => {
    expect(linearPercent({ basePercent: 500, slopePerUnit: 0 }, 12345)).toBe(500)
  })

  it("positive slope", () => {
    // base 500, slope 100 per 1000 milli (1 major unit), cost 2500 => +250
    expect(linearPercent({ basePercent: 500, slopePerUnit: 100 }, 2500)).toBe(750)
  })

  it("negative slope", () => {
    expect(linearPercent({ basePercent: 500, slopePerUnit: -100 }, 2000)).toBe(300)
  })

  it("cent-exact rounding via roundHalfUp", () => {
    // 1 * 1500 / 1000 = 1.5 -> 2
    expect(linearPercent({ basePercent: 0, slopePerUnit: 1 }, 1500)).toBe(2)
    // 1 * 1499 / 1000 = 1.499 -> 1
    expect(linearPercent({ basePercent: 0, slopePerUnit: 1 }, 1499)).toBe(1)
  })

  it("clamps at 0 and at MAX_EFFECTIVE_PERCENT", () => {
    expect(linearPercent({ basePercent: 0, slopePerUnit: -1000 }, 1000)).toBe(0)
    expect(linearPercent({ basePercent: 90_000, slopePerUnit: 10_000 }, 10_000)).toBe(
      MAX_EFFECTIVE_PERCENT,
    )
  })

  it("rejects unsafe/negative cost and invalid formulas", () => {
    expect(() => linearPercent({ basePercent: 0, slopePerUnit: 0 }, -1)).toThrow(RangeError)
    expect(() => linearPercent({ basePercent: 0, slopePerUnit: 0 }, 1.5)).toThrow(RangeError)
    expect(() => linearPercent({ basePercent: 0, slopePerUnit: 0 }, Number.MAX_SAFE_INTEGER + 1)).toThrow(
      RangeError,
    )
    expect(() => linearPercent({ basePercent: -1, slopePerUnit: 0 }, 0)).toThrow(RangeError)
  })

  it("exposes frozen limits and max", () => {
    expect(PRICING_FORMULA_LIMITS.basePercent).toEqual({ min: 0, max: 100_000 })
    expect(PRICING_FORMULA_LIMITS.slopePerUnit).toEqual({ min: -10_000, max: 10_000 })
    expect(MAX_EFFECTIVE_PERCENT).toBe(100_000)
    expect(Object.isFrozen(PRICING_FORMULA_LIMITS)).toBe(true)
  })
})

describe("applicableBand", () => {
  const rules = pricingRules({
    version: 1,
    default: { reserve: { basePercent: 500, slopePerUnit: 0 }, levelMargins: {} },
    bands: [
      {
        id: "a",
        name: "A",
        minCostValue: 0,
        maxCostValue: 1000,
        reserve: { basePercent: 100, slopePerUnit: 0 },
        levelMargins: {},
      },
      {
        id: "b",
        name: "B",
        minCostValue: 2000,
        maxCostValue: null,
        reserve: { basePercent: 200, slopePerUnit: 0 },
        levelMargins: {},
      },
    ],
  })

  it("min inclusive, max exclusive, null max = infinity", () => {
    expect(applicableBand(rules, 0)?.id).toBe("a")
    expect(applicableBand(rules, 999)?.id).toBe("a")
    expect(applicableBand(rules, 1000)).toBeNull()
    expect(applicableBand(rules, 2000)?.id).toBe("b")
    expect(applicableBand(rules, 999999)?.id).toBe("b")
  })

  it("gap returns null, empty bands returns null", () => {
    expect(applicableBand(rules, 1500)).toBeNull()
    expect(applicableBand(DEFAULT_PRICING_RULES, 500)).toBeNull()
  })
})

describe("resolvePricingFormula", () => {
  const rules = pricingRules({
    version: 1,
    default: {
      reserve: { basePercent: 500, slopePerUnit: 0 },
      levelMargins: {
        vip: { basePercent: 900, slopePerUnit: 0 },
      },
    },
    bands: [
      {
        id: "low",
        name: "Low",
        minCostValue: 0,
        maxCostValue: 1000,
        reserve: { basePercent: 100, slopePerUnit: 0 },
        levelMargins: {
          vip: { basePercent: 700, slopePerUnit: 0 },
        },
      },
      {
        id: "high",
        name: "High",
        minCostValue: 1000,
        maxCostValue: null,
        reserve: { basePercent: 200, slopePerUnit: 0 },
        levelMargins: {},
      },
    ],
  })

  it("band overrides default and returns band id", () => {
    const res = resolvePricingFormula({ rules, costValue: 500, levelKey: "vip", levelPercent: 1111 })
    expect(res).toEqual({
      bandId: "low",
      reserve: { basePercent: 100, slopePerUnit: 0 },
      margin: { basePercent: 700, slopePerUnit: 0 },
    })
  })

  it("per-level margin present in band wins", () => {
    const res = resolvePricingFormula({ rules, costValue: 10, levelKey: "vip", levelPercent: 1111 })
    expect(res.margin).toEqual({ basePercent: 700, slopePerUnit: 0 })
  })

  it("margin falls back to levelPercent constant when absent", () => {
    const res = resolvePricingFormula({ rules, costValue: 500, levelKey: "new", levelPercent: 1234 })
    expect(res.margin).toEqual({ basePercent: 1234, slopePerUnit: 0 })
  })

  it("per-level margin key missing in band but present in default is used", () => {
    const res = resolvePricingFormula({ rules, costValue: 1500, levelKey: "vip", levelPercent: 1111 })
    expect(res.bandId).toBe("high")
    expect(res.margin).toEqual({ basePercent: 900, slopePerUnit: 0 })
  })

  it("bandId is null when default applies", () => {
    const gapRules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: {},
      },
      bands: [
        {
          id: "a",
          name: "A",
          minCostValue: 1000,
          maxCostValue: null,
          reserve: { basePercent: 200, slopePerUnit: 0 },
          levelMargins: {},
        },
      ],
    })
    const res = resolvePricingFormula({ rules: gapRules, costValue: 0, levelKey: "vip", levelPercent: 333 })
    expect(res.bandId).toBeNull()
    expect(res.reserve).toEqual({ basePercent: 500, slopePerUnit: 0 })
    expect(res.margin).toEqual({ basePercent: 333, slopePerUnit: 0 })
  })
})

describe("pricingRules validation", () => {
  const base = {
    version: 1 as const,
    default: { reserve: { basePercent: 500, slopePerUnit: 0 }, levelMargins: {} },
  }

  it("rejects blank id/name, duplicate ids", () => {
    expect(() =>
      pricingRules({
        ...base,
        bands: [
          {
            id: " ",
            name: "A",
            minCostValue: 0,
            maxCostValue: null,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
        ],
      }),
    ).toThrow(RangeError)
    expect(() =>
      pricingRules({
        ...base,
        bands: [
          {
            id: "a",
            name: "",
            minCostValue: 0,
            maxCostValue: null,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
        ],
      }),
    ).toThrow(RangeError)
    expect(() =>
      pricingRules({
        ...base,
        bands: [
          {
            id: "a",
            name: "A",
            minCostValue: 0,
            maxCostValue: 10,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
          {
            id: "a",
            name: "B",
            minCostValue: 10,
            maxCostValue: null,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
        ],
      }),
    ).toThrow(RangeError)
  })

  it("rejects overlapping bands, out-of-order bands, null max not last", () => {
    expect(() =>
      pricingRules({
        ...base,
        bands: [
          {
            id: "a",
            name: "A",
            minCostValue: 0,
            maxCostValue: 100,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
          {
            id: "b",
            name: "B",
            minCostValue: 50,
            maxCostValue: null,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
        ],
      }),
    ).toThrow(RangeError)
    expect(() =>
      pricingRules({
        ...base,
        bands: [
          {
            id: "b",
            name: "B",
            minCostValue: 100,
            maxCostValue: null,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
          {
            id: "a",
            name: "A",
            minCostValue: 0,
            maxCostValue: 100,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
        ],
      }),
    ).toThrow(RangeError)
    expect(() =>
      pricingRules({
        ...base,
        bands: [
          {
            id: "a",
            name: "A",
            minCostValue: 0,
            maxCostValue: null,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
          {
            id: "b",
            name: "B",
            minCostValue: 100,
            maxCostValue: null,
            reserve: { basePercent: 1, slopePerUnit: 0 },
            levelMargins: {},
          },
        ],
      }),
    ).toThrow(RangeError)
  })

  it("rejects out-of-limit formulas and invalid bounds", () => {
    expect(() =>
      pricingRules({
        ...base,
        default: { reserve: { basePercent: 100_001, slopePerUnit: 0 }, levelMargins: {} },
      }),
    ).toThrow(RangeError)
    expect(() =>
      pricingRules({
        ...base,
        default: { reserve: { basePercent: 0, slopePerUnit: 10_001 }, levelMargins: {} },
      }),
    ).toThrow(RangeError)
    expect(() =>
      pricingBand({
        id: "a",
        name: "A",
        minCostValue: -1,
        maxCostValue: 10,
        reserve: { basePercent: 1, slopePerUnit: 0 },
        levelMargins: {},
      }),
    ).toThrow(RangeError)
    expect(() =>
      pricingBand({
        id: "a",
        name: "A",
        minCostValue: 10,
        maxCostValue: 10,
        reserve: { basePercent: 1, slopePerUnit: 0 },
        levelMargins: {},
      }),
    ).toThrow(RangeError)
  })

  it("returns frozen structures", () => {
    const r = pricingRules({
      ...base,
      bands: [
        {
          id: "a",
          name: "A",
          minCostValue: 0,
          maxCostValue: null,
          reserve: { basePercent: 1, slopePerUnit: 0 },
          levelMargins: { vip: { basePercent: 2, slopePerUnit: 0 } },
        },
      ],
    })
    expect(Object.isFrozen(r)).toBe(true)
    expect(Object.isFrozen(r.default)).toBe(true)
    expect(Object.isFrozen(r.default.reserve)).toBe(true)
    expect(Object.isFrozen(r.bands)).toBe(true)
    expect(Object.isFrozen(r.bands[0])).toBe(true)
    expect(Object.isFrozen(r.bands[0].levelMargins)).toBe(true)
  })
})

describe("parsePricingRules and serializePricingRules", () => {
  it("null, empty string, malformed JSON, invalid shape all return DEFAULT_PRICING_RULES", () => {
    expect(parsePricingRules(null)).toBe(DEFAULT_PRICING_RULES)
    expect(parsePricingRules("")).toBe(DEFAULT_PRICING_RULES)
    expect(parsePricingRules("{bad")).toBe(DEFAULT_PRICING_RULES)
    expect(parsePricingRules("[]")).toBe(DEFAULT_PRICING_RULES)
    expect(parsePricingRules(JSON.stringify({ version: 2, default: {}, bands: [] }))).toBe(
      DEFAULT_PRICING_RULES,
    )
  })

  it("valid round-trips through serializePricingRules", () => {
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 1 },
        levelMargins: { vip: { basePercent: 800, slopePerUnit: -1 } },
      },
      bands: [
        {
          id: "low",
          name: "Low",
          minCostValue: 0,
          maxCostValue: 1000,
          reserve: { basePercent: 100, slopePerUnit: 0 },
          levelMargins: {},
        },
        {
          id: "high",
          name: "High",
          minCostValue: 1000,
          maxCostValue: null,
          reserve: { basePercent: 200, slopePerUnit: 0 },
          levelMargins: { std: { basePercent: 300, slopePerUnit: 0 } },
        },
      ],
    })
    const parsed = parsePricingRules(serializePricingRules(rules))
    expect(parsed).toEqual(rules)
  })
})
