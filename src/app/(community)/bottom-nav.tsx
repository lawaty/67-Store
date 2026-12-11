"use client"

/**
 * Mobile bottom navigation for community routes: 4 tabs with active state
 * and an unread badge on the Notifications tab.
 */
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { UnreadBadge } from "./unread-badge"

type Props = {
  locale: Locale
  viewerHandle: string | null
  initialUnread?: number
}

type Tab = {
  key: "home" | "coaching" | "notifications" | "profile"
  href: string
  labelKey: "nav.home" | "nav.coaching" | "nav.notifications" | "nav.profile"
  icon: "home" | "star" | "bell" | "user"
}

function isActive(pathname: string, href: string): boolean {
  const base = href.split("?")[0]
  if (base === "/") return pathname === "/"
  return pathname === base || pathname.startsWith(`${base}/`)
}

export function BottomNav({ locale, viewerHandle, initialUnread }: Props) {
  const pathname = usePathname()

  const profileHref = viewerHandle ? `/u/${viewerHandle}` : "/account/login?next=/"
  const notificationsHref = viewerHandle
    ? "/notifications"
    : "/account/login?next=/notifications"

  const tabs: Tab[] = [
    { key: "home", href: "/", labelKey: "nav.home", icon: "home" },
    { key: "coaching", href: "/coaching", labelKey: "nav.coaching", icon: "star" },
    { key: "notifications", href: notificationsHref, labelKey: "nav.notifications", icon: "bell" },
    { key: "profile", href: profileHref, labelKey: "nav.profile", icon: "user" },
  ]

  return (
    <nav className="tab-bar" aria-label={t(locale, "nav.community")}>
      {tabs.map((tab) => {
        const active = isActive(pathname, tab.href)
        return (
          <Link
            key={tab.key}
            href={tab.href}
            className="tab-item"
            aria-current={active ? "page" : undefined}
          >
            <Icon name={tab.icon} size={20} />
            {tab.key === "notifications" ? (
              <UnreadBadge initialCount={initialUnread} locale={locale} />
            ) : null}
            <span>{t(locale, tab.labelKey)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
