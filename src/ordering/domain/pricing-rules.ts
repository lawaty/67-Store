import { MILLI_PER_UNIT } from "@/shared/money"
import { PERCENT_SCALE } from "@/shared/percent"
import { clampInt, roundHalfUp } from "@/shared/rounding"

export type LinearPercent = {
  readonly basePercent: number
  readonly slopePerUnit: number
}

export type PricingBand = {
  readonly id: string
  readonly name: string
  readonly minCostValue: number
  readonly maxCostValue: number | null
  readonly reserve: LinearPercent
  readonly levelMargins: Readonly<Record<string, LinearPercent>>
}

export type PricingRules = {
  readonly version: 1
  readonly default: {
    readonly reserve: LinearPercent
    readonly levelMargins: Readonly<Record<string, LinearPercent>>
  }
  readonly bands: readonly PricingBand[]
}

export const PRICING_FORMULA_LIMITS = Object.freeze({
  basePercent: Object.freeze({ min: 0, max: 100_000 }),
  slopePerUnit: Object.freeze({ min: -10_000, max: 10_000 }),
})

export const MAX_EFFECTIVE_PERCENT = 100_000

const DEFAULT_RESERVE: LinearPercent = Object.freeze({ basePercent: 500, slopePerUnit: 0 })

export const DEFAULT_PRICING_RULES: PricingRules = Object.freeze({
  version: 1 as const,
  default: Object.freeze({
    reserve: DEFAULT_RESERVE,
    levelMargins: Object.freeze({}),
  }),
  bands: Object.freeze([]),
})

function isSafeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value)
}

function assertSafeInt(value: unknown): asserts value is number {
  if (!isSafeInt(value)) {
    throw new RangeError()
  }
}

function assertNonBlank(value: unknown, field: string): asserts value is string {
  if (typeof value !== "string" || value.trim().length === 0) {
    void field
    throw new RangeError()
  }
}

function validateLinearPercent(formula: unknown): LinearPercent {
  if (formula === null || typeof formula !== "object" || Array.isArray(formula)) {
    throw new RangeError()
  }
  const obj = formula as Record<string, unknown>
  assertSafeInt(obj.basePercent)
  assertSafeInt(obj.slopePerUnit)
  if (
    obj.basePercent < PRICING_FORMULA_LIMITS.basePercent.min ||
    obj.basePercent > PRICING_FORMULA_LIMITS.basePercent.max
  ) {
    throw new RangeError()
  }
  if (
    obj.slopePerUnit < PRICING_FORMULA_LIMITS.slopePerUnit.min ||
    obj.slopePerUnit > PRICING_FORMULA_LIMITS.slopePerUnit.max
  ) {
    throw new RangeError()
  }
  return Object.freeze({
    basePercent: obj.basePercent,
    slopePerUnit: obj.slopePerUnit,
  })
}

function validateLevelMargins(input: unknown): Readonly<Record<string, LinearPercent>> {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new RangeError()
  }
  const obj = input as Record<string, unknown>
  const result: Record<string, LinearPercent> = {}
  for (const [key, value] of Object.entries(obj)) {
    assertNonBlank(key, "levelMargins key")
    result[key] = validateLinearPercent(value)
  }
  return Object.freeze(result)
}

export function linearPercent(formula: LinearPercent, costValue: number): number {
  const validated = validateLinearPercent(formula)
  assertSafeInt(costValue)
  if (costValue < 0) {
    throw new RangeError()
  }
  const result =
    validated.basePercent +
    roundHalfUp(validated.slopePerUnit * costValue, MILLI_PER_UNIT)
  return clampInt(result, 0, MAX_EFFECTIVE_PERCENT)
}

