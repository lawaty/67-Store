"use client"

import { useState } from "react"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

type Props = {
  postId: string
  locale: Locale
}

export function CommentForm({ postId, locale }: Props) {
  const [body, setBody] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const trimmed = body.trim()
    if (trimmed === "") {
      setError(t(locale, "common.error"))
      return
    }
    setPending(true)
    try {
      const res = await fetch(`/api/content/posts/${encodeURIComponent(postId)}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        setError(data.error ?? t(locale, "common.error"))
        return
      }
      setBody("")
    } catch {
      setError(t(locale, "common.error"))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3">
      <label className="field block">
        <span className="mb-1 block text-xs font-semibold text-muted">Add a comment</span>
        <textarea
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t(locale, "postDetail.commentPlaceholder")}
          disabled={pending}
        />
      </label>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
        {pending ? "Posting..." : t(locale, "postDetail.commentSubmit")}
      </button>
    </form>
  )
}
