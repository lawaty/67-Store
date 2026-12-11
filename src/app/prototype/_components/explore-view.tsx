"use client"

import { useState } from "react"
import { Icon } from "@/app/icons"
import { communities } from "../_lib/mock"
import { pick, strings } from "../_lib/strings"
import { CommunityCard } from "./community-card"
import type { Locale } from "@/i18n/locale"

export function ExploreView({ locale }: { locale: Locale }) {
  const [q, setQ] = useState("")
  const query = q.trim().toLowerCase()
  const list = query
    ? communities.filter(
        (c) =>
          pick(c.name, locale).toLowerCase().includes(query) ||
          c.slug.includes(query) ||
          pick(c.description, locale).toLowerCase().includes(query),
      )
    : communities

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-proto-ink">{pick(strings.explore.title, locale)}</h1>
        <p className="text-sm text-proto-muted">{pick(strings.explore.subtitle, locale)}</p>
      </div>

      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-proto-muted">
          <Icon name="search" size={16} />
        </span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={pick(strings.explore.search, locale)}
          className="w-full rounded-xl border border-proto-line bg-proto-surface py-2 ps-9 pe-3 text-sm text-proto-ink outline-none focus:border-proto-blue"
        />
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-proto-muted">{pick(strings.explore.noResults, locale)}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((c) => (
            <CommunityCard key={c.slug} community={c} locale={locale} />
          ))}
        </div>
      )}
    </div>
  )
}

export default ExploreView
