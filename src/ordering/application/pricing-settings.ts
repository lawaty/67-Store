/**
 * Reads and writes markup settings. Pricing resolves a base markup per game
 * (with legacy tier fallback) unless overridden by a per-client override or VIP
 * curve.
 */
import { SettingsRepository } from "@/shared/settings-repository"
import { markup, Markup } from "../domain/pricing"
import type { MarkupLayer } from "../domain/pricing"
import {
  MarkupCurve,
  resolveMarkupPercent,
} from "../domain/vip-markup"
import {
  DEFAULT_LEVELS,
  LEVEL_COLORS,
  LEVEL_ICONS,
  defaultLevelsFor,
  levelAt,
  levelsToCurve,
  validateLevels,
  type Level,
  type LevelSet,
} from "../domain/level"
export const DEFAULT_MARKUP_PERCENT = 2000

export function markupBaseKey(game: string): string {
  return `markup:base:${game}`
}

function parsePercent(raw: string | null): number | null {
  if (raw === null) return null
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 0) return null
  return n
}

export async function readBaseMarkup(settings: SettingsRepository, game: string): Promise<Markup> {
  const base = parsePercent(await settings.get(markupBaseKey(game)))
  if (base !== null) return markup(base)
  const legacy = parsePercent(await settings.get(`markup:topup_client:${game}`))
  if (legacy !== null) return markup(legacy)
  return markup(DEFAULT_MARKUP_PERCENT)
}

export function vipMarkupKey(game: string): string {
  return `markup:vip:${game}`
}

export function parseVipLevels(raw: string | null | undefined): LevelSet | null {
  if (raw === null || raw === undefined) {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null
  }
  const obj = parsed as Record<string, unknown>
  if (Array.isArray(obj.levels)) {
    const levels: Level[] = []
    for (const item of obj.levels) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null
      }
      const rec = item as Record<string, unknown>
      if (
        typeof rec.key !== "string" ||
        typeof rec.coins !== "number" ||
        typeof rec.percent !== "number" ||
        typeof rec.title !== "string" ||
        typeof rec.icon !== "string" ||
        typeof rec.color !== "string"
      ) {
        return null
      }
      if (!(LEVEL_ICONS as readonly string[]).includes(rec.icon)) {
        return null
      }
      if (!(LEVEL_COLORS as readonly string[]).includes(rec.color)) {
        return null
      }
      levels.push({
        key: rec.key,
        coins: rec.coins,
        percent: rec.percent,
        title: rec.title,
        icon: rec.icon as Level["icon"],
        color: rec.color as Level["color"],
      })
    }
    try {
      validateLevels(levels)
    } catch {
      return null
    }
    return levels
  }
  if (Array.isArray(obj.breakpoints)) {
    const levels: Level[] = []
    for (let i = 0; i < obj.breakpoints.length; i++) {
      const item = obj.breakpoints[i]
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null
      }
      const rec = item as Record<string, unknown>
      if (typeof rec.coins !== "number" || typeof rec.percent !== "number") {
        return null
      }
      levels.push({
        key: `level_${i}`,
        coins: rec.coins,
        percent: rec.percent,
        title: DEFAULT_LEVELS[i]?.title ?? `Level ${i + 1}`,
        icon: (DEFAULT_LEVELS[i]?.icon ?? "sparkles") as Level["icon"],
        color: (DEFAULT_LEVELS[i]?.color ?? "sky") as Level["color"],
      })
    }
    try {
      validateLevels(levels)
    } catch {
      return null
    }
    return levels
  }
  return null
}

export async function readVipLevels(settings: SettingsRepository, game: string): Promise<LevelSet> {
  const raw = await settings.get(vipMarkupKey(game))
  const parsed = parseVipLevels(raw)
  if (parsed !== null) {
    return parsed
  }
  return defaultLevelsFor((await readBaseMarkup(settings, game)).percent)
}

export class FrozenLevelKeysError extends Error {
  readonly code = "frozen_level_keys" as const
  readonly keys: readonly string[]
  constructor(keys: readonly string[]) {
    super(`Frozen level keys: ${keys.join(", ")}`)
    this.name = "FrozenLevelKeysError"
    this.keys = keys
  }
}

