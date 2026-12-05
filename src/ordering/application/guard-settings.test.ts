import { describe, expect, test } from "vitest"
import { SettingsRepository } from "@/shared/settings-repository"
import { DEFAULT_GUARD_CONFIG } from "../domain/guard-markup"
import { DEFAULT_MAX_EFFECTIVE_PERCENT } from "../domain/product-pricing"
import {
  GUARD_CAP_PERCENT_KEY,
  GUARD_FLOOR_PERCENT_KEY,
  GUARD_PASS_THROUGH_KEY,
  MAX_EFFECTIVE_PERCENT_KEY,
  readGuardConfig,
  readMaxEffectivePercent,
  saveGuardConfig,
  saveMaxEffectivePercent,
} from "./guard-settings"

function createInMemorySettingsRepository(initial: Record<string, string> = {}): SettingsRepository {
  const store = new Map<string, string>(Object.entries(initial))
  return {
    async get(key: string): Promise<string | null> {
      const v = store.get(key)
      if (v === undefined) return null
      return v
    },
    async set(key: string, value: string): Promise<void> {
      store.set(key, value)
    },
    async delete(key: string): Promise<void> {
      store.delete(key)
    },
    async all(): Promise<Record<string, string>> {
      const result: Record<string, string> = {}
      for (const [k, v] of store.entries()) result[k] = v
      return result
    },
  }
}

describe("ordering guard-settings", () => {
  test("readGuardConfig defaults when all keys absent", async () => {
    const settings = createInMemorySettingsRepository()
    expect(await readGuardConfig(settings)).toEqual(DEFAULT_GUARD_CONFIG)
    expect(await readGuardConfig(settings)).toEqual({
      passThroughPercent: 2500,
      capPercent: 300,
      floorPercent: 300,
    })
  })

  test("readGuardConfig honours each key independently", async () => {
    const settings = createInMemorySettingsRepository({
      [GUARD_PASS_THROUGH_KEY]: "100",
      [GUARD_CAP_PERCENT_KEY]: "200",
      [GUARD_FLOOR_PERCENT_KEY]: "400",
    })
    expect(await readGuardConfig(settings)).toEqual({
      passThroughPercent: 100,
      capPercent: 200,
      floorPercent: 400,
    })
  })

  test("readGuardConfig garbage value for one key falls back to that field default while others preserved", async () => {
    const settings = createInMemorySettingsRepository({
      [GUARD_PASS_THROUGH_KEY]: "garbage",
      [GUARD_CAP_PERCENT_KEY]: "200",
      [GUARD_FLOOR_PERCENT_KEY]: "400",
    })
    expect(await readGuardConfig(settings)).toEqual({
      passThroughPercent: DEFAULT_GUARD_CONFIG.passThroughPercent,
      capPercent: 200,
      floorPercent: 400,
    })

    const settings2 = createInMemorySettingsRepository({
      [GUARD_PASS_THROUGH_KEY]: "100",
      [GUARD_CAP_PERCENT_KEY]: " ",
      [GUARD_FLOOR_PERCENT_KEY]: "400",
    })
    expect(await readGuardConfig(settings2)).toEqual({
      passThroughPercent: 100,
      capPercent: DEFAULT_GUARD_CONFIG.capPercent,
      floorPercent: 400,
    })

    const settings3 = createInMemorySettingsRepository({
      [GUARD_PASS_THROUGH_KEY]: "100",
      [GUARD_CAP_PERCENT_KEY]: "200",
      [GUARD_FLOOR_PERCENT_KEY]: "1.5",
    })
    expect(await readGuardConfig(settings3)).toEqual({
      passThroughPercent: 100,
      capPercent: 200,
      floorPercent: DEFAULT_GUARD_CONFIG.floorPercent,
    })
  })

  test("readGuardConfig out-of-range stored values fall back", async () => {
    const settings = createInMemorySettingsRepository({
      [GUARD_PASS_THROUGH_KEY]: "99999",
      [GUARD_CAP_PERCENT_KEY]: "-1",
      [GUARD_FLOOR_PERCENT_KEY]: "5001",
    })
    expect(await readGuardConfig(settings)).toEqual(DEFAULT_GUARD_CONFIG)
  })

  test("saveGuardConfig then readGuardConfig round-trips", async () => {
    const settings = createInMemorySettingsRepository()
    const config = { passThroughPercent: 123, capPercent: 456, floorPercent: 789 }
    await saveGuardConfig(settings, config)
    expect(await readGuardConfig(settings)).toEqual(config)
    expect(await settings.get(GUARD_PASS_THROUGH_KEY)).toBe("123")
    expect(await settings.get(GUARD_CAP_PERCENT_KEY)).toBe("456")
    expect(await settings.get(GUARD_FLOOR_PERCENT_KEY)).toBe("789")
  })

  test("saveGuardConfig rejects invalid input with RangeError", async () => {
    const settings = createInMemorySettingsRepository()
    await expect(saveGuardConfig(settings, { passThroughPercent: -1, capPercent: 300, floorPercent: 300 })).rejects.toThrow(RangeError)
    await expect(saveGuardConfig(settings, { passThroughPercent: 2500, capPercent: 5001, floorPercent: 300 })).rejects.toThrow(RangeError)
    await expect(saveGuardConfig(settings, { passThroughPercent: 2500, capPercent: 300, floorPercent: 1.5 as unknown as number })).rejects.toThrow(RangeError)
  })

  test("readMaxEffectivePercent absent -> 10000", async () => {
    const settings = createInMemorySettingsRepository()
    expect(await readMaxEffectivePercent(settings)).toBe(10000)
    expect(await readMaxEffectivePercent(settings)).toBe(DEFAULT_MAX_EFFECTIVE_PERCENT)
  })

  test("readMaxEffectivePercent valid stored honoured", async () => {
    const settings = createInMemorySettingsRepository({ [MAX_EFFECTIVE_PERCENT_KEY]: "12345" })
    expect(await readMaxEffectivePercent(settings)).toBe(12345)
    const settingsZero = createInMemorySettingsRepository({ [MAX_EFFECTIVE_PERCENT_KEY]: "0" })
    expect(await readMaxEffectivePercent(settingsZero)).toBe(0)
  })

  test('readMaxEffectivePercent "abc", "-1", "1.5" -> 10000', async () => {
    for (const v of ["abc", "-1", "1.5"]) {
      const settings = createInMemorySettingsRepository({ [MAX_EFFECTIVE_PERCENT_KEY]: v })
      expect(await readMaxEffectivePercent(settings)).toBe(10000)
    }
  })

  test("saveMaxEffectivePercent then readMaxEffectivePercent round-trips", async () => {
    const settings = createInMemorySettingsRepository()
    await saveMaxEffectivePercent(settings, 0)
    expect(await readMaxEffectivePercent(settings)).toBe(0)
    await saveMaxEffectivePercent(settings, 15000)
    expect(await readMaxEffectivePercent(settings)).toBe(15000)
  })

  test("saveMaxEffectivePercent rejects invalid input with RangeError", async () => {
    const settings = createInMemorySettingsRepository()
    await expect(saveMaxEffectivePercent(settings, -1)).rejects.toThrow(RangeError)
    await expect(saveMaxEffectivePercent(settings, 1.5)).rejects.toThrow(RangeError)
    await expect(saveMaxEffectivePercent(settings, Number.NaN)).rejects.toThrow(RangeError)
    await expect(saveMaxEffectivePercent(settings, Number.POSITIVE_INFINITY)).rejects.toThrow(RangeError)
  })
})
