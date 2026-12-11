"use client"

import { pick, strings } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

export type SortKey = "hot" | "new" | "top"

export function SortTabs({
  value,
  onChange,
  locale,
  sort,
  onSort,
}: {
  value?: SortKey
  onChange?: (value: SortKey) => void
  sort?: SortKey
  onSort?: (value: SortKey) => void
  locale: Locale
}) {
  const current = value ?? sort ?? "hot"
  const set = onChange ?? onSort ?? (() => {})
  const tabs: SortKey[] = ["hot", "new", "top"]

  return (
    <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label={pick(strings.feed.sort.hot, locale)}>
      {tabs.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={current === key}
          onClick={() => set(key)}
          className={
            "rounded-full border px-3 py-1 text-sm font-medium transition-colors " +
            (current === key
              ? "border-proto-blue bg-proto-blue/10 text-proto-blue"
              : "border-proto-line bg-proto-surface text-proto-muted hover:text-proto-ink")
          }
        >
          {pick(strings.feed.sort[key], locale)}
        </button>
      ))}
    </div>
  )
}

export default SortTabs
