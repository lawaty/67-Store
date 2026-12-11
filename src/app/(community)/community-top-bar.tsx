"use client"

/**
 * Community shell top bar: brand + BETA, store pill, bell with unread badge,
 * and an avatar menu. Guests see sign-in instead of the bell/avatar menu.
 */
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Icon } from "@/app/icons"
import { Avatar } from "@/app/avatar"
import { ThemeToggle } from "@/app/theme-toggle"
import { LocaleSwitcher } from "@/app/locale-switcher"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { brand } from "@/shared/brand"
import { signOut } from "@/app/(storefront)/account/actions"
import { UnreadBadge } from "./unread-badge"

type ViewerLike = {
  handle: string
  displayName: string
  avatarUrl?: string | null
} | null

type Props = {
  locale: Locale
  viewer?: ViewerLike
  viewerHandle?: string | null
  displayName?: string
  avatarUrl?: string | null
  unreadCount?: number
  initialUnread?: number
  unread?: number
}

export function CommunityTopBar({
  locale,
  viewer,
  viewerHandle,
  displayName,
  avatarUrl,
  unreadCount,
  initialUnread,
  unread,
}: Props) {
  const pathname = usePathname()
  const handle = viewer?.handle ?? viewerHandle ?? null
  const name = viewer?.displayName ?? displayName ?? handle ?? ""
  const avatar = viewer?.avatarUrl ?? avatarUrl ?? null
  const unreadValue = unreadCount ?? initialUnread ?? unread ?? 0

  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!open) return
    previousFocus.current = document.activeElement as HTMLElement | null
    const first = menuRef.current?.querySelector<HTMLElement>(
      'a, button, [tabindex]:not([tabindex="-1"])',
    )
    first?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false)
        return
      }
      if (event.key !== "Tab" || !menuRef.current) return
      const focusables = Array.from(
        menuRef.current.querySelectorAll<HTMLElement>(
          'a, button, [tabindex]:not([tabindex="-1"])',
        ),
      )
      if (focusables.length === 0) return
      const firstEl = focusables[0]
      const lastEl = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault()
        lastEl.focus()
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault()
        firstEl.focus()
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current) return
      if (menuRef.current.contains(event.target as Node)) return
      if (triggerRef.current?.contains(event.target as Node)) return
      setOpen(false)
    }

    document.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
      previousFocus.current?.focus()
    }
  }, [open])

  const close = () => setOpen(false)

  const profileHref = handle ? `/u/${handle}` : "/account/login"

  return (
    <header className="site-header">
      <div className="site-nav">
        <Link className="brand" href="/">
          <img
            src={brand.logo64}
            srcSet={`${brand.logo64} 1x, ${brand.logo128} 2x`}
            alt=""
            width={47}
            height={32}
            decoding="async"
          />
        </Link>
        <span className="brand-beta">{t(locale, "nav.community")}</span>

        <div className="ms-auto flex items-center gap-2">
          <Link
            href="/top-up"
            className="inline-flex items-center gap-1.5 rounded-full border border-ember/40 bg-ember/10 px-3 py-1.5 text-sm font-semibold text-ember transition hover:bg-ember/15"
          >
            <Icon name="tag" size={14} />
            {t(locale, "nav.store")}
          </Link>

          {handle ? (
            <Link
              href="/notifications"
              className="btn-icon relative"
              aria-label={t(locale, "nav.notifications")}
            >
              <Icon name="bell" size={20} />
              <UnreadBadge initialCount={unreadValue} locale={locale} />
            </Link>
          ) : null}

          {handle ? (
            <div className="relative">
              <button
                ref={triggerRef}
                type="button"
                className="btn-icon"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`${t(locale, "nav.myProfile")} ${t(locale, "header.menu")}`}
                onClick={() => setOpen((prev) => !prev)}
              >
                <Avatar name={name} avatar={avatar} size="sm" />
              </button>
              {open ? (
                <div
                  ref={menuRef}
                  role="menu"
                  className="menu absolute end-0 top-full mt-2"
                >
                  <Link
                    href={profileHref}
                    role="menuitem"
                    className="menu-item"
                    onClick={close}
                  >
                    <Icon name="user" size={16} />
                    {t(locale, "nav.myProfile")}
                  </Link>
                  <Link
                    href="/account"
                    role="menuitem"
                    className="menu-item"
                    onClick={close}
                  >
                    <Icon name="settings" size={16} />
                    {t(locale, "nav.account")}
                  </Link>
                  <Link
                    href="/top-up"
                    role="menuitem"
                    className="menu-item"
                    onClick={close}
                  >
                    <Icon name="tag" size={16} />
                    {t(locale, "nav.store")}
                  </Link>
                  <div className="my-1 h-px bg-line" />
                  <div className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="text-sm text-muted">{t(locale, "nav.theme")}</span>
                    <ThemeToggle label={t(locale, "nav.theme")} />
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="text-sm text-muted">{t(locale, "nav.language")}</span>
                    <LocaleSwitcher locale={locale} />
                  </div>
                  <div className="my-1 h-px bg-line" />
                  <form action={signOut}>
                    <button
                      type="submit"
                      role="menuitem"
                      className="menu-item w-full text-start"
                      onClick={close}
                    >
                      <Icon name="logout" size={16} />
                      {t(locale, "nav.signOut")}
                    </button>
                  </form>
                </div>
              ) : null}
            </div>
          ) : (
            <Link href="/account/login" className="btn-icon" aria-label={t(locale, "nav.signIn")}>
              <Icon name="user" size={20} />
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
