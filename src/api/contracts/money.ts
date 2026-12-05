/**
 * Defines the money boundary shape exchanged by the API.
 * Amounts are represented as integer value units with an explicit currency code.
 */
import type { CurrencyCode } from "@/shared/money"

export type MoneyDto = { readonly value: number; readonly currency: CurrencyCode }
