/**
 * Public post detail page at /post/[id]. Shows the post and its comments; missing
 * posts resolve to notFound().
 */
import Link from "next/link"
import { notFound } from "next/navigation"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import type { ContentCommentDto, ContentPostDto } from "@/api/content"
import { CommentForm } from "./comment-form"
import { CommentItem } from "./comment-item"
import { PostDetailActions } from "./post-detail-actions"
import { Avatar } from "@/app/avatar"
import { getLocale } from "@/i18n/server"
import { t } from "@/i18n/dictionary"

export const dynamic = "force-dynamic"

function formatCreatedAt(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toISOString().slice(0, 10)
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const api = await serverApi()
  const locale = await getLocale()

  const post = await api.get<ContentPostDto>(`/api/content/posts/${encodeURIComponent(id)}`).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  })

  const comments = await api.get<ContentCommentDto[]>(`/api/content/posts/${encodeURIComponent(id)}/comments`)

  return (
    <main className="page pb-24">
      <div className="mx-auto max-w-2xl">
        <section className="card">
          <div className="card-body">
            <p className="eyebrow">{t(locale, "postDetail.kicker")}</p>
            <h1 className="display-2 mt-2">Post detail</h1>

            <div className="mt-4 flex items-start gap-3">
              <Avatar name={post.author.displayName} size="md" />
              <div className="min-w-0 flex-1">
                <Link className="font-semibold text-ink hover:text-ember" href={`/u/${post.author.handle}`}>
                  @{post.author.handle}
                </Link>
                <p className="text-xs text-muted">{formatCreatedAt(post.createdAt)}</p>
              </div>
            </div>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink">{post.body}</p>

            {post.mediaUrl ? (
              <div className="mt-4 overflow-hidden rounded-2xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.mediaUrl} alt="Post media" className="h-auto w-full object-contain" loading="lazy" />
              </div>
            ) : null}

            <PostDetailActions post={post} locale={locale} />
          </div>
        </section>

        <section className="card mt-6">
          <div className="card-body">
            <h2 className="eyebrow">{t(locale, "postDetail.comments")}</h2>
            {comments.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No comments yet.</p>
            ) : (
              <ul className="mt-3 space-y-4">
                {comments.map((comment) => (
                  <CommentItem key={comment.id} comment={comment} locale={locale} />
                ))}
              </ul>
            )}

            <CommentForm postId={post.id} locale={locale} />
          </div>
        </section>
      </div>
    </main>
  )
}
