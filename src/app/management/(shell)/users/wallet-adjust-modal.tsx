"use client"

import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { adjustWallet } from "./actions"

export function WalletAdjustModal({
  clientId,
  accountId,
  returnTo,
}: {
  readonly clientId: string
  readonly accountId: string
  readonly returnTo?: "users"
}) {
  const amountId = `walletAmount-${accountId}`
  const reasonId = `walletReason-${accountId}`

  return (
    <FormModal
      size="sm"
      closeVariant="ghost"
      title="تعديل المحفظة"
      triggerLabel="تعديل الرصيد"
      triggerClassName="btn btn-ghost btn-sm"
    >
      <form action={adjustWallet} className="mt-4 stack">
        <input type="hidden" name="clientId" value={clientId} />
        <input type="hidden" name="accountId" value={accountId} />
        {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}
        <div className="field">
          <label htmlFor={amountId}>عدد العملات</label>
          <input className="input" id={amountId} name="amount" type="number" min={1} step={1} required />
        </div>
        <div className="field">
          <label>الاتجاه</label>
          <div className="flex gap-4">
            <label className="check"><input type="radio" name="direction" value="credit" defaultChecked /> إضافة</label>
            <label className="check"><input type="radio" name="direction" value="debit" /> خصم</label>
          </div>
        </div>
        <div className="field">
          <label htmlFor={reasonId}>السبب (مطلوب)</label>
          <input className="input" id={reasonId} name="reason" required />
        </div>
        <SubmitButton className="btn btn-primary btn-block"><Icon name="save" size={15} /> تطبيق</SubmitButton>
      </form>
    </FormModal>
  )
}
