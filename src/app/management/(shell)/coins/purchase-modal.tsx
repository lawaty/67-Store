"use client"
/**
 * Compact coin-purchase dialog. Records a manual deposit in major units;
 * Paymob and Crypto gateways are not live yet.
 */
import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { recordDeposit } from "./actions"

export function PurchaseModal() {
  return (
    <FormModal
      size="sm"
      titleClassName="text-lg font-bold text-ink"
      title="شراء جديد"
      triggerLabel={
        <>
          <Icon name="plus" size={15} /> شراء جديد
        </>
      }
      triggerClassName="btn btn-primary"
    >
      <form action={recordDeposit}>
        <div className="mt-4 stack">
          <div className="field">
            <label htmlFor="purchaseClientId">معرّف العميل</label>
            <input id="purchaseClientId" name="clientId" type="text" dir="ltr" required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="field">
              <label htmlFor="purchaseCurrency">العملة</label>
              <select id="purchaseCurrency" name="currency" defaultValue="EGP">
                <option value="EGP">EGP</option>
                <option value="USD">USDT</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="purchaseAmount">المبلغ</label>
              <input
                id="purchaseAmount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                required
              />
            </div>
          </div>
        </div>
        <p className="hint mt-3">
          <Icon name="shield" size={14} /> تسجيل يدوي؛ بوابات بيموب وCrypto مش شغالة لسه.
        </p>
        <SubmitButton className="btn btn-primary btn-block mt-4">تسجيل الشراء</SubmitButton>
      </form>
    </FormModal>
  )
}
