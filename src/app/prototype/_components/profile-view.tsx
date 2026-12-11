"use client"

import { useState } from "react"
import Link from "next/link"
import { Avatar } from "@/app/avatar"
import { postById, userByHandle } from "../_lib/mock"
import { useProto } from "../_lib/state"
import { pick, strings, timeAgo, compact } from "../_lib/strings"
import { PostCard } from "./post-card"
import type { Locale } from "@/i18n/locale"

export function ProfileView({ handle, locale }: { handle: string; locale: Locale }) {
  const proto = useProto()
  const [tab, setTab] = useState<"posts" | "comments">("posts")
  const user = userByHandle(handle)

  if (!user) {
    return (
      <div className="rounded-2xl border border-proto-line bg-proto-surface p-8 text-center text-proto-muted">
        {pick(strings.profile.notFound, locale)}
      </div>
    )
  }

  const posts = proto.posts.filter((p) => p.author === user.handle)
  const comments = proto.comments.filter((c) => c.author === user.handle)
  const karma =
    posts.reduce((n, p) => n + p.score, 0) + comments.reduce((n, c) => n + c.score, 0)
  const roleLabel =
    user.role === "coach"
      ? strings.profile.coach
      : user.role === "moderator"
        ? strings.profile.moderator
        : strings.profile.member

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-proto-line bg-proto-surface p-5">
        <div className="flex items-center gap-4">
          <Avatar name={pick(user.displayName, locale)} avatar={user.avatar} size="lg" />
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-proto-ink">{pick(user.displayName, locale)}</h1>
            <p className="text-sm text-proto-muted">u/{user.handle}</p>
            <span className="mt-1 inline-block rounded-full bg-proto-blue/10 px-2 py-0.5 text-[11px] font-semibold text-proto-blue">
              {pick(roleLabel, locale)}
            </span>
          </div>
          <div className="ms-auto shrink-0 text-center">
            <div className="num text-lg font-bold text-proto-ink">{compact(karma)}</div>
            <div className="text-xs text-proto-muted">{pick(strings.profile.karma, locale)}</div>
          </div>
        </div>
        <p className="mt-3 text-sm text-proto-muted">{pick(user.bio, locale)}</p>
      </div>

      <div className="flex gap-2">
        {(["posts", "comments"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            aria-pressed={tab === k}
            className={
              "rounded-full px-3 py-1 text-sm font-medium " +
              (tab === k ? "bg-proto-blue text-white" : "border border-proto-line text-proto-muted")
            }
          >
            {pick(strings.profile[k], locale)}
          </button>
        ))}
      </div>

      {tab === "posts" ? (
        posts.length === 0 ? (
          <p className="text-sm text-proto-muted">{pick(strings.profile.noPosts, locale)}</p>
        ) : (
          <div className="space-y-3">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} locale={locale} />
            ))}
          </div>
        )
      ) : comments.length === 0 ? (
        <p className="text-sm text-proto-muted">{pick(strings.profile.noComments, locale)}</p>
      ) : (
        <div className="space-y-2">
          {comments.map((c) => {
            const parent = proto.posts.find((p) => p.id === c.postId) ?? postById(c.postId)
            return (
              <Link
                key={c.id}
                href={`/prototype/p/${c.postId}`}
                className="block rounded-xl border border-proto-line bg-proto-surface p-3 hover:border-proto-blue/40"
              >
                <p className="text-sm text-proto-ink">{pick(c.body, locale)}</p>
                <p className="mt-1 text-xs text-proto-muted">
                  {parent ? pick(parent.title, locale) : "—"} · {timeAgo(c.createdAt, locale)}
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default ProfileView
