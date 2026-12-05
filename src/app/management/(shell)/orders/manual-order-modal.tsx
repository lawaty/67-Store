"use client"
/**
 * Dialog for creating a manual order for a registered client.
 */
import type { AdminProductOptionDto } from "@/api/contracts"
import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { createManualOrder } from "./actions"
import { UserPicker } from "./user-picker"

export function ManualOrderModal({ products }: { products: AdminProductOptionDto[] }) {
  return (
    <FormModal
      size="md"
      titleClassName="text-lg font-bold text-ink"
      title="الطلب اليدوي"
      triggerLabel={<><Icon name="plus" size={15} /> طلب يدوي</>}
      triggerClassName="btn btn-primary"
    >
      <form action={createManualOrder}>
        <div className="mt-4 stack">
          <UserPicker />
          <div className="field">
            <label htmlFor="manualProductId">المنتج</label>
            <select id="manualProductId" name="productId" required defaultValue="">
              <option value="" disabled>اختر منتج</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="field">
              <label htmlFor="manualUserId">معرف اللاعب</label>
              <input id="manualUserId" name="userId" type="text" dir="ltr" required />
            </div>
            <div className="field">
              <label htmlFor="manualServerId">السيرفر</label>
              <input id="manualServerId" name="serverId" type="text" dir="ltr" required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="manualPlayerName">اسم اللاعب</label>
            <input id="manualPlayerName" name="playerName" type="text" />
          </div>
        </div>
        <p className="hint mt-3">الطلب بيتسجل غير مدفوع، وبيتدفع من محفظة العميل بعد "تأكيد الدفع".</p>
        <SubmitButton className="btn btn-primary btn-block mt-4">إنشاء الطلب</SubmitButton>
      </form>
    </FormModal>
  )
}
