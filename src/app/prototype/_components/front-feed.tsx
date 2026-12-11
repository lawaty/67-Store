"use client"

import { useState } from "react"
import { useProto } from "../_lib/state"
import { posts as seedPosts } from "../_lib/mock"
import type { Post } from "../_lib/mock"
import { SortTabs, type SortKey } from "./sort-tabs"
import { CommunityChips } from "./community-chips"
import { SignInBanner } from "./sign-in-banner"
import { PostList } from "./post-list"
import type { Locale } from "@/i18n/locale"

function ageHours(post: Post): number {
  return (Date.now() - new Date(post.createdAt).getTime()) / 3600000
}

function sortPosts(list: Post[], sort: SortKey): Post[] {
  const arr = [...list]
  if (sort === "new") {
    return arr.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }
  if (sort === "top") {
    return arr.sort((a, b) => b.score - a.score)
  }
  return arr.sort((a, b) => (b.score - ageHours(b)) - (a.score - ageHours(a)))
}

export function FrontFeed({ locale }: { locale: Locale }) {
  const proto = useProto()
  const [sort, setSort] = useState<SortKey>("hot")
  const [community, setCommunity] = useState<string | null>(null)

  const base = proto.feed ?? proto.posts ?? seedPosts
  const filtered = community ? base.filter((p) => p.community === community) : base
  const sorted = sortPosts(filtered, sort)

  return (
    <section className="space-y-4">
      <SignInBanner locale={locale} />
      <SortTabs value={sort} onChange={setSort} locale={locale} />
      <CommunityChips value={community} onChange={setCommunity} locale={locale} />
      <PostList posts={sorted} locale={locale} />
    </section>
  )
}

export default FrontFeed
