"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { Avatar } from "@/app/avatar"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { ReportDialog } from "@/app/(community)/report-dialog"
import { ReactionButton } from "./reaction-button"

type Comment = {
  id: string
  postId: string
  author: { handle: string; displayName: string }
  body: string
  createdAt: string | Date
}

type Props = {
  comment: Comment
  locale: Locale
}

function formatCreatedAt(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toISOString().slice(0, 10)
}

export function CommentItem({ comment, locale }: Props) {
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <li className="border-t border-line pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <Avatar name={comment.author.displayName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">
            <Link className="font-semibold text-ink hover:text-ember" href={`/u/${comment.author.handle}`}>
              @{comment.author.handle}
            </Link>
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{comment.body}</p>
          <p className="mt-1 text-xs text-muted">{formatCreatedAt(comment.createdAt)}</p>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <ReactionButton commentId={comment.id} locale={locale} />

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label={t(locale, "postDetail.report")}
              onClick={() => setDialogOpen(true)}
            >
              <Icon name="flag" size={16} />
              <span className="sr-only">{t(locale, "postDetail.report")}</span>
            </button>

            <ReportDialog
              targetType="COMMENT"
              targetId={comment.id}
              locale={locale}
              open={dialogOpen}
              onClose={() => setDialogOpen(false)}
            />
          </div>
        </div>
      </div>
    </li>
  )
}

export default CommentItem
