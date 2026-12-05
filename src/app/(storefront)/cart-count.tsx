"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { CART_UPDATED_EVENT } from "./cart-events"

type Props = {
  locale: Locale
}

function readTotalQuantity(value: unknown): number | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null
  const raw = (value as { totalQuantity?: unknown }).totalQuantity
  return typeof raw === "number" && Number.isFinite(raw) ? raw : null
}

export function CartCount({ locale }: Props) {
  const [count, setCount] = useState<number | null>(null)

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/cart", { cache: "no-store" })
      if (!response.ok) {
        setCount(null)
        return
      }
      const body = (await response.json()) as unknown
      setCount(readTotalQuantity(body))
    } catch {
      setCount(null)
    }
  }, [])

  useEffect(() => {
    void load()
    const onUpdate = () => {
      void load()
    }
    window.addEventListener(CART_UPDATED_EVENT, onUpdate)
    return () => window.removeEventListener(CART_UPDATED_EVENT, onUpdate)
  }, [load])

  const hasCount = count !== null && count > 0
  const countLabel = hasCount ? t(locale, "cart.count", { count }) : ""
  const ariaLabel = hasCount
    ? `${t(locale, "cart.view")} (${countLabel})`
    : t(locale, "cart.view")

  return (
    <Link href="/cart" className="btn btn-ghost btn-sm gap-1.5" aria-label={ariaLabel}>
      <span>{t(locale, "cart.view")}</span>
      {hasCount ? <span className="badge">{countLabel}</span> : null}
    </Link>
  )
}
