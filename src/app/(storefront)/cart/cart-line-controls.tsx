"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { notifyCartUpdated } from "../cart-events"

type Props = {
  productId: string
  quantity: number
  locale: Locale
}

export function CartLineControls({ productId, quantity, locale }: Props) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(request: () => Promise<Response>) {
    setPending(true)
    setError(null)
    try {
      const response = await request()
      if (!response.ok) {
        setError(t(locale, "cart.updateFailed"))
        return
      }
      notifyCartUpdated()
      router.refresh()
    } catch {
      setError(t(locale, "cart.updateFailed"))
    } finally {
      setPending(false)
    }
  }

  function patchQuantity(next: number) {
    void run(() =>
      fetch(`/api/cart/items/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ quantity: next }),
      }),
    )
  }

  function remove() {
    void run(() => fetch(`/api/cart/items/${encodeURIComponent(productId)}`, { method: "DELETE" }))
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn btn-icon btn-sm"
          aria-label={t(locale, "cart.decrease")}
          disabled={pending || quantity <= 1}
          onClick={() => patchQuantity(quantity - 1)}
        >
          −
        </button>
        <span className="num min-w-8 text-center text-sm font-bold" aria-label={t(locale, "cart.quantity")}>
          {quantity}
        </span>
        <button
          type="button"
          className="btn btn-icon btn-sm"
          aria-label={t(locale, "cart.increase")}
          disabled={pending || quantity >= 20}
          onClick={() => patchQuantity(quantity + 1)}
        >
          +
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={remove}>
          {t(locale, "cart.remove")}
        </button>
      </div>
      <p className="text-xs text-danger" aria-live="polite">
        {error ?? ""}
      </p>
    </div>
  )
}
