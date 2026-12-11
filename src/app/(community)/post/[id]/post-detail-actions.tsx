"use client"

import { useRef, useState } from "react"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { ReportDialog } from "@/app/(community)/report-dialog"
import { ReactionButton } from "./reaction-button"

type PostRef = { id: string }

type Props = {
  post: PostRef
  locale: Locale
}

export function PostDetailActions({ post, locale }: Props) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const onCopy = async () => {
    const url = `${window.location.origin}/post/${post.id}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard not available in this environment; nothing to surface.
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <ReactionButton postId={post.id} locale={locale} />

      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-label={t(locale, "postDetail.copyLink")}
        aria-pressed={copied}
        title={copied ? t(locale, "postDetail.copied") : t(locale, "postDetail.copyLink")}
        onClick={onCopy}
      >
        <Icon name="copy" size={16} />
        <span className="sr-only">{t(locale, "postDetail.copyLink")}</span>
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? t(locale, "postDetail.copied") : ""}
      </span>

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
        targetType="POST"
        targetId={post.id}
        locale={locale}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  )
}

export default PostDetailActions
