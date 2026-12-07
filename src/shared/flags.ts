/**
 * Product-track runtime flags. Each is off by default and can be flipped at
 * runtime via a flag file (or its env-key override) without a restart.
 */
import { readRuntimeFlag } from "./runtime-flag"

export function isSocialEnabled(envValue: boolean): boolean {
  return readRuntimeFlag("social-enabled", envValue, "SOCIAL_ENABLED")
}

export function isIngestEnabled(envValue: boolean): boolean {
  return readRuntimeFlag("ingest-enabled", envValue, "INGEST_ENABLED")
}

export function isCostLedgerEnabled(envValue: boolean): boolean {
  return readRuntimeFlag("cost-ledger-enabled", envValue, "COST_LEDGER_ENABLED")
}
