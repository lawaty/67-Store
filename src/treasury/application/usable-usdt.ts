/**
 * Reads the available USDT (recorded treasury funds minus coins
 * outstanding), in milli-USDT — the single composed home for that fact.
 */
import { availableUsdtValue } from "../domain/wac"
import { reservedUsdtValue } from "../domain/coin-index"

export type AvailableUsdtDeps = {
  readonly recordedUsdt: () => Promise<number>
  readonly coinsOutstanding: () => Promise<number>
  readonly coinValue: () => Promise<number>
  readonly reserveUsdtValue?: () => Promise<number>
}

export async function readAvailableUsdtValue(deps: AvailableUsdtDeps): Promise<number> {
  const [recorded, coins, coinValue] = await Promise.all([
    deps.recordedUsdt(),
    deps.coinsOutstanding(),
    deps.coinValue(),
  ])
  const reserve = deps.reserveUsdtValue ? await deps.reserveUsdtValue() : 0
  return availableUsdtValue(recorded, reservedUsdtValue(coins, coinValue) + reserve)
}
