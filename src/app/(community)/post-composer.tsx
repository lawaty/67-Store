"use client"

import { useState } from "react"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

export function PostComposer({ locale, id, onPosted }: { locale: Locale; id?: string; onPosted?: () => void }) {
  const [body, setBody] = useState("")
  const [mediaUrl, setMediaUrl] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)

    try {
      const response = await fetch("/api/content/posts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          body,
          mediaUrl: mediaUrl.trim() === "" ? null : mediaUrl.trim(),
        }),
      })

      if (!response.ok) {
        await response.json().catch(() => ({}))
        setError(t(locale, "common.error"))
        return
      }

      setBody("")
      setMediaUrl("")
      onPosted?.()
    } catch {
      setError(t(locale, "common.error"))
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="card" id={id}>
      <div className="card-body">
        <p className="card-kicker">{t(locale, "composer.prompt")}</p>
        <h2 className="mt-2 text-base font-bold text-ink">{t(locale, "composer.title")}</h2>

        {error ? (
          <div className="alert mt-4" role="alert">
            {error}
          </div>
        ) : null}

        <form className="mt-4 stack" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="post-body">Post body</label>
            <textarea
              id="post-body"
              name="body"
              required
              value={body}
              onChange={(event) => setBody(event.target.value)}
              disabled={pending}
              rows={4}
              placeholder={t(locale, "composer.placeholder")}
            />
          </div>

          <div className="field">
            <label htmlFor="post-media-url">{t(locale, "composer.media")}</label>
            <input
              id="post-media-url"
              name="mediaUrl"
              type="url"
              value={mediaUrl}
              onChange={(event) => setMediaUrl(event.target.value)}
              disabled={pending}
              placeholder="https://..."
            />
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? t(locale, "composer.pending") : t(locale, "composer.submit")}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
