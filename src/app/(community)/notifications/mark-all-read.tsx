"use client"

/**
 * Client action: marks all notifications as read, then refreshes the page.
 */
import { useState } from "react"
import { useRouter } from "next/navigation"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

export function MarkAllReadButton({ locale }: { locale: Locale }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onClick() {
    setError(null)
    setPending(true)
    try {
      const res = await fetch("/api/notifications/read-all", { method: "POST" })
      if (!res.ok) {
        setError(t(locale, "notifications.error"))
        return
      }
      router.refresh()
    } catch {
      setError(t(locale, "notifications.error"))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClick} disabled={pending}>
        {t(locale, "notifications.markAllRead")}
      </button>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  )
}
