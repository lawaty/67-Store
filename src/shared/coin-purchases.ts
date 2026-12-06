/**
 * Runtime flag for customer coin purchases through the payment gateway.
 * Reads ./coin-purchases-enabled (override: COIN_PURCHASES_FILE), falling back
 * to the env value. A missing file leaves purchases OFF when the fallback is
 * false; the file's mtime is cached like the other runtime flags.
 */
import { readRuntimeFlag } from "./runtime-flag"

export function coinPurchasesEnabled(envValue: boolean): boolean {
  return readRuntimeFlag("coin-purchases-enabled", envValue, "COIN_PURCHASES_FILE")
}
