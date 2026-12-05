import { isCatalogueSyncDue } from "./sync-schedule"
import { CATALOGUE_SYNC_INTERVAL_SECONDS } from "@/shared/catalogue-settings"

export const CATALOGUE_GAMES = ["mlbb"] as const

export type CatalogueSyncOutcome = {
  skipped: boolean
  intervalSeconds: number
  lastSampledAt: string | null
  nextDueAt: string | null
  results: readonly { game: string; synced: number; deactivated: number }[]
}

export async function runCatalogueSync(input: {
  sync: (game: string) => Promise<{ synced: number; deactivated: number }>
  history: { latestCostRecordedAt(): Promise<string | null> }
  now?: () => Date
  force: boolean
}): Promise<CatalogueSyncOutcome> {
  const now = input.now ?? (() => new Date())
  const currentNow = now()
  const intervalSeconds = CATALOGUE_SYNC_INTERVAL_SECONDS
  const lastSampledAt = await input.history.latestCostRecordedAt()

  if (!input.force && !isCatalogueSyncDue(lastSampledAt, currentNow, intervalSeconds)) {
    const nextDueAt =
      lastSampledAt === null
        ? null
        : new Date(Date.parse(lastSampledAt) + intervalSeconds * 1000).toISOString()
    return {
      skipped: true,
      intervalSeconds,
      lastSampledAt,
      nextDueAt,
      results: [],
    }
  }

  const results: { game: string; synced: number; deactivated: number }[] = []
  for (const game of CATALOGUE_GAMES) {
    const result = await input.sync(game)
    results.push({ game, ...result })
  }

  return {
    skipped: false,
    intervalSeconds,
    lastSampledAt,
    nextDueAt: new Date(currentNow.getTime() + intervalSeconds * 1000).toISOString(),
    results,
  }
}
