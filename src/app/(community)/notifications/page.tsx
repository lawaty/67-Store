/**
 * Notifications page: lists the signed-in user's notifications with read/unread
 * state and a mark-all-read action. Guests are redirected to login.
 */
import Link from "next/link"
import { redirect } from "next/navigation"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import { PageGlow } from "@/app/page-glow"
import { Icon } from "@/app/icons"
import { Avatar } from "@/app/avatar"
import { getLocale } from "@/i18n/server"
import { t, type MessageKey } from "@/i18n/dictionary"
import { MarkAllReadButton } from "./mark-all-read"

export const dynamic = "force-dynamic"

type NotificationDto = {
  id: string
  type: "NEW_FOLLOWER" | "COMMENT" | "REPLY" | "COURSE_ENQUIRY" | "ENQUIRY_ANSWERED"
  actorClientId: string | null
  targetType: "POST" | "COMMENT" | "PROFILE" | "COURSE" | "ENQUIRY" | null
  targetId: string | null
  readAt: string | null
  createdAt: string
}

type UnreadCountDto = { count: number }

function formatCreatedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toISOString().slice(0, 10)
}

function notificationTypeKey(type: NotificationDto["type"]): MessageKey {
  return `notifications.type.${type}` as MessageKey
}

function typeIcon(type: NotificationDto["type"]): "user" | "chat" | "send" {
  if (type === "NEW_FOLLOWER") return "user"
  if (type === "COMMENT" || type === "REPLY") return "chat"
  return "send"
}

function targetHref(n: NotificationDto): string | null {
  // "View" is only offered where a real destination exists: post targets.
  // COMMENT/PROFILE have no direct route; the COURSE link is intentionally
  // dropped (no course surface).
  if (n.targetType === "POST" && n.targetId) return `/post/${n.targetId}`
  return null
}

export default async function Page() {
  const locale = await getLocale()

  let notifications: NotificationDto[]
  let unread: UnreadCountDto
  try {
    const api = await serverApi()
    ;[notifications, unread] = await Promise.all([
      api.get<NotificationDto[]>("/api/notifications"),
      api.get<UnreadCountDto>("/api/notifications/unread-count"),
    ])
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/account/login?next=/notifications")
    }
    throw error
  }

  return (
    <main className="page relative">
      <PageGlow />
      <div className="relative z-10 mx-auto max-w-2xl">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">
              <Icon name="bell" size={12} />
              {t(locale, "nav.notifications")}
            </p>
            <h1 className="display-2 mt-2">{t(locale, "notifications.title")}</h1>
            <p className="lede mt-2 text-sm">
              {t(locale, "notifications.unreadCount", { count: unread.count })}
            </p>
          </div>
          {notifications.length > 0 ? <MarkAllReadButton locale={locale} /> : null}
        </header>

        {notifications.length === 0 ? (
          <p className="empty">{t(locale, "notifications.empty")}</p>
        ) : (
          <ul className="space-y-3">
            {notifications.map((n) => {
              const href = targetHref(n)
              const isUnread = n.readAt === null
              const actor = n.actorClientId ?? t(locale, "notifications.actorSystem")
              return (
                <li key={n.id} className="card">
                  <div className="card-body flex items-start gap-4">
                    <Avatar name={actor} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Icon name={typeIcon(n.type)} size={14} />
                        <p className={`text-sm ${isUnread ? "font-semibold text-ink" : "text-muted"}`}>
                          <span className="font-semibold text-ink">{actor}</span>{" "}
                          <span>{t(locale, notificationTypeKey(n.type))}</span>
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        <span>{isUnread ? t(locale, "notifications.unread") : t(locale, "notifications.read")}</span>
                        <span className="mx-1" aria-hidden="true">
                          ·
                        </span>
                        <span className="num" dir="ltr">
                          {formatCreatedAt(n.createdAt)}
                        </span>
                      </p>
                      {href ? (
                        <Link
                          className="mt-2 inline-block text-xs font-semibold text-ember hover:underline"
                          href={href}
                        >
                          {t(locale, "notifications.viewTarget")}
                        </Link>
                      ) : null}
                    </div>
                    {isUnread ? (
                      <span
                        className="unread-dot mt-1 shrink-0"
                        aria-label={t(locale, "notifications.unread")}
                      />
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </main>
  )
}
