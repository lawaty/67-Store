"use client"

import Link from "next/link"
import { ThemeToggle } from "@/app/theme-toggle"
import { LocaleSwitcher } from "@/app/locale-switcher"
import { Avatar } from "@/app/avatar"
import { Icon } from "@/app/icons"
import { useProto } from "../_lib/state"
import { pick, strings } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

export function ProtoHeader({ locale }: { locale: Locale }) {
  const { user, isGuest, toggleSession, unreadCount, openComposer } = useProto()
  const name = user
    ? pick(user.displayName, locale)
    : pick(strings.session.guest, locale)

  return (
    <header className="sticky top-0 z-30 border-b border-proto-line bg-proto-surface/85 backdrop-blur">
      <div className="shell flex h-16 items-center gap-2">
        <Link className="flex items-center gap-2 font-extrabold" href="/prototype">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-proto-blue text-white">
            <Icon name="gem" size={18} />
          </span>
          <span dir="ltr">{pick(strings.wordmark, locale)}</span>
        </Link>
        <span className="hidden text-sm text-proto-muted md:inline">
          {pick(strings.tagline, locale)}
        </span>

        <div className="ms-auto flex items-center gap-1">
          <button
            type="button"
            onClick={openComposer}
            className="hidden items-center gap-1 rounded-xl bg-proto-blue px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90 sm:inline-flex"
          >
            <Icon name="plus" size={16} />
            {pick(strings.shell.create, locale)}
          </button>

          <Link
            href="/prototype/notifications"
            className="btn-icon relative"
            aria-label={pick(strings.bell, locale)}
          >
            <Icon name="bell" size={20} />
            {unreadCount > 0 && (
              <span className="absolute -end-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-proto-fire px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            className="btn-icon"
            onClick={toggleSession}
            aria-label={pick(strings.session.toggle, locale)}
            title={pick(strings.session.toggle, locale)}
          >
            <Icon name="user" size={20} />
          </button>

          {user ? (
            <Link
              href={`/prototype/u/${user.handle}`}
              className="btn-icon"
              aria-label={pick(strings.avatar, locale)}
            >
              <Avatar name={name} avatar={user.avatar} size="sm" />
            </Link>
          ) : (
            <span className="hidden text-sm text-proto-muted sm:inline">
              {pick(strings.session.guest, locale)}
            </span>
          )}

          <ThemeToggle label={pick(strings.theme, locale)} />
          <LocaleSwitcher locale={locale} />
        </div>
      </div>
    </header>
  )
}

export default ProtoHeader
