"use client"

import { useState } from "react"
import { Icon } from "@/app/icons"
import { userByHandle } from "../_lib/mock"
import type { Comment } from "../_lib/mock"
import { useProto } from "../_lib/state"
import { pick, strings, timeAgo, compact } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

const SORTS = [
  { key: "best", label: strings.postDetail.sortBest },
  { key: "new", label: strings.postDetail.sortNew },
  { key: "top", label: strings.postDetail.sortTop },
] as const

type SortKey = (typeof SORTS)[number]["key"]

export function CommentThread({ postId, locale }: { postId: string; locale: Locale }) {
  const proto = useProto()
  const [sort, setSort] = useState<SortKey>("best")
  const [draft, setDraft] = useState("")

  const all = proto.commentsByPost(postId)
  const ordered = [...all].sort((a, b) => {
    if (sort === "new") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    return b.score - a.score
  })
  const roots = ordered.filter((c) => c.parentId === null)
  const childrenOf = (id: string) => ordered.filter((c) => c.parentId === id)

  const submit = () => {
    if (!draft.trim() || proto.isGuest) return
    proto.addComment({ postId, parentId: null, body: { en: draft, ar: draft } })
    setDraft("")
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-proto-ink">
          {pick(strings.postDetail.comments, locale)}{" "}
          <span className="text-proto-muted">({all.length})</span>
        </h2>
        <div className="flex gap-1 text-xs">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSort(s.key)}
              aria-pressed={sort === s.key}
              className={
                "rounded-full px-2 py-1 font-medium " +
                (sort === s.key
                  ? "bg-proto-raised text-proto-ink"
                  : "text-proto-muted hover:text-proto-ink")
              }
            >
              {pick(s.label, locale)}
            </button>
          ))}
        </div>
      </div>

      {proto.isGuest ? (
        <button
          type="button"
          onClick={proto.signIn}
          className="w-full rounded-xl border border-dashed border-proto-line p-3 text-sm text-proto-muted hover:text-proto-ink"
        >
          {pick(strings.postDetail.signInToComment, locale)}
        </button>
      ) : (
        <div className="rounded-xl border border-proto-line bg-proto-surface p-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={pick(strings.postDetail.addComment, locale)}
            rows={2}
            className="w-full resize-none bg-transparent text-sm text-proto-ink outline-none"
          />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={submit}
              disabled={!draft.trim()}
              className="rounded-lg bg-proto-blue px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              {pick(strings.postDetail.comment, locale)}
            </button>
          </div>
        </div>
      )}

      {roots.length === 0 ? (
        <p className="text-sm text-proto-muted">{pick(strings.postDetail.noComments, locale)}</p>
      ) : (
        <div className="space-y-3">
          {roots.map((c) => (
            <CommentNode
              key={c.id}
              comment={c}
              childrenOf={childrenOf}
              postId={postId}
              locale={locale}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function CommentNode({
  comment,
  childrenOf,
  postId,
  locale,
}: {
  comment: Comment
  childrenOf: (id: string) => Comment[]
  postId: string
  locale: Locale
}) {
  const proto = useProto()
  const author = userByHandle(comment.author)
  const [replying, setReplying] = useState(false)
  const [draft, setDraft] = useState("")
  const kids = childrenOf(comment.id)
  const vote = proto.getVote(comment.id)

  const submit = () => {
    if (!draft.trim()) return
    proto.addComment({ postId, parentId: comment.id, body: { en: draft, ar: draft } })
    setDraft("")
    setReplying(false)
  }

  return (
    <div className="rounded-xl border border-proto-line bg-proto-surface p-3">
      <div className="flex items-center gap-2 text-xs text-proto-muted">
        <span className="font-medium text-proto-ink">
          {author ? pick(author.displayName, locale) : comment.author}
        </span>
        <span>•</span>
        <span>{timeAgo(comment.createdAt, locale)}</span>
      </div>
      <p className="mt-1 text-sm text-proto-ink/90">{pick(comment.body, locale)}</p>
      <div className="mt-2 flex items-center gap-3 text-xs text-proto-muted">
        <button
          type="button"
          onClick={() => proto.vote(comment.id, 1)}
          aria-pressed={vote === 1}
          aria-label={pick(strings.feed.vote.up, locale)}
          className="inline-flex items-center gap-1 hover:text-proto-ink"
        >
          <span className="inline-block rotate-180 rtl:scale-x-[-1]">
            <Icon name="chevron-down" size={12} />
          </span>
          <span className="num">{compact(comment.score)}</span>
        </button>
        <button
          type="button"
          onClick={() => proto.gem(comment.id)}
          aria-label={pick(strings.feed.vote.gem, locale)}
          className="inline-flex items-center gap-1 text-proto-cyan"
        >
          <Icon name="gem" size={12} />
        </button>
        {!proto.isGuest && (
          <button
            type="button"
            onClick={() => setReplying((v) => !v)}
            className="font-medium hover:text-proto-ink"
          >
            {pick(strings.postDetail.reply, locale)}
          </button>
        )}
      </div>

      {replying && (
        <div className="mt-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            className="w-full resize-none rounded-lg border border-proto-line bg-proto-bg p-2 text-sm text-proto-ink outline-none"
          />
          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReplying(false)}
              className="text-xs text-proto-muted"
            >
              {pick(strings.composer.cancel, locale)}
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!draft.trim()}
              className="rounded-lg bg-proto-blue px-2 py-1 text-xs font-semibold text-white disabled:opacity-40"
            >
              {pick(strings.postDetail.reply, locale)}
            </button>
          </div>
        </div>
      )}

      {kids.length > 0 && (
        <div className="mt-2 space-y-2 border-s border-proto-line ps-2">
          {kids.map((k) => (
            <CommentNode
              key={k.id}
              comment={k}
              childrenOf={childrenOf}
              postId={postId}
              locale={locale}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default CommentThread
