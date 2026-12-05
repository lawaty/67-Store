"use client"

/**
 * Bulk "set every level to the recommended split" confirmation.
 * Kept as a client component because `FormModal` receives a render-prop child,
 * which cannot cross the server→client boundary from the product page.
 */
import { formatMinor } from "@/frontend/format"
import { FormModal } from "@/app/form-modal"
import { saveProductSellPrices } from "./actions"

export type BulkSellPriceConfirmLevel = {
  readonly levelKey: string
  readonly title: string
  readonly priceValue: number
}

export function BulkSellPriceConfirm({
  productId,
  currency,
  levels,
}: {
  readonly productId: string
  readonly currency: string
  readonly levels: readonly BulkSellPriceConfirmLevel[]
}) {
  return (
    <FormModal
      triggerLabel="نشر كل المستويات"
      title="نشر كل المستويات"
      triggerClassName="btn btn-primary"
      size="sm"
    >
      {(close) => (
        <form action={saveProductSellPrices} className="mt-3 space-y-3">
          <input type="hidden" name="id" value={productId} />
          <p className="text-sm text-muted">سيتم نشر السعر المحسوب لكل فئة كما يلي:</p>
          <ul className="divide-y divide-line rounded-xl border border-line text-sm">
            {levels.map((level) => (
              <li key={level.levelKey} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="font-semibold text-ink">{level.title}</span>
                <span className="num" dir="ltr">{formatMinor(level.priceValue, currency)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-secondary" onClick={close}>إلغاء</button>
            <button type="submit" className="btn btn-primary" data-testid="sell-prices-bulk-confirm">
              نشر كل المستويات
            </button>
          </div>
        </form>
      )}
    </FormModal>
  )
}
