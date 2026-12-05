import { describe, expect, test, vi, beforeEach, afterEach } from "vitest"
import { CATALOGUE_GAMES, runCatalogueSync } from "./sync-games"

function fakeHistory(lastSampledAt: string | null) {
  return {
    latestCostRecordedAt: vi.fn(async () => lastSampledAt),
  }
}

describe("runCatalogueSync", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test("not due: skips and performs zero syncs", async () => {
    const now = new Date("2026-01-01T00:00:30.000Z")
    vi.setSystemTime(now)
    const sync = vi.fn(async () => ({ synced: 1, deactivated: 0 }))
    const lastSampledAt = "2026-01-01T00:00:00.000Z" // 30s ago, interval 3600

    const outcome = await runCatalogueSync({
      sync,
      history: fakeHistory(lastSampledAt),
      now: () => now,
      force: false,
    })

    expect(outcome.skipped).toBe(true)
    expect(outcome.intervalSeconds).toBe(3600)
    expect(outcome.lastSampledAt).toBe(lastSampledAt)
    expect(outcome.results).toEqual([])
    expect(sync).not.toHaveBeenCalled()
    expect(outcome.nextDueAt).toBe(
      new Date(Date.parse(lastSampledAt) + 3600 * 1000).toISOString(),
    )
  })

  test("due: syncs every game in CATALOGUE_GAMES and returns results", async () => {
    const now = new Date("2026-01-01T02:00:00.000Z")
    vi.setSystemTime(now)
    const sync = vi.fn(async (game: string) => ({
      synced: 5,
      deactivated: game === "mlbb" ? 1 : 0,
    }))
    const lastSampledAt = "2026-01-01T00:00:00.000Z" // 2h ago, due at 3600

    const outcome = await runCatalogueSync({
      sync,
      history: fakeHistory(lastSampledAt),
      now: () => now,
      force: false,
    })

    expect(outcome.skipped).toBe(false)
    expect(outcome.intervalSeconds).toBe(3600)
    expect(outcome.lastSampledAt).toBe(lastSampledAt)
    expect(outcome.nextDueAt).toBe(
      new Date(now.getTime() + 3600 * 1000).toISOString(),
    )
    expect(sync).toHaveBeenCalledTimes(CATALOGUE_GAMES.length)
    expect(outcome.results).toEqual(
      CATALOGUE_GAMES.map((game) => ({
        game,
        synced: 5,
        deactivated: game === "mlbb" ? 1 : 0,
      })),
    )
    for (const game of CATALOGUE_GAMES) {
      expect(sync).toHaveBeenCalledWith(game)
    }
  })

  test("force: syncs even when the interval has not elapsed", async () => {
    const now = new Date("2026-01-01T00:00:30.000Z")
    vi.setSystemTime(now)
    const sync = vi.fn(async () => ({ synced: 2, deactivated: 0 }))
    const lastSampledAt = "2026-01-01T00:00:00.000Z" // not due

    const outcome = await runCatalogueSync({
      sync,
      history: fakeHistory(lastSampledAt),
      now: () => now,
      force: true,
    })

    expect(outcome.skipped).toBe(false)
    expect(sync).toHaveBeenCalledTimes(CATALOGUE_GAMES.length)
    expect(outcome.results).toHaveLength(CATALOGUE_GAMES.length)
  })

  test("uses constant interval of 3600", async () => {
    const now = new Date("2026-01-01T00:00:30.000Z")
    vi.setSystemTime(now)
    const sync = vi.fn(async () => ({ synced: 1, deactivated: 0 }))
    const lastSampledAt = "2026-01-01T00:00:00.000Z" // not due at 3600

    const outcome = await runCatalogueSync({
      sync,
      history: fakeHistory(lastSampledAt),
      now: () => now,
      force: false,
    })

    expect(outcome.skipped).toBe(true)
    expect(outcome.intervalSeconds).toBe(3600)
    expect(sync).not.toHaveBeenCalled()
  })
})
