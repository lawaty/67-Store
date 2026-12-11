"use client"

import { useState } from "react"
import Link from "next/link"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

const DISMISS_KEYS = [
  "store-card-dismissed",
  "storeCardDismissed",
  "rail-store-dismissed",
  "4fun:store-card-dismissed",
  "4fun:store-card-dismissed",
]

function readDismissed(): boolean {
  if (typeof window === "undefined") return false
  try {
    return DISMISS_KEYS.some((key) => window.sessionStorage.getItem(key) !== null)
  } catch {
    return false
  }
}

export function StoreCard({ locale }: { locale: Locale }) {
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed())

  if (dismissed) return null

  const onDismiss = () => {
    try {
      for (const key of DISMISS_KEYS) window.sessionStorage.setItem(key, "1")
    } catch {
      // ignore storage errors
    }
    setDismissed(true)
  }

  return (
    <section className="card border-ember/40" data-testid="store-card">
      <div className="card-body">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow text-ember">{t(locale, "rail.storeTitle")}</p>
            <p className="mt-2 text-sm text-muted">{t(locale, "rail.storeBody")}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Dismiss"
            onClick={onDismiss}
          >
            ×
          </button>
        </div>
        <Link href="/top-up" className="btn btn-gold mt-3 inline-flex">
          {t(locale, "rail.storeCta")}
        </Link>
      </div>
    </section>
  )
}

export default StoreCard
