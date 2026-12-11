"use client"
/**
 * Client-side action row for a community post card.
 *
 * Kept separate from `PostCard` so the card itself can remain server-rendered:
 * only the interactive controls (copy-to-clipboard, kebab/report menu) live in
 * this client boundary. No new dependencies are added.
 */
import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { ReportDialog } from "@/app/(community)/report-dialog"

type PostRef = { id: string }

type Props = {
  post: PostRef
  locale: Locale
}

export function PostCardActions({ post, locale }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const postUrl = useCallback(() => `${window.location.origin}/post/${post.id}`, [post.id])

  const onCopy = async () => {
    const url = postUrl()
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard not available in this environment; nothing to surface.
    }
  }

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    }
  }, [])

  const openMenu = () => setMenuOpen(true)
  const closeMenu = () => setMenuOpen(false)
  const toggleMenu = () => setMenuOpen((prev) => !prev)

  const openReport = () => {
    closeMenu()
    setDialogOpen(true)
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Link
        href={`/post/${encodeURIComponent(post.id)}`}
        className="btn btn-ghost btn-sm"
        aria-label={t(locale, "post.gem")}
        title={t(locale, "post.gem")}
      >
        <Icon name="gem" size={16} />
        <span className="sr-only">{t(locale, "post.gem")}</span>
      </Link>

      <Link
        href={`/post/${encodeURIComponent(post.id)}`}
        className="btn btn-ghost btn-sm"
        aria-label={t(locale, "post.open")}
        title={t(locale, "post.open")}
      >
        <Icon name="chat" size={16} />
        <span className="sr-only">{t(locale, "post.open")}</span>
      </Link>

      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-label={t(locale, "post.copyLink")}
        aria-pressed={copied}
        title={copied ? t(locale, "post.copied") : t(locale, "post.copyLink")}
        onClick={onCopy}
      >
        <Icon name="copy" size={16} />
        <span className="sr-only">{t(locale, "post.copyLink")}</span>
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? t(locale, "post.copied") : ""}
      </span>

      <div className="relative inline-block">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-pressed={menuOpen}
          onClick={toggleMenu}
          title={t(locale, "post.more")}
        >
          <Icon name="moreHorizontal" size={16} />
          <span className="sr-only">{t(locale, "post.more")}</span>
        </button>
        {menuOpen && (
          <div
            className="menu"
            role="menu"
            style={{ position: "absolute", top: "100%", left: 0, marginTop: "0.25rem" }}
          >
            <button
              type="button"
              className="menu-item"
              role="menuitem"
              onClick={openReport}
            >
              <Icon name="flag" size={16} />
              {t(locale, "post.report")}
            </button>
          </div>
        )}
      </div>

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
