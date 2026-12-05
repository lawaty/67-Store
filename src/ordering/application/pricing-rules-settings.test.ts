import { describe, expect, it } from "vitest"
import type { SettingsRepository } from "@/shared/settings-repository"
import { DEFAULT_PRICING_RULES } from "@/ordering/domain/pricing-rules"
import {
  pricingRulesKey,
  readPricingRules,
  savePricingRules,
} from "./pricing-rules-settings"

function createSettings(initial: Record<string, string> = {}): SettingsRepository & { store: Map<string, string> } {
  const store = new Map<string, string>(Object.entries(initial))
  return {
    store,
    async get(key: string) {
      return store.get(key) ?? null
    },
    async set(key: string, value: string) {
      store.set(key, value)
    },
    async delete(key: string) {
      store.delete(key)
    },
    async all() {
      return Object.fromEntries(store)
    },
  }
}

describe("pricingRulesKey", () => {
  it("trims and namespaces", () => {
    expect(pricingRulesKey("  pubg  ")).toBe("pricing-rules:pubg")
  })

  it("throws RangeError on blank or whitespace game", () => {
    expect(() => pricingRulesKey("")).toThrow(RangeError)
    expect(() => pricingRulesKey("   ")).toThrow(RangeError)
  })
})

describe("readPricingRules", () => {
  it("returns DEFAULT_PRICING_RULES on a missing key", async () => {
    const settings = createSettings()
    await expect(readPricingRules(settings, "pubg")).resolves.toEqual(DEFAULT_PRICING_RULES)
  })

  it("returns DEFAULT_PRICING_RULES on malformed stored JSON", async () => {
    const settings = createSettings({ "pricing-rules:pubg": "{not json" })
    await expect(readPricingRules(settings, "pubg")).resolves.toEqual(DEFAULT_PRICING_RULES)
  })
})

describe("savePricingRules", () => {
  it("save then read round-trips a rules object with one band and per-level margins", async () => {
    const settings = createSettings()
    const rules = {
      version: 1 as const,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: {
          bronze: { basePercent: 1200, slopePerUnit: -1 },
        },
      },
      bands: [
        {
          id: "low",
          name: "Low",
          minCostValue: 0,
          maxCostValue: 1000,
          reserve: { basePercent: 400, slopePerUnit: 0 },
          levelMargins: {
            bronze: { basePercent: 1100, slopePerUnit: -2 },
            silver: { basePercent: 900, slopePerUnit: 0 },
          },
        },
      ],
    }

    await savePricingRules(settings, "pubg", rules)
    await expect(readPricingRules(settings, "pubg")).resolves.toEqual(rules)
  })

  it("rejects an invalid rules object with RangeError and does not write", async () => {
    const settings = createSettings()
    const invalid = { version: 2 } as any

    await expect(savePricingRules(settings, "pubg", invalid)).rejects.toThrow(RangeError)
    expect(settings.store.size).toBe(0)
  })

  it("isolates two games", async () => {
    const settings = createSettings()
    const rulesA = {
      version: 1 as const,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: { bronze: { basePercent: 1200, slopePerUnit: 0 } },
      },
      bands: [],
    }
    const rulesB = {
      version: 1 as const,
      default: {
        reserve: { basePercent: 700, slopePerUnit: 1 },
        levelMargins: {},
      },
      bands: [],
    }

    await savePricingRules(settings, "pubg", rulesA)
    await savePricingRules(settings, "freefire", rulesB)

    await expect(readPricingRules(settings, "pubg")).resolves.toEqual(rulesA)
    await expect(readPricingRules(settings, "freefire")).resolves.toEqual(rulesB)
    expect(settings.store.get("pricing-rules:pubg")).not.toBe(settings.store.get("pricing-rules:freefire"))
  })
})
