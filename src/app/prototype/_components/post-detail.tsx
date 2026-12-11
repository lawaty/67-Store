"use client"

import Link from "next/link"
import { Icon } from "@/app/icons"
import { postById, userByHandle, communityBySlug } from "../_lib/mock"
import { useProto } from "../_lib/state"
import { pick, strings, timeAgo, compact } from "../_lib/strings"
import { CommentThread } from "./comment-thread"
import type { Locale } from "@/i18n/locale"

export function PostDetail({ id, locale }: { id: string; locale: Locale }) {
  const proto = useProto()
  const post = proto.posts.find((p) => p.id === id) ?? postById(id)

  if (!post) {
    return (
      <div className="rounded-2xl border border-proto-line bg-proto-surface p-8 text-center">
        <p className="text-proto-muted">{pick(strings.postDetail.notFound, locale)}</p>
        <Link href="/prototype" className="mt-3 inline-block text-sm font-medium text-proto-blue">
          {pick(strings.postDetail.back, locale)}
        </Link>
      </div>
    )
  }

  const live = proto.posts.find((p) => p.id === post.id) ?? post
  const author = userByHandle(live.author)
  const community = communityBySlug(live.community)
  const vote = proto.getVote(live.id)
  const gemmed = proto.hasGem(live.id)

  return (
    <div className="space-y-4">
      <Link
        href="/prototype"
        className="inline-flex items-center gap-1 text-sm text-proto-muted hover:text-proto-ink"
      >
        <span className="inline-block rtl:rotate-180">
          <Icon name="chevron-left" size={16} />
        </span>
        {pick(strings.postDetail.back, locale)}
      </Link>

      <article className="rounded-2xl border border-proto-line bg-proto-surface p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-proto-muted">
          {community && (
            <Link
              href={`/prototype/c/${community.slug}`}
              className="font-medium text-proto-blue hover:underline"
            >
              {pick(community.name, locale)}
            </Link>
          )}
          <span>•</span>
          {author && (
            <Link
              href={`/prototype/u/${author.handle}`}
              className="font-medium text-proto-ink hover:text-proto-blue"
            >
              {pick(author.displayName, locale)}
            </Link>
          )}
          <span>•</span>
          <span>{timeAgo(live.createdAt, locale)}</span>
          <span className="rounded-full bg-proto-raised px-2 py-0.5 text-[10px] font-semibold">
            {live.flair}
          </span>
        </div>

        <h1 className="mt-2 text-xl font-bold text-proto-ink">{pick(live.title, locale)}</h1>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-proto-ink/90">
          {pick(live.body, locale)}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-proto-line pt-3 text-sm">
          <div className="flex items-center gap-1 rounded-full border border-proto-line px-1">
            <button
              type="button"
              aria-label={pick(strings.feed.vote.up, locale)}
              aria-pressed={vote === 1}
              onClick={() => proto.vote(live.id, 1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-proto-muted hover:bg-proto-raised"
            >
              <span className="inline-block rotate-180 rtl:scale-x-[-1]">
                <Icon name="chevron-down" size={16} />
              </span>
            </button>
            <span className="num font-bold text-proto-ink">{compact(live.score)}</span>
            <button
              type="button"
              aria-label={pick(strings.feed.vote.down, locale)}
              aria-pressed={vote === -1}
              onClick={() => proto.vote(live.id, -1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-proto-muted hover:bg-proto-raised"
            >
              <span className="inline-block rtl:scale-x-[-1]">
                <Icon name="chevron-down" size={16} />
              </span>
            </button>
          </div>

          <button
            type="button"
            aria-label={pick(strings.feed.vote.gem, locale)}
            aria-pressed={gemmed}
            onClick={() => proto.gem(live.id)}
            className="inline-flex items-center gap-1 text-proto-cyan"
          >
            <Icon name="gem" size={16} />
            <span className="num">{compact(live.gems)}</span>
          </button>

          <span className="inline-flex items-center gap-1 text-proto-muted">
            <Icon name="chat" size={16} />
            <span className="num">{compact(live.commentCount)}</span>
          </span>
        </div>
      </article>

      <CommentThread postId={live.id} locale={locale} />
    </div>
  )
}

export default PostDetail
