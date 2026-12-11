"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Icon, type IconName } from "@/app/icons"
import { useProto } from "../_lib/state"
import { pick, strings } from "../_lib/strings"
import type { L10n } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

const NAV: { href: string; icon: IconName; label: L10n }[] = [
  { href: "/prototype", icon: "home", label: strings.shell.home },
  { href: "/prototype/explore", icon: "grid", label: strings.shell.explore },
  { href: "/prototype/notifications", icon: "bell", label: strings.shell.notifications },
  { href: "/prototype/u/nova", icon: "user", label: strings.shell.profile },
]

export function LeftRail({ locale }: { locale: Locale }) {
  const pathname = usePathname()
  const { openComposer, unreadCount } = useProto()
  const isActive = (href: string) =>
    href === "/prototype" ? pathname === href : pathname.startsWith(href)

  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <div className="sticky top-20 space-y-1">
        <button
          type="button"
          onClick={openComposer}
          className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl bg-proto-blue px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90"
        >
          <Icon name="plus" size={18} />
          {pick(strings.shell.create, locale)}
        </button>
        <nav aria-label={pick(strings.shell.more, locale)} className="space-y-1">
          {NAV.map((item) => {
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors " +
                  (active
                    ? "bg-proto-raised text-proto-ink"
                    : "text-proto-muted hover:bg-proto-raised hover:text-proto-ink")
                }
              >
                <span className="relative">
                  <Icon name={item.icon} size={20} />
                  {item.icon === "bell" && unreadCount > 0 && (
                    <span className="absolute -end-1.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-proto-fire px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </span>
                <span>{pick(item.label, locale)}</span>
              </Link>
            )
          })}
        </nav>
        <p className="px-3 pt-3 text-xs leading-relaxed text-proto-muted">
          {pick(strings.shell.footer, locale)}
        </p>
      </div>
    </aside>
  )
}

export default LeftRail
