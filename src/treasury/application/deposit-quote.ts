/**
 * Quotes the cash→coins pricing for a deposit: validates amount, resolves the
 * rate, and checks coin coverage, without recording anything.
 */
import { CurrencyCode, isCurrencyCode } from "../../shared/money"
import { USDT_MILLI_PER_USDT } from "../../shared/usdt"
import { Deposit, deposit, coinsForDeposit } from "../domain/deposit"
import { TreasuryService } from "./service"
import type { CoinSupplyRepository } from "@/wallet"
import { SettingsRepository } from "@/shared/settings-repository"
import { readDepositRate } from "@/treasury/application/deposit-settings"
import { readEgpRate } from "@/treasury/application/exchange-rate"
import { availableUsdtValue, sellableUsdtValue } from "../domain/wac"
import { reservedUsdtValue } from "../domain/coin-index"

export type DepositQuote = {
  readonly currency: CurrencyCode
  readonly amountValue: number
  readonly rateValue: number
  readonly coins: number
  readonly wacEgpValue: number
  readonly egpValue: number
  readonly coinValue: number
}

export type DepositQuoteFields = Pick<DepositQuote, "currency" | "amountValue" | "rateValue" | "coins" | "wacEgpValue" | "egpValue">

export type QuoteDepositOutcome =
  | { readonly ok: true; readonly quote: DepositQuote }
  | { readonly ok: false; readonly error: "amount" | "rate" | "coverage" | "balance" }

export function createQuoteDeposit(deps: {
  treasury: Pick<TreasuryService, "snapshot">
  coinSupply: CoinSupplyRepository
  recordedUsdt: () => Promise<number>
  liveUsdtValue?: () => Promise<number | null>
  settings: SettingsRepository
  coinValue: () => Promise<number>
}): (input: { readonly currency: CurrencyCode; readonly amountValue: number }) => Promise<QuoteDepositOutcome> {
  return async (input: {
    readonly currency: CurrencyCode
    readonly amountValue: number
  }): Promise<QuoteDepositOutcome> => {
    if (
      !isCurrencyCode(input.currency) ||
      !Number.isSafeInteger(input.amountValue) ||
      input.amountValue <= 0
    ) {
      return { ok: false, error: "amount" }
    }

    const snapshot = await deps.treasury.snapshot()

    let coinValue: number
    try {
      coinValue = await deps.coinValue()
    } catch (error) {
      if (error instanceof RangeError) {
        return { ok: false, error: "rate" }
      }
      throw error
    }

    let rate: number
    try {
      rate = await readDepositRate(deps.settings, input.currency, snapshot.wacEgpValue, coinValue)
    } catch (error) {
      if (error instanceof RangeError) {
        return { ok: false, error: "rate" }
      }
      throw error
    }

    let coins: number
    try {
      coins = coinsForDeposit(input.amountValue, rate)
    } catch (error) {
      if (error instanceof RangeError) {
        return { ok: false, error: "amount" }
      }
      throw error
    }
    if (coins === 0) {
      return { ok: false, error: "amount" }
    }

    let recordedUsdt: number
    try {
      recordedUsdt = await deps.recordedUsdt()
    } catch {
      return { ok: false, error: "balance" }
    }

    let outstanding: number
    try {
      outstanding = await deps.coinSupply.totalCoins()
    } catch {
      return { ok: false, error: "balance" }
    }

    const available = availableUsdtValue(recordedUsdt, reservedUsdtValue(outstanding, coinValue))
    let liveUsdtValue: number | null = null
    if (deps.liveUsdtValue) {
      try {
        liveUsdtValue = await deps.liveUsdtValue()
      } catch {
        liveUsdtValue = null
      }
    }
    const sellable = sellableUsdtValue(liveUsdtValue, available)
    if (reservedUsdtValue(coins, coinValue) > sellable) {
      return { ok: false, error: "coverage" }
    }

    let egpValue: number
    if (input.currency === "EGP") {
      egpValue = input.amountValue
    } else {
      egpValue = Math.round(
        (reservedUsdtValue(coins, coinValue) * Math.round((await readEgpRate(deps.settings)) * 100)) / USDT_MILLI_PER_USDT,
      )
    }

    const quote: DepositQuote = {
      currency: input.currency,
      amountValue: input.amountValue,
      rateValue: rate,
      coins,
      wacEgpValue: snapshot.wacEgpValue,
      egpValue,
      coinValue,
    }
    return { ok: true, quote }
  }
}

export function depositFromQuote(input: {
  readonly id: string
  readonly clientId: string
  readonly createdAt: string
  readonly quote: DepositQuoteFields
}): Deposit {
  return deposit({
    id: input.id,
    clientId: input.clientId,
    currency: input.quote.currency,
    amountValue: input.quote.amountValue,
    rateValue: input.quote.rateValue,
    coins: input.quote.coins,
    wacEgpValue: input.quote.wacEgpValue,
    egpValue: input.quote.egpValue,
    createdAt: input.createdAt,
  })
}
