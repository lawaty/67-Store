"use client"

import { useState } from "react"
import { SubmitButton } from "@/app/submit-button"

export function PriceAllButton({ action }: { readonly action: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false)

  if (!confirming) {
    return (
      <button type="button" className="btn btn-secondary" data-testid="price-all-button" onClick={() => setConfirming(true)}>
        تسعير الكل حسب التوصية
      </button>
    )
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">تأكيد تسعير كل المنتجات؟</span>
      <SubmitButton className="btn btn-primary" data-testid="price-all-confirm">تأكيد التسعير</SubmitButton>
      <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>إلغاء</button>
    </form>
  )
}