export type SaveVipLevelsOptions = {
  readonly referencedLevelKeys?: (game: string) => Promise<readonly string[]>
}

export async function saveVipLevels(
  settings: SettingsRepository,
  game: string,
  levels: LevelSet,
  options?: SaveVipLevelsOptions,
): Promise<void> {
  validateLevels(levels)
  if (options?.referencedLevelKeys) {
    const referenced = await options.referencedLevelKeys(game)
    if (referenced.length > 0) {
      const nextKeys = new Set(levels.map((l) => l.key))
      const missing = referenced.filter((k) => !nextKeys.has(k))
      if (missing.length > 0) {
        throw new FrozenLevelKeysError(missing)
      }
    }
  }
  await settings.set(vipMarkupKey(game), JSON.stringify({ levels }))
}

export function parseVipMarkupCurve(raw: string | null | undefined): MarkupCurve | null {
  const levels = parseVipLevels(raw)
  return levels === null ? null : levelsToCurve(levels)
}

export async function readVipMarkupCurve(
  settings: SettingsRepository,
  game: string,
): Promise<MarkupCurve> {
  return levelsToCurve(await readVipLevels(settings, game))
}

export function markupOverrideKey(clientId: string): string {
  return `markup:override:${clientId}`
}

export type MarkupOverride = {
  readonly percent: number
  readonly note?: string
  readonly updatedAt: string
}

export function parseMarkupOverride(raw: string | null | undefined): MarkupOverride | null {
  if (raw === null || raw === undefined) {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null
  }
  const percent = (parsed as { percent?: unknown }).percent
  if (typeof percent !== "number" || !Number.isInteger(percent) || percent < 0) {
    return null
  }
  const updatedAt = (parsed as { updatedAt?: unknown }).updatedAt
  if (typeof updatedAt !== "string") {
    return null
  }
  const note = (parsed as { note?: unknown }).note
  if (note !== undefined && typeof note !== "string") {
    return null
  }
  const result: MarkupOverride = { percent, updatedAt }
  if (note !== undefined) {
    return { ...result, note }
  }
  return result
}

export async function readMarkupOverride(
  settings: SettingsRepository,
  clientId: string,
): Promise<MarkupOverride | null> {
  const raw = await settings.get(markupOverrideKey(clientId))
  return parseMarkupOverride(raw)
}

export type { MarkupLayer } from "../domain/pricing"
export type ResolvedMarkup = { readonly percent: number; readonly layer: MarkupLayer }

export async function resolveMarkup(
  settings: SettingsRepository,
  game: string,
  input: { clientId?: string | null; coinsConsumed: number },
): Promise<ResolvedMarkup> {
  let coinsConsumed = input.coinsConsumed
  if (!Number.isFinite(coinsConsumed) || coinsConsumed < 0) {
    coinsConsumed = 0
  }

  const clientId = input.clientId ?? null
  if (clientId !== null) {
    const override = await readMarkupOverride(settings, clientId)
    if (override !== null) {
      return { percent: override.percent, layer: "override" }
    }
  }

  const rawVip = await settings.get(vipMarkupKey(game))
  const parsedVip = parseVipLevels(rawVip)
  if (parsedVip !== null) {
    return {
      percent: resolveMarkupPercent(levelsToCurve(parsedVip), coinsConsumed),
      layer: "vip",
    }
  }

  const levels = await readVipLevels(settings, game)
  return {
    percent: resolveMarkupPercent(levelsToCurve(levels), coinsConsumed),
    layer: "base",
  }
}

export async function resolveLevelKey(
  settings: SettingsRepository,
  game: string,
  coinsConsumed: number,
): Promise<string> {
  const levels = await readVipLevels(settings, game)
  return levelAt(levels, coinsConsumed).key
}

export async function resolveClientMarkup(
  settings: SettingsRepository,
  game: string,
  input: { clientId: string | null; coinsConsumed: number },
): Promise<number> {
  return (await resolveMarkup(settings, game, input)).percent
}
