"use client"

import Link from "next/link"
import { Icon, type IconName } from "@/app/icons"
import type { Community } from "../_lib/mock"
import { useProto } from "../_lib/state"
import { pick, strings, compact } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

export function CommunityCard({ community, locale }: { community: Community; locale: Locale }) {
  const { isJoined, toggleJoin } = useProto()
  const joined = isJoined(community.slug)

  return (
    <div className="flex flex-col rounded-2xl border border-proto-line bg-proto-surface p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-proto-raised text-proto-blue">
          <Icon name={community.icon as IconName} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            href={`/prototype/c/${community.slug}`}
            className="block truncate font-semibold text-proto-ink hover:text-proto-blue"
          >
            {pick(community.name, locale)}
          </Link>
          <span className="text-xs text-proto-muted">
            {compact(community.members)} {pick(strings.shell.members, locale)}
          </span>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-proto-muted">
        {pick(community.description, locale)}
      </p>
      <button
        type="button"
        onClick={() => toggleJoin(community.slug)}
        className={
          "mt-3 rounded-xl px-3 py-1.5 text-sm font-semibold transition " +
          (joined ? "border border-proto-line text-proto-ink" : "bg-proto-blue text-white")
        }
      >
        {joined ? pick(strings.shell.joined, locale) : pick(strings.shell.join, locale)}
      </button>
    </div>
  )
}

export default CommunityCard
