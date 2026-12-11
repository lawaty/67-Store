"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Icon, type IconName } from "@/app/icons"
import { useProto } from "../_lib/state"
import { pick, strings } from "../_lib/strings"
import type { L10n } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

const LEFT: { href: string; icon: IconName; label: L10n }[] = [
  { href: "/prototype", icon: "home", label: strings.shell.home },
  { href: "/prototype/explore", icon: "grid", label: strings.shell.explore },
]
const RIGHT: { href: string; icon: IconName; label: L10n }[] = [
  { href: "/prototype/notifications", icon: "bell", label: strings.shell.notifications },
  { href: "/prototype/u/nova", icon: "user", label: strings.shell.profile },
]

export function BottomNav({ locale }: { locale: Locale }) {
  const pathname = usePathname()
  const { isGuest, signIn, openComposer, unreadCount } = useProto()
  const isActive = (href: string) =>
    href === "/prototype" ? pathname === href : pathname.startsWith(href)

  const linkClass = (href: string) =>
    "flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-medium " +
    (isActive(href) ? "text-proto-blue" : "text-proto-muted")

  const onCreate = () => {
    if (isGuest) signIn()
    else openComposer()
  }

  return (
    <nav
      aria-label={pick(strings.shell.more, locale)}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-proto-line bg-proto-surface/95 backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex max-w-shell items-center justify-around px-2 py-1">
        {LEFT.map((item) => (
          <Link key={item.href} href={item.href} className={linkClass(item.href)}>
            <Icon name={item.icon} size={20} />
            <span>{pick(item.label, locale)}</span>
          </Link>
        ))}

        <button
          type="button"
          onClick={onCreate}
          aria-label={pick(strings.shell.create, locale)}
          className="flex flex-1 items-center justify-center"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-proto-blue text-white shadow">
            <Icon name="plus" size={22} />
          </span>
        </button>

        {RIGHT.map((item) => (
          <Link key={item.href} href={item.href} className={linkClass(item.href)}>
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
        ))}
      </div>
    </nav>
  )
}

export default BottomNav
