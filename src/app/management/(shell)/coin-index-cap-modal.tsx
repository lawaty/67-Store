"use client"
/**
 * Coin-index change cap dialog: the cap sits in the coins card (economy card),
 * alongside the coin economy metrics.
 */
import { Icon } from "@/app/icons"
import { formatPercent } from "@/frontend/format"
import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { saveCoinIndexCap } from "./actions"

export function CoinIndexCapModal({
  coinIndexCapPercent,
}: {
  readonly coinIndexCapPercent: number
}) {
  return (
    <FormModal
      size="sm"
      titleClassName="text-lg font-bold text-ink"
      title="حد تغيير المؤشر"
      triggerLabel={
        <>
          <Icon name="settings" size={15} /> حد تغيير المؤشر
        </>
      }
      triggerClassName="btn btn-secondary"
    >
      <form action={saveCoinIndexCap}>
        <p className="hint mt-2">الحد الحالي: {formatPercent(coinIndexCapPercent)}.</p>
        <div className="mt-4 field">
          <label htmlFor="coinIndexCapPercent">الحد الأقصى (%)</label>
          <input
            id="coinIndexCapPercent"
            name="coinIndexCapPercent"
            type="number"
            step="0.01"
            min="0"
            max="100"
            inputMode="decimal"
            defaultValue={(coinIndexCapPercent / 100).toFixed(2)}
          />
        </div>
        <p className="hint mt-2">تغيير الحد يغيّر سرعة حركة المؤشر.</p>
        <SubmitButton className="btn btn-primary btn-block mt-4">حفظ</SubmitButton>
      </form>
    </FormModal>
  )
}
