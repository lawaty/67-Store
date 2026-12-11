"use client"

import { communities } from "../_lib/mock"
import { pick, strings } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

export function CommunityChips({
  value,
  onChange,
  active,
  onSelect,
  selected,
  locale,
}: {
  value?: string | null
  onChange?: (value: string | null) => void
  active?: string | null
  onSelect?: (value: string | null) => void
  selected?: string | null
  locale: Locale
}) {
  const current = value ?? active ?? selected ?? null
  const set = onChange ?? onSelect ?? (() => {})

  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="list">
      <button
        type="button"
        role="button"
        aria-pressed={current === null}
        onClick={() => set(null)}
        className={
          "shrink-0 rounded-full border px-3 py-1 text-sm font-medium transition-colors " +
          (current === null
            ? "border-proto-blue bg-proto-blue/10 text-proto-blue"
            : "border-proto-line bg-proto-surface text-proto-muted hover:text-proto-ink")
        }
      >
        {pick(strings.feed.chips.all, locale)}
      </button>
      {communities.map((c) => (
        <button
          key={c.slug}
          type="button"
          role="button"
          aria-pressed={current === c.slug}
          onClick={() => set(c.slug)}
          className={
            "shrink-0 rounded-full border px-3 py-1 text-sm font-medium transition-colors " +
            (current === c.slug
              ? "border-proto-blue bg-proto-blue/10 text-proto-blue"
              : "border-proto-line bg-proto-surface text-proto-muted hover:text-proto-ink")
          }
        >
          {pick(c.name, locale)}
        </button>
      ))}
    </div>
  )
}

export default CommunityChips
