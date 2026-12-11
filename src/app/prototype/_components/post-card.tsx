"use client"

import Link from "next/link"
import { useProto } from "../_lib/state"
import { userByHandle, communityBySlug } from "../_lib/mock"
import { pick, strings, timeAgo, compact } from "../_lib/strings"
import { Icon } from "@/app/icons"
import type { Locale } from "@/i18n/locale"
import type { Post } from "../_lib/mock"

export function PostCard({ post, locale }: { post: Post; locale?: Locale }) {
  const proto = useProto()
  const loc = (locale ?? proto.locale ?? "en") as Locale
  const livePost = proto.posts?.find((p) => p.id === post.id) ?? post
  const author = userByHandle(livePost.author)
  const community = communityBySlug(livePost.community)
  const vote = proto.getVote(post.id)
  const gemmed = proto.hasGem(post.id)

  const flairColors: Record<string, string> = {
    Guide: "bg-proto-gold/15 text-proto-gold",
    LFG: "bg-proto-blue/15 text-proto-blue",
    Coach: "bg-proto-cyan/15 text-proto-cyan",
    Question: "bg-proto-fire/15 text-proto-fire",
    Highlight: "bg-proto-danger/15 text-proto-danger",
  }

  return (
    <article className="rounded-2xl border border-proto-line bg-proto-surface p-4 shadow-sm transition hover:border-proto-blue/30">
      <div className="flex items-start gap-3">
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            aria-label={pick(strings.feed.vote.up, loc)}
            aria-pressed={vote === 1}
            onClick={() => proto.vote(post.id, 1)}
            className="btn-icon"
          >
            <span className="inline-block rotate-180 rtl:scale-x-[-1]">
              <Icon name="chevron-down" size={16} />
            </span>
          </button>
          <span className="text-sm font-bold text-proto-ink num">{compact(livePost.score)}</span>
          <button
            type="button"
            aria-label={pick(strings.feed.vote.down, loc)}
            aria-pressed={vote === -1}
            onClick={() => proto.vote(post.id, -1)}
            className="btn-icon"
          >
            <span className="inline-block rtl:scale-x-[-1]">
              <Icon name="chevron-down" size={16} />
            </span>
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-proto-muted">
            {community ? (
              <Link
                href={`/prototype/c/${community.slug}`}
                className="font-medium text-proto-ink hover:text-proto-blue"
              >
                {pick(community.name, loc)}
              </Link>
            ) : (
              <span className="font-medium text-proto-ink">{livePost.community}</span>
            )}
            <span>•</span>
            {author ? (
              <Link
                href={`/prototype/u/${author.handle}`}
                className="font-medium text-proto-ink hover:text-proto-blue"
              >
                {pick(author.displayName, loc)}
              </Link>
            ) : (
              <span className="font-medium text-proto-ink">{livePost.author}</span>
            )}
            <span>•</span>
            <span>{timeAgo(livePost.createdAt, loc)}</span>
            <span
              className={
                "rounded-full px-2 py-0.5 text-[10px] font-semibold " +
                (flairColors[livePost.flair] ?? "bg-proto-raised text-proto-muted")
              }
            >
              {livePost.flair}
            </span>
          </div>

          <Link href={`/prototype/p/${livePost.id}`} className="block">
            <h3 className="mt-1 text-base font-semibold text-proto-ink hover:text-proto-blue">
              {pick(livePost.title, loc)}
            </h3>
            <p className="mt-1 line-clamp-2 text-sm text-proto-muted">{pick(livePost.body, loc)}</p>
          </Link>

          <div className="mt-3 flex items-center gap-4 text-xs text-proto-muted">
            <button
              type="button"
              aria-label={pick(strings.feed.vote.gem, loc)}
              aria-pressed={gemmed}
              onClick={() => proto.gem(post.id)}
              className="inline-flex items-center gap-1 text-proto-cyan"
            >
              <span className="text-proto-cyan">
                <Icon name="gem" size={14} />
              </span>
              <span className="num">{compact(livePost.gems)}</span>
            </button>
            <Link
              href={`/prototype/p/${livePost.id}`}
              className="inline-flex items-center gap-1 hover:text-proto-ink"
            >
              <Icon name="chat" size={14} />
              <span className="num">{compact(livePost.commentCount)}</span>
              <span>{pick(strings.feed.card.comments, loc)}</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}

export default PostCard
