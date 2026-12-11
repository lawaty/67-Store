"use client"

import { useEffect, useState } from "react"
import { Icon } from "@/app/icons"
import { communities } from "../_lib/mock"
import type { Flair } from "../_lib/mock"
import { useProto } from "../_lib/state"
import { pick, strings } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

const FLAIRS: Flair[] = ["Guide", "LFG", "Coach", "Question", "Highlight"]

export function Composer({ locale }: { locale: Locale }) {
  const { composerOpen, closeComposer, addPost, isGuest, signIn } = useProto()
  const [community, setCommunity] = useState("mobile-legends")
  const [flair, setFlair] = useState<Flair>("Question")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")

  useEffect(() => {
    if (!composerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeComposer()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [composerOpen, closeComposer])

  if (!composerOpen) return null

  const reset = () => {
    setTitle("")
    setBody("")
  }

  const submit = () => {
    if (!title.trim()) return
    addPost({
      community,
      flair,
      title: { en: title, ar: title },
      body: { en: body, ar: body },
    })
    reset()
    closeComposer()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pick(strings.composer.title, locale)}
      onClick={closeComposer}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-2xl border border-proto-line bg-proto-surface p-4 sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-proto-ink">
            {pick(strings.composer.title, locale)}
          </h2>
          <button
            type="button"
            onClick={closeComposer}
            aria-label={pick(strings.composer.cancel, locale)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-proto-muted hover:bg-proto-raised"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {isGuest ? (
          <div className="mt-4 text-center">
            <p className="text-sm text-proto-muted">{pick(strings.composer.signInFirst, locale)}</p>
            <button
              type="button"
              onClick={signIn}
              className="mt-3 rounded-xl bg-proto-blue px-4 py-2 text-sm font-semibold text-white"
            >
              {pick(strings.feed.banner.cta, locale)}
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="composer-community">
                {pick(strings.composer.community, locale)}
              </label>
              <select
                id="composer-community"
                value={community}
                onChange={(e) => setCommunity(e.target.value)}
                className="rounded-lg border border-proto-line bg-proto-bg px-2 py-1.5 text-sm text-proto-ink outline-none"
              >
                {communities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {pick(c.name, locale)}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap gap-1" role="group" aria-label={pick(strings.composer.flair, locale)}>
                {FLAIRS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFlair(f)}
                    aria-pressed={flair === f}
                    className={
                      "rounded-full px-2 py-1 text-xs font-medium " +
                      (flair === f
                        ? "bg-proto-blue/15 text-proto-blue"
                        : "bg-proto-raised text-proto-muted")
                    }
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label={pick(strings.composer.titlePlaceholder, locale)}
              placeholder={pick(strings.composer.titlePlaceholder, locale)}
              className="w-full rounded-lg border border-proto-line bg-proto-bg px-3 py-2 text-sm text-proto-ink outline-none focus:border-proto-blue"
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              aria-label={pick(strings.composer.bodyPlaceholder, locale)}
              placeholder={pick(strings.composer.bodyPlaceholder, locale)}
              rows={4}
              className="w-full resize-none rounded-lg border border-proto-line bg-proto-bg px-3 py-2 text-sm text-proto-ink outline-none focus:border-proto-blue"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeComposer}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-proto-muted hover:text-proto-ink"
              >
                {pick(strings.composer.cancel, locale)}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={!title.trim()}
                title={!title.trim() ? pick(strings.composer.emptyTitle, locale) : undefined}
                className="rounded-lg bg-proto-blue px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
              >
                {pick(strings.composer.submit, locale)}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Composer
