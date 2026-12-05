"use client"

import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { saveVipOverride, clearVipOverride } from "./actions"

export function VipOverrideModal({
  accountId,
  defaultPercent,
  defaultNote,
  hasOverride,
}: {
  readonly accountId: string
  readonly defaultPercent: number
  readonly defaultNote: string
  readonly hasOverride: boolean
}) {
  const percentId = `vipMarkupPercent-${accountId}`
  const noteId = `vipNote-${accountId}`

  return (
    <FormModal
      size="sm"
      closeVariant="ghost"
      title="هامش مخصص"
      triggerLabel="تعديل الهامش"
      triggerClassName="btn btn-ghost btn-sm"
    >
      <form action={saveVipOverride} className="mt-4 stack">
        <input type="hidden" name="accountId" value={accountId} />
        <div className="field">
          <label htmlFor={percentId}>هامش مخصص (٪)</label>
          <input className="input" id={percentId} name="markupPercent" type="number" min={0} step="0.01" defaultValue={defaultPercent} required />
        </div>
        <div className="field">
          <label htmlFor={noteId}>ملاحظة (اختياري)</label>
          <input className="input" id={noteId} name="note" defaultValue={defaultNote} />
        </div>
        <div className="flex gap-2">
          <SubmitButton className="btn btn-primary btn-sm flex-1"><Icon name="save" size={14} /> حفظ الهامش</SubmitButton>
          {hasOverride ? (
            <button formAction={clearVipOverride} className="btn btn-ghost btn-sm" type="submit">إزالة</button>
          ) : null}
        </div>
      </form>
    </FormModal>
  )
}
