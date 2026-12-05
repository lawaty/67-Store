import type { SettingsRepository } from "@/shared/settings-repository"
import {
  type PricingRules,
  pricingRules,
  parsePricingRules,
  serializePricingRules,
} from "@/ordering/domain/pricing-rules"

export function pricingRulesKey(game: string): string {
  const trimmed = game.trim()
  if (trimmed === "") {
    throw new RangeError()
  }
  return `pricing-rules:${trimmed}`
}

export async function readPricingRules(
  settings: SettingsRepository,
  game: string,
): Promise<PricingRules> {
  return parsePricingRules(await settings.get(pricingRulesKey(game)))
}

export async function savePricingRules(
  settings: SettingsRepository,
  game: string,
  rules: PricingRules,
): Promise<void> {
  const validated = pricingRules(rules)
  await settings.set(pricingRulesKey(game), serializePricingRules(validated))
}
