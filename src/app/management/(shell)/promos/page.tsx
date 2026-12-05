/**
 * /management/promos route: renders the admin promo code list and the form for
 * creating or toggling discount codes.
 */

import { adminGet } from "@/frontend/admin"
import type { AdminPromoDto } from "@/api/contracts"
import { createPromo } from "./actions"
import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { PromoListTable } from "./promo-list-table"

export const dynamic = "force-dynamic"

const errorMessages: Record<string, string> = {
  percent: "تحقق من نسبة الخصم.",
  code: "أدخل كودًا غير فارغ.",
  kind: "نوع مش صالح.",
  amount: "المبلغ لازم يكون موجب.",
  maxuses: "عدد الاستخدامات لازم يكون رقم صحيح موجب.",
  date: "تاريخ مش صالح.",
  duplicate: "الكود مستخدم بالفعل.",
}

const okMessages: Record<string, string> = {
  created: "تم إنشاء الكوبون.",
  toggled: "تم تحديث الحالة.",
}

export default async function PromosPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>
}) {
  const query = await searchParams
  const promos = await adminGet<AdminPromoDto[]>("/api/admin/promos")

  return (
    <main>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow"><Icon name="tag" size={12} />التسويق</p>
          <h1 className="display-2 mt-3">كوبونات الخصم</h1>
          <p className="lede mt-2 text-sm">تُطبَّق الكوبونات عند إنشاء الطلب، ولا يخفض الخصم السعر دون تكلفة المورّد.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="hud-chip"><Icon name="tag" size={12} />{promos.length} كوبون</span>
          <FormModal triggerLabel="كوبون خصم جديد" title="كوبون خصم جديد" triggerClassName="btn btn-primary">
            <form action={createPromo} className="mt-4 stack">
              <div className="field">
                <label htmlFor="code">الكود</label>
                <input id="code" type="text" name="code" dir="ltr" autoComplete="off" />
              </div>
              <div className="field">
                <label htmlFor="kind">النوع</label>
                <select id="kind" name="kind" defaultValue="PERCENT">
                  <option value="PERCENT">نسبة مئوية</option>
                  <option value="FIXED">مبلغ ثابت</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="value">القيمة</label>
                <input id="value" type="number" name="value" min={1} step="any" />
                <p className="hint">للنوع "مبلغ ثابت": يُدخل بالجنيه ويُخزَّن بالدولار (تحويل بسعر اليوم).</p>
              </div>
              <div className="field">
                <label htmlFor="maxUses">عدد الاستخدامات (فارغ = بلا حد)</label>
                <input id="maxUses" type="number" name="maxUses" min={1} step={1} />
              </div>
              <div className="field">
                <label htmlFor="expiresAt">تاريخ الانتهاء (فارغ = بلا انتهاء)</label>
                <input id="expiresAt" type="date" name="expiresAt" />
              </div>
              <SubmitButton className="btn btn-primary btn-block"><Icon name="plus" size={15} /> إنشاء الكوبون</SubmitButton>
            </form>
          </FormModal>
        </div>
      </header>

      {query.error && errorMessages[query.error] ? (
        <p className="alert mt-4">{errorMessages[query.error]}</p>
      ) : query.error ? (
        <p className="alert mt-4">تحقق من البيانات المدخلة.</p>
      ) : null}
      {query.ok && okMessages[query.ok] ? <p className="notice mt-4">{okMessages[query.ok]}</p> : null}

      <div className="mt-6">
        <section>
          <h2 className="text-base font-bold text-ink">الكوبونات الحالية</h2>

          <PromoListTable promos={promos} />
        </section>
      </div>
    </main>
  )
}
