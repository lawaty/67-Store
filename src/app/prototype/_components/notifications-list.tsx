"use client"

import { useState } from "react"
import Link from "next/link"
import { Icon, type IconName } from "@/app/icons"
import { userByHandle } from "../_lib/mock"
import { useProto } from "../_lib/state"
import { pick, strings, timeAgo } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

const TYPE_ICONS: Record<string, IconName> = {
  reply: "chat",
  gem: "gem",
  coach: "star",
  system: "bell",
}

export function NotificationsList({ locale }: { locale: Locale }) {
  const proto = useProto()
  const [tab, setTab] = useState<"all" | "unread">("all")
  const all = proto.notifications
  const list = tab === "unread" ? all.filter((n) => !n.read) : all

  const targetFor = (n: (typeof all)[number]) => {
    if ((n.targetType === "post" || n.targetType === "comment") && n.targetId) {
      return `/prototype/p/${n.targetId}`
    }
    return "#"
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-proto-ink">
          {pick(strings.notifications.title, locale)}
        </h1>
        <button
          type="button"
          onClick={proto.markAllRead}
          className="text-sm font-medium text-proto-blue hover:underline"
        >
          {pick(strings.notifications.markAllRead, locale)}
        </button>
      </div>

      <div className="flex gap-2">
        {(["all", "unread"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            aria-pressed={tab === k}
            className={
              "rounded-full px-3 py-1 text-sm font-medium " +
              (tab === k ? "bg-proto-blue text-white" : "border border-proto-line text-proto-muted")
            }
          >
            {pick(k === "all" ? strings.notifications.all : strings.notifications.unreadTab, locale)}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-proto-muted">{pick(strings.notifications.empty, locale)}</p>
      ) : (
        <div className="space-y-2">
          {list.map((n) => {
            const actor = n.actor ? userByHandle(n.actor) : null
            return (
              <Link
                key={n.id}
                href={targetFor(n)}
                onClick={() => proto.markRead(n.id)}
                className={
                  "flex items-start gap-3 rounded-xl border p-3 transition " +
                  (n.read
                    ? "border-proto-line bg-proto-surface"
                    : "border-proto-blue/40 bg-proto-blue/5")
                }
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-proto-raised text-proto-blue">
                  <Icon name={TYPE_ICONS[n.type] ?? "bell"} size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-proto-ink">{pick(n.text, locale)}</p>
                  <p className="text-xs text-proto-muted">
                    {actor ? `u/${actor.handle} · ` : ""}
                    {timeAgo(n.createdAt, locale)}
                  </p>
                </div>
                {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-proto-blue" />}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default NotificationsList
