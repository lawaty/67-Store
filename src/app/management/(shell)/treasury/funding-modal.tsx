"use client"
/**
 * Compact funding-lot dialog. Prefills the amount from free USDT and the
 * current maximum live P2P price; both fields display in major units.
 */
import { useState } from "react"
import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { USDT_MILLI_PER_USDT } from "@/shared/usdt"
import { recordFunding } from "./actions"

export function FundingModal({
  defaultEgpPaidValue,
  defaultUsdtValue,
  maxUsdtValue,
}: {
  readonly defaultEgpPaidValue: number
  readonly defaultUsdtValue: number
  readonly maxUsdtValue: number
}) {
  const [usdtValue, setUsdtValue] = useState((defaultUsdtValue / USDT_MILLI_PER_USDT).toFixed(3))
  const usdtAmount = Math.round(Number(usdtValue) * USDT_MILLI_PER_USDT)
  const exceedsFree = Number.isFinite(usdtAmount) && usdtAmount > maxUsdtValue

  return (
    <FormModal
      size="sm"
      titleClassName="text-lg font-bold text-ink"
      title="تمويل جديد"
      triggerLabel={
        <>
          <Icon name="plus" size={15} /> تمويل جديد
        </>
      }
      triggerClassName="btn btn-primary"
    >
      <form action={recordFunding}>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="field">
            <label htmlFor="egpPaid">إجمالي EGP المدفوع</label>
            <input
              id="egpPaid"
              name="egpPaid"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              defaultValue={(defaultEgpPaidValue / 100).toFixed(2)}
            />
          </div>
          <div className="field">
            <label htmlFor="usdt">USDT المستلم</label>
            <input
              id="usdt"
              name="usdt"
              type="number"
              step="0.001"
              min="0.001"
              max={(maxUsdtValue / USDT_MILLI_PER_USDT).toFixed(3)}
              inputMode="decimal"
              required
              value={usdtValue}
              onChange={(event) => setUsdtValue(event.target.value)}
            />
          </div>
        </div>
        <p className="hint mt-3">الحر المتاح: {(maxUsdtValue / USDT_MILLI_PER_USDT).toFixed(3)} USDT</p>
        {exceedsFree ? (
          <p className="alert mt-3">الكمية أكبر من USDT الحر المتاح ({(maxUsdtValue / USDT_MILLI_PER_USDT).toFixed(3)} USDT).</p>
        ) : null}
        <SubmitButton className="btn btn-primary btn-block mt-4" disabled={exceedsFree}>تسجيل التمويل</SubmitButton>
      </form>
    </FormModal>
  )
}
