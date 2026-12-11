/**
 * Shared post card used by the community feed and profile wall.
 * Server-rendered; interactive actions live in the client `PostCardActions`
 * boundary so the card stays renderable on the server.
 */
import Link from "next/link"
import { Avatar } from "@/app/avatar"
import { PostCardActions } from "@/app/post-card-actions"
import type { Locale } from "@/i18n/locale"

export type ContentPostDto = {
  id: string
  author: { handle: string; displayName: string }
  body: string
  mediaUrl: string | null
  createdAt: string
  editedAt: string | null
}

function formatCreatedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toISOString().slice(0, 10)
}

export function PostCard({ post, locale }: { post: ContentPostDto; locale: Locale }) {
  return (
    <li className="card">
      <div className="card-body">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex items-start gap-3">
            <Avatar name={post.author.displayName} size="sm" />
            <div className="min-w-0">
              <Link
                className="block rounded-xl transition hover:text-ember"
                href={`/u/${post.author.handle}`}
              >
                <p className="text-sm font-semibold text-ink">{post.author.displayName}</p>
                <p className="text-xs text-muted num" dir="ltr">
                  @{post.author.handle}
                </p>
              </Link>
            </div>
          </div>
          <p className="shrink-0 text-xs text-muted num" dir="ltr">
            {formatCreatedAt(post.createdAt)}
          </p>
        </div>

        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink">{post.body}</p>

        {post.mediaUrl ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-line">
            <img
              src={post.mediaUrl}
              alt="Post media"
              className="h-auto w-full object-cover"
              loading="lazy"
            />
          </div>
        ) : null}

        <PostCardActions post={post} locale={locale} />
      </div>
    </li>
  )
}
