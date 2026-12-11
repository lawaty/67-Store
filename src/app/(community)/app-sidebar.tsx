"use client"

/**
 * Community shell sidebar: primary navigation, gold compose button, secondary
 * links, and a settings row (theme + locale). Active state follows pathname.
 */
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Icon } from "@/app/icons"
import { ThemeToggle } from "@/app/theme-toggle"
import { LocaleSwitcher } from "@/app/locale-switcher"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { LEGAL_ROUTES } from "@/shared/legal"
import { UnreadBadge } from "./unread-badge"

type ViewerLike = { handle: string } | null

type Props = {
  locale: Locale
  viewerHandle?: string | null
  viewer?: ViewerLike
  initialUnread?: number
  unreadCount?: number
  unread?: number
}

function isActive(pathname: string, href: string): boolean {
  const base = href.split("#")[0].split("?")[0]
  if (base === "/" || base === "") return pathname === "/"
  return pathname === base || pathname.startsWith(`${base}/`)
}

export function AppSidebar({
  locale,
  viewerHandle,
  viewer,
  initialUnread,
  unreadCount,
  unread,
}: Props) {
  const pathname = usePathname()
  const handle = viewer?.handle ?? viewerHandle ?? null
  const unreadValue = initialUnread ?? unreadCount ?? unread ?? 0

  const profileHref = handle ? `/u/${handle}` : "/account/login"

  return (
    <aside
      className="card h-fit sticky top-20"
      aria-label={t(locale, "nav.community")}
    >
      <div className="card-body flex flex-col gap-4">
        <Link href="/#compose" className="btn-gold w-full justify-center">
          <Icon name="plus" size={16} />
          {t(locale, "nav.compose")}
        </Link>

        <nav className="flex flex-col gap-1" aria-label={t(locale, "nav.community")}>
          <Link
            href="/"
            className="nav-link w-full justify-start"
            aria-current={isActive(pathname, "/") ? "page" : undefined}
          >
            <Icon name="home" size={16} />
            {t(locale, "nav.home")}
          </Link>

          <Link
            href="/notifications"
            className="nav-link w-full justify-start"
            aria-current={isActive(pathname, "/notifications") ? "page" : undefined}
          >
            <Icon name="bell" size={16} />
            {t(locale, "nav.notifications")}
            {handle ? <UnreadBadge initialCount={unreadValue} locale={locale} /> : null}
          </Link>

          <Link
            href="/coaching"
            className="nav-link w-full justify-start"
            aria-current={isActive(pathname, "/coaching") ? "page" : undefined}
          >
            <Icon name="star" size={16} />
            {t(locale, "nav.coaching")}
          </Link>

          <Link
            href={profileHref}
            className="nav-link w-full justify-start"
            aria-current={handle && isActive(pathname, `/u/${handle}`) ? "page" : undefined}
          >
            <Icon name="user" size={16} />
            {t(locale, "nav.myProfile")}
          </Link>
        </nav>

        {handle === null ? (
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <Link href="/account/login" className="btn-gold w-full justify-center">
              {t(locale, "nav.signIn")}
            </Link>
            <Link href="/account/register" className="nav-link w-full justify-center">
              {t(locale, "nav.register")}
            </Link>
          </div>
        ) : null}

        <div className="border-t border-line pt-4">
          <p className="card-kicker">{t(locale, "nav.store")}</p>
          <nav className="mt-3 flex flex-col gap-1" aria-label={t(locale, "nav.store")}>
            <Link
              href="/top-up"
              className="nav-link w-full justify-start"
              aria-current={isActive(pathname, "/top-up") ? "page" : undefined}
            >
              <Icon name="tag" size={16} />
              {t(locale, "nav.store")}
            </Link>
            <Link
              href={LEGAL_ROUTES.contact}
              className="nav-link w-full justify-start"
              aria-current={isActive(pathname, LEGAL_ROUTES.contact) ? "page" : undefined}
            >
              <Icon name="help" size={16} />
              {t(locale, "nav.contact")}
            </Link>
          </nav>
        </div>

        <div className="border-t border-line pt-4">
          <p className="card-kicker">{t(locale, "legal.nav.heading")}</p>
          <nav className="mt-3 flex flex-col gap-1" aria-label={t(locale, "legal.nav.heading")}>
            {(
              [
                { key: "terms", href: LEGAL_ROUTES.terms },
                { key: "privacy", href: LEGAL_ROUTES.privacy },
                { key: "refund", href: LEGAL_ROUTES.refund },
                { key: "delivery", href: LEGAL_ROUTES.delivery },
                { key: "cookies", href: LEGAL_ROUTES.cookies },
                { key: "contact", href: LEGAL_ROUTES.contact },
              ] as const
            ).map((link) => (
              <Link key={link.key} href={link.href} className="footer-link">
                {t(locale, `legal.nav.${link.key}`)}
              </Link>
            ))}
          </nav>
        </div>

        <div className="border-t border-line pt-4 flex items-center justify-between gap-2">
          <ThemeToggle label={t(locale, "nav.theme")} />
          <LocaleSwitcher locale={locale} />
        </div>
      </div>
    </aside>
  )
}
