"use client"

import Link from "next/link"
import { Icon, type IconName } from "@/app/icons"
import { communities } from "../_lib/mock"
import { useProto } from "../_lib/state"
import { pick, strings, compact } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

export function RightRail({ locale }: { locale: Locale }) {
  const { isJoined, toggleJoin } = useProto()

  return (
    <aside className="hidden w-72 shrink-0 xl:block">
      <div className="sticky top-20 space-y-4">
        <section className="rounded-2xl border border-proto-line bg-proto-surface p-4">
          <h2 className="text-sm font-semibold text-proto-ink">
            {pick(strings.shell.about, locale)}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-proto-muted">
            {pick(strings.shell.aboutBody, locale)}
          </p>
        </section>

        <section className="rounded-2xl border border-proto-line bg-proto-surface p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-proto-ink">
              {pick(strings.shell.trending, locale)}
            </h2>
            <Link href="/prototype/explore" className="text-xs font-medium text-proto-blue">
              {pick(strings.shell.viewAll, locale)}
            </Link>
          </div>
          <ul className="space-y-2">
            {communities.slice(0, 4).map((c) => {
              const joined = isJoined(c.slug)
              return (
                <li key={c.slug} className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-proto-raised text-proto-blue">
                    <Icon name={c.icon as IconName} size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/prototype/c/${c.slug}`}
                      className="block truncate text-sm font-medium text-proto-ink hover:text-proto-blue"
                    >
                      {pick(c.name, locale)}
                    </Link>
                    <span className="text-xs text-proto-muted">
                      {compact(c.members)} {pick(strings.shell.members, locale)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleJoin(c.slug)}
                    className={
                      "shrink-0 rounded-lg px-2 py-1 text-xs font-semibold " +
                      (joined
                        ? "border border-proto-line text-proto-ink"
                        : "bg-proto-blue text-white")
                    }
                  >
                    {joined ? pick(strings.shell.joined, locale) : pick(strings.shell.join, locale)}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <p className="px-2 text-xs text-proto-muted">{pick(strings.shell.footer, locale)}</p>
      </div>
    </aside>
  )
}

export default RightRail
