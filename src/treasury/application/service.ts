/**
 * Coordinates treasury operations: snapshots, funding, and order consumption
 * over funding/consumption stores.
 */
import { Funding, funding } from "../domain/funding"
import { ConsumptionRepository } from "../ports/consumption-repository"
import { FundingRepository } from "../ports/funding-repository"
import { TreasuryConsumption, treasuryConsumption } from "../domain/consumption"
import { proRataBasisEgpValue, wacEgpValue } from "../domain/wac"

export type TreasurySnapshot = {
  readonly usdtValue: number
  readonly basisEgpValue: number
  readonly wacEgpValue: number
}

export type TreasuryRepositories = {
  fundings: FundingRepository
  consumptions: ConsumptionRepository
}

export type RunInTreasuryTransaction = <T>(
  fn: (repos: TreasuryRepositories) => Promise<T>,
) => Promise<T>

export type TreasuryService = {
  snapshot(): Promise<TreasurySnapshot>
  recordFunding(input: Omit<Funding, "id" | "createdAt">): Promise<Funding>
  consumeForOrder(input: { orderId: string; costUsdtValue: number }): Promise<TreasuryConsumption>
}

export function createTreasuryService(
  deps: TreasuryRepositories & { newId: () => string; now: () => string; runInTransaction?: RunInTreasuryTransaction },
): TreasuryService {
  const defaultRepos: TreasuryRepositories = {
    fundings: deps.fundings,
    consumptions: deps.consumptions,
  }
  const runInTransaction: RunInTreasuryTransaction =
    deps.runInTransaction ?? ((fn) => fn(defaultRepos))

  const computeSnapshot = async (repos: TreasuryRepositories = defaultRepos): Promise<TreasurySnapshot> => {
    const [fundingTotals, consumptionTotals] = await Promise.all([
      repos.fundings.totals(),
      repos.consumptions.totals(),
    ])
    const usdtValue = fundingTotals.usdtValue - consumptionTotals.usdtValue
    if (usdtValue < 0) {
      throw new RangeError()
    }
    if (usdtValue === 0) {
      return Object.freeze({ usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0 })
    }
    // WAC is a function of the funding lots only; spending cannot move it.
    const wac = wacEgpValue({
      usdtValue: fundingTotals.usdtValue,
      basisEgpValue: fundingTotals.basisEgpValue,
    })
    // Remaining EGP basis is the pro-rata share of the funding basis for the USDT still held.
    const basis = proRataBasisEgpValue(usdtValue, {
      usdtValue: fundingTotals.usdtValue,
      basisEgpValue: fundingTotals.basisEgpValue,
    })
    return Object.freeze({ usdtValue, basisEgpValue: basis, wacEgpValue: wac })
  }

  return {
    snapshot: () => computeSnapshot(),
    recordFunding: async (input: Omit<Funding, "id" | "createdAt">): Promise<Funding> => {
      const lot = funding({ ...input, id: deps.newId(), createdAt: deps.now() })
      await defaultRepos.fundings.append(lot)
      return lot
    },
    consumeForOrder: async (input) =>
      runInTransaction(async (repos) => {
        const existing = await repos.consumptions.findByOrder(input.orderId)
        if (existing !== null) {
          return existing
        }
        const snap = await computeSnapshot(repos)
        if (input.costUsdtValue > snap.usdtValue) {
          throw new RangeError("Insufficient treasury")
        }
        const basisEgpValue = proRataBasisEgpValue(input.costUsdtValue, snap)
        const consumption = treasuryConsumption({
          id: deps.newId(),
          orderId: input.orderId,
          usdtValue: input.costUsdtValue,
          basisEgpValue,
          wacEgpValue: snap.wacEgpValue,
          createdAt: deps.now(),
        })
        await repos.consumptions.append(consumption)
        return consumption
      }),
  }
}
