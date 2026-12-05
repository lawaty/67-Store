"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useRouter } from "next/navigation"

const LiveRefreshContext = createContext(0)

export function useLiveChanges(): number {
  return useContext(LiveRefreshContext)
}

export function LiveRefreshProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [version, setVersion] = useState(0)
  const pendingRef = useRef(false)

  const triggerRefresh = useCallback(() => {
    setVersion((v) => v + 1)
    router.refresh()
  }, [router])

  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") return

    let source: EventSource | null = null
    let debounceId: ReturnType<typeof setTimeout> | null = null
    let fallbackId: ReturnType<typeof setInterval> | null = null
    let disposed = false

    const clearDebounce = () => {
      if (debounceId !== null) {
        clearTimeout(debounceId)
        debounceId = null
      }
    }

    const clearFallback = () => {
      if (fallbackId !== null) {
        clearInterval(fallbackId)
        fallbackId = null
      }
    }

    const scheduleRefresh = () => {
      if (disposed) return
      clearDebounce()
      debounceId = setTimeout(() => {
        debounceId = null
        if (disposed) return
        if (document.visibilityState !== "visible") {
          pendingRef.current = true
          return
        }
        pendingRef.current = false
        triggerRefresh()
      }, 400)
    }

    const startFallback = () => {
      if (fallbackId !== null) return
      fallbackId = setInterval(() => {
        if (disposed) return
        triggerRefresh()
      }, 15_000)
    }

    const connect = () => {
      if (disposed) return
      const es = new EventSource("/api/events")
      source = es

      es.addEventListener("change", () => {
        scheduleRefresh()
      })

      es.onerror = () => {
        if (disposed) return
        // Rely on EventSource's built-in reconnect; if closed, start fallback.
        if (es.readyState === EventSource.CLOSED) {
          startFallback()
        }
      }

      // If it opens/reconnects successfully, clear fallback.
      es.onopen = () => {
        if (disposed) return
        clearFallback()
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible" && pendingRef.current) {
        pendingRef.current = false
        clearDebounce()
        triggerRefresh()
      }
    }

    document.addEventListener("visibilitychange", onVisibility)
    connect()

    return () => {
      disposed = true
      clearDebounce()
      clearFallback()
      document.removeEventListener("visibilitychange", onVisibility)
      if (source) {
        source.close()
      }
    }
  }, [triggerRefresh])

  return <LiveRefreshContext.Provider value={version}>{children}</LiveRefreshContext.Provider>
}
