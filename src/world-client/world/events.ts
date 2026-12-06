import type { MessageKey } from "@/i18n/dictionary"

export type WorldEvent = {
  readonly titleKey: MessageKey
  readonly bodyKey: MessageKey
  readonly tone: string
}

export const WORLD_EVENTS: readonly WorldEvent[] = [
  { titleKey: "home.city.event1.title", bodyKey: "home.city.event1.body", tone: "#22d3ee" },
  { titleKey: "home.city.event2.title", bodyKey: "home.city.event2.body", tone: "#fbbf24" },
  { titleKey: "home.city.event3.title", bodyKey: "home.city.event3.body", tone: "#e879f9" },
] as const