export function pricingBand(input: {
  readonly id: string
  readonly name: string
  readonly minCostValue: number
  readonly maxCostValue: number | null
  readonly reserve: LinearPercent
  readonly levelMargins: Readonly<Record<string, LinearPercent>>
}): PricingBand {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new RangeError()
  }
  assertNonBlank(input.id, "id")
  assertNonBlank(input.name, "name")
  assertSafeInt(input.minCostValue)
  if (input.minCostValue < 0) {
    throw new RangeError()
  }
  if (input.maxCostValue !== null) {
    assertSafeInt(input.maxCostValue)
    if (input.maxCostValue <= input.minCostValue) {
      throw new RangeError()
    }
  }
  const reserve = validateLinearPercent(input.reserve)
  const levelMargins = validateLevelMargins(input.levelMargins)
  return Object.freeze({
    id: input.id,
    name: input.name,
    minCostValue: input.minCostValue,
    maxCostValue: input.maxCostValue,
    reserve,
    levelMargins,
  })
}

export function pricingRules(input: unknown): PricingRules {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new RangeError()
  }
  const obj = input as Record<string, unknown>
  if (obj.version !== 1) {
    throw new RangeError()
  }
  if (obj.default === null || typeof obj.default !== "object" || Array.isArray(obj.default)) {
    throw new RangeError()
  }
  const def = obj.default as Record<string, unknown>
  const reserve = validateLinearPercent(def.reserve)
  const levelMargins = validateLevelMargins(def.levelMargins)

  if (!Array.isArray(obj.bands)) {
    throw new RangeError()
  }
  const bands: PricingBand[] = []
  const ids = new Set<string>()
  for (let i = 0; i < obj.bands.length; i++) {
    const band = pricingBand(obj.bands[i] as any)
    if (ids.has(band.id)) {
      throw new RangeError()
    }
    ids.add(band.id)
    if (i > 0) {
      const prev = bands[i - 1]
      if (band.minCostValue < prev.minCostValue) {
        throw new RangeError()
      }
      if (prev.maxCostValue === null) {
        throw new RangeError()
      }
      if (band.minCostValue < prev.maxCostValue) {
        throw new RangeError()
      }
    }
    bands.push(band)
  }

  return Object.freeze({
    version: 1 as const,
    default: Object.freeze({ reserve, levelMargins }),
    bands: Object.freeze(bands),
  })
}

export function applicableBand(rules: PricingRules, costValue: number): PricingBand | null {
  assertSafeInt(costValue)
  if (costValue < 0) {
    throw new RangeError()
  }
  for (const band of rules.bands) {
    if (costValue >= band.minCostValue && (band.maxCostValue === null || costValue < band.maxCostValue)) {
      return band
    }
  }
  return null
}

export function resolvePricingFormula(input: {
  rules: PricingRules
  costValue: number
  levelKey: string
  levelPercent: number
}): { bandId: string | null; reserve: LinearPercent; margin: LinearPercent } {
  assertSafeInt(input.levelPercent)
  if (input.levelPercent < 0) {
    throw new RangeError()
  }
  assertNonBlank(input.levelKey, "levelKey")
  const band = applicableBand(input.rules, input.costValue)
  const reserve = band?.reserve ?? input.rules.default.reserve
  const margin =
    band?.levelMargins[input.levelKey] ??
    input.rules.default.levelMargins[input.levelKey] ??
    Object.freeze({ basePercent: input.levelPercent, slopePerUnit: 0 })
  return {
    bandId: band ? band.id : null,
    reserve,
    margin,
  }
}

export function parsePricingRules(raw: string | null): PricingRules {
  if (raw == null || raw === "") {
    return DEFAULT_PRICING_RULES
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return DEFAULT_PRICING_RULES
  }
  try {
    return pricingRules(parsed)
  } catch {
    return DEFAULT_PRICING_RULES
  }
}

export function serializePricingRules(rules: PricingRules): string {
  return JSON.stringify(rules)
}

// Keep PERCENT_SCALE referenced for consumers aligning with spec context; not required internally beyond imports.
void PERCENT_SCALE
