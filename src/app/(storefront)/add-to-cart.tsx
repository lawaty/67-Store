"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { notifyCartUpdated } from "./cart-events"

type Props = {
  productId: string
  locale: Locale
  compact?: boolean
}

export function AddToCart({ productId, locale, compact = false }: Props) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<"idle" | "added" | "failed">("idle")
  const resetTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current)
    }
  }, [])

  async function handleClick() {
    setPending(true)
    setStatus("idle")
    if (resetTimer.current !== null) {
      window.clearTimeout(resetTimer.current)
      resetTimer.current = null
    }

    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId, quantity: 1 }),
      })

      if (!response.ok) {
        setStatus("failed")
        return
      }

      setStatus("added")
      notifyCartUpdated()
      router.refresh()
      resetTimer.current = window.setTimeout(() => {
        setStatus("idle")
        resetTimer.current = null
      }, 2000)
    } catch {
      setStatus("failed")
    } finally {
      setPending(false)
    }
  }

  const label = status === "added" ? t(locale, "cart.added") : t(locale, "cart.add")

  return (
    <div className={compact ? "inline-flex flex-col items-start gap-1" : "flex flex-col gap-1"}>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={handleClick}
        disabled={pending}
        aria-label={t(locale, "cart.add")}
      >
        {label}
      </button>
      <p className="text-xs text-danger" aria-live="polite">
        {status === "failed" ? t(locale, "cart.addFailed") : ""}
      </p>
    </div>
  )
}
