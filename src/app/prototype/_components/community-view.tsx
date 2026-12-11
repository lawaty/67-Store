"use client"

import { useState } from "react"
import Link from "next/link"
import { Icon, type IconName } from "@/app/icons"
import { communityBySlug } from "../_lib/mock"
import { useProto } from "../_lib/state"
import { pick, strings, compact } from "../_lib/strings"
import { PostList } from "./post-list"
import { SortTabs, type SortKey } from "./sort-tabs"
import type { Locale } from "@/i18n/locale"

export function CommunityView({ slug, locale }: { slug: string; locale: Locale }) {
  const proto = useProto()
  const [sort, setSort] = useState<SortKey>("hot")
  const community = communityBySlug(slug)

  if (!community) {
    return (
      <div className="rounded-2xl border border-proto-line bg-proto-surface p-8 text-center">
        <p className="text-proto-muted">{pick(strings.community.notFound, locale)}</p>
        <Link href="/prototype/explore" className="mt-3 inline-block text-sm font-medium text-proto-blue">
          {pick(strings.community.backToExplore, locale)}
        </Link>
      </div>
    )
  }

  const joined = proto.isJoined(community.slug)
  const base = proto.posts.filter((p) => p.community === community.slug)
  const posts = [...base].sort((a, b) => {
    if (sort === "new") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    if (sort === "top") return b.score - a.score
    return b.score - a.score
  })

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-proto-line bg-proto-surface">
        <div className="h-20 bg-gradient-to-r from-proto-blue to-proto-cyan" />
        <div className="p-4">
          <div className="-mt-10 flex items-end gap-3">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-proto-surface bg-proto-raised text-proto-blue">
              <Icon name={community.icon as IconName} size={28} />
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <h1 className="truncate text-lg font-bold text-proto-ink">
                {pick(community.name, locale)}
              </h1>
              <p className="text-xs text-proto-muted">
                c/{community.slug} · {compact(community.members)}{" "}
                {pick(strings.shell.members, locale)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => proto.toggleJoin(community.slug)}
              className={
                "shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition " +
                (joined ? "border border-proto-line text-proto-ink" : "bg-proto-blue text-white")
              }
            >
              {joined ? pick(strings.shell.joined, locale) : pick(strings.shell.join, locale)}
            </button>
          </div>
          <p className="mt-3 text-sm text-proto-muted">{pick(community.description, locale)}</p>
        </div>
      </div>

      <SortTabs value={sort} onChange={setSort} locale={locale} />

      {posts.length === 0 ? (
        <p className="text-sm text-proto-muted">{pick(strings.community.noPosts, locale)}</p>
      ) : (
        <PostList posts={posts} locale={locale} />
      )}
    </div>
  )
}

export default CommunityView
