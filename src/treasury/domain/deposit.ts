/**
 * Deposit value object and helpers: validates deposit records, converts
 * amount and rate to coins, and computes FX result in EGP value units.
 */
import { CurrencyCode } from "../../shared/money"

export type Deposit = {
  readonly id: string
  readonly clientId: string
  readonly currency: CurrencyCode
  readonly amountValue: number
  readonly rateValue: number
  readonly coins: number
  readonly wacEgpValue: number
  readonly egpValue: number
  readonly createdAt: string
}

export function deposit(input: Deposit): Deposit {
  if (typeof input !== "object" || input === null) {
    throw new RangeError()
  }
  if (typeof input.id !== "string" || typeof input.clientId !== "string" || typeof input.createdAt !== "string") {
    throw new RangeError()
  }
  const id = input.id.trim()
  const clientId = input.clientId.trim()
  const createdAt = input.createdAt.trim()
  if (id.length === 0 || clientId.length === 0 || createdAt.length === 0) {
    throw new RangeError()
  }

  const { currency, amountValue, rateValue, coins, wacEgpValue, egpValue } = input

  if (!Number.isSafeInteger(amountValue) || amountValue <= 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(rateValue) || rateValue <= 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(coins) || coins <= 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(wacEgpValue) || wacEgpValue < 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(egpValue) || egpValue < 0) {
    throw new RangeError()
  }

  return Object.freeze({
    id,
    clientId,
    currency,
    amountValue,
    rateValue,
    coins,
    wacEgpValue,
    egpValue,
    createdAt,
  })
}

export function coinsForDeposit(amountValue: number, rateValue: number): number {
  if (!Number.isSafeInteger(amountValue) || amountValue <= 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(rateValue) || rateValue <= 0) {
    throw new RangeError()
  }
  const result = Math.floor(amountValue / rateValue)
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}

export function fxResultEgpValue(d: Pick<Deposit, "coins" | "wacEgpValue" | "egpValue">): number {
  if (typeof d !== "object" || d === null) {
    throw new RangeError()
  }
  const { coins, wacEgpValue, egpValue } = d
  const product = coins * wacEgpValue
  const result = egpValue - product
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}
