/**
 * Computes and persists the coin index from product cost history after each
 * catalogue sync. Chained from the last indexed timestamp; no Prisma imports.
 */
import type { SettingsRepository } from "@/shared/settings-repository"
import type { CostHistoryReader } from "@/catalogue"
import { coinValue, nextCoinIndex } from "@/treasury/domain/coin-index"
import { readCoinIndex, writeCoinIndexRun, type CoinIndexState } from "./coin-index-settings"

export function createCoinIndexer(deps: {
  history: CostHistoryReader
  settings: SettingsRepository
}): () => Promise<CoinIndexState> {
  return async () => {
    const state = await readCoinIndex(deps.settings)
    const changes = await deps.history.listCostChangesSince(state.updatedAt)
    const move = nextCoinIndex(state.indexMicro, changes, state.capPercent)
    const latest = await deps.history.latestCostRecordedAt()
    if (latest === null) {
      return state
    }

    await writeCoinIndexRun(deps.settings, {
      indexMicro: move.indexMicro,
      capPercent: state.capPercent,
      updatedAt: latest,
      lastRun: {
        fromIndexMicro: move.fromIndexMicro,
        toIndexMicro: move.indexMicro,
        meanRatioPercent: move.meanRatioPercent,
        capped: move.capped,
        products: changes.length,
        at: latest,
      },
    })

    return {
      indexMicro: move.indexMicro,
      coinValue: coinValue(move.indexMicro),
      capPercent: state.capPercent,
      updatedAt: latest,
      lastRun: {
        fromIndexMicro: move.fromIndexMicro,
        toIndexMicro: move.indexMicro,
        meanRatioPercent: move.meanRatioPercent,
        capped: move.capped,
        products: changes.length,
        at: latest,
      },
    }
  }
}
