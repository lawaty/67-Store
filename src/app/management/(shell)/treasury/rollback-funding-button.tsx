"use client"
/**
 * Guarded rollback trigger for a funding lot: opens a confirmation modal
 * and submits the lot id to the `rollbackFunding` action.
 */
import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { formatUsdtMilli } from "@/frontend/format"
import { rollbackFunding } from "./actions"

export function RollbackFundingButton({
  id,
  usdtValue,
}: {
  readonly id: string
  readonly usdtValue: number
}) {
  return (
    <FormModal
      size="sm"
      titleClassName="text-lg font-bold text-ink"
      title="تراجع عن التمويل"
      triggerLabel={
        <>
          <Icon name="trash" /> تراجع
        </>
      }
      triggerClassName="btn btn-secondary"
    >
      {(close) => (
        <form action={rollbackFunding}>
          <p className="hint mt-3">
            {formatUsdtMilli(usdtValue)} USDT. هيتم حذف حركة التمويل وإعادة حساب WAC والرصيد.
          </p>
          <input type="hidden" name="id" value={id} />
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn" onClick={close}>
              إلغاء
            </button>
            <SubmitButton className="btn btn-danger">تأكيد التراجع</SubmitButton>
          </div>
        </form>
      )}
    </FormModal>
  )
}
