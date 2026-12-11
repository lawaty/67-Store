"use client"

/**
 * Small gold unread indicator for notification counts. Fetches the current
 * unread count on mount, keeps it fresh via the notification SSE stream
 * (debounced refetch), and falls back to a 60s poll when SSE is unavailable.
 */
import { useEffect, useState } from "react"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

type Props = {
  initialCount?: number
  className?: string
  locale?: Locale
}

const REFETCH_DEBOUNCE_MS = 200
const POLL_INTERVAL_MS = 60_000

export function UnreadBadge({ initialCount = 0, className, locale = "ar" }: Props) {
  const [count, setCount] = useState<number>(initialCount)

  useEffect(() => {
    let cancelled = false
    let pollTimer: ReturnType<typeof setInterval> | null = null
    let debounceTimer: ReturnType<typeof setTimeout> | null = null
    let eventSource: EventSource | null = null

    const fetchCount = async () => {
      try {
        const response = await fetch("/api/notifications/unread-count")
        if (cancelled) return
        if (response.status === 401) {
          setCount(0)
          return
        }
        if (response.ok === false) return
        const jsonFn = typeof response.json === "function" ? response.json.bind(response) : null
        const data = jsonFn ? ((await jsonFn()) as { count?: unknown }) : (response as { count?: unknown })
        if (cancelled) return
        setCount(typeof data?.count === "number" ? data.count : 0)
      } catch {
        // keep last known count on network failure
      }
    }

    void fetchCount()

    const startPoll = () => {
      if (pollTimer !== null) return
      pollTimer = setInterval(() => {
        void fetchCount()
      }, POLL_INTERVAL_MS)
    }

    const stopPoll = () => {
      if (pollTimer !== null) {
        clearInterval(pollTimer)
        pollTimer = null
      }
    }

    const scheduleRefetch = () => {
      if (debounceTimer !== null) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => {
        debounceTimer = null
        void fetchCount()
      }, REFETCH_DEBOUNCE_MS)
    }

    const supported =
      typeof window !== "undefined" && typeof window.EventSource !== "undefined"

    if (supported) {
      try {
        eventSource = new window.EventSource("/api/notifications/stream")
        const onAny = () => scheduleRefetch()
        eventSource.addEventListener("message", onAny)
        eventSource.addEventListener("notification", onAny)
        eventSource.addEventListener("ready", onAny)
        eventSource.onmessage = onAny
        eventSource.onerror = () => {
          if (eventSource !== null) {
            eventSource.close()
            eventSource = null
          }
          startPoll()
        }
      } catch {
        startPoll()
      }
    } else {
      startPoll()
    }

    return () => {
      cancelled = true
      if (debounceTimer !== null) clearTimeout(debounceTimer)
      stopPoll()
      if (eventSource !== null) eventSource.close()
    }
  }, [])

  if (count <= 0) return null

  const display = count > 99 ? "99+" : String(count)

  return (
    <span
      className={["unread-dot", "inline-flex", "items-center", "justify-center", className]
        .filter(Boolean)
        .join(" ")}
      aria-live="polite"
      aria-label={t(locale, "nav.notifications") + `: ${count}`}
      role="status"
    >
      <span className="num text-[10px] font-bold leading-none text-[hsl(var(--on-gold))]">
        {display}
      </span>
    </span>
  )
}
