"use client"

import type { ProductReserveViewDto } from "@/api/contracts"
import { FormModal } from "@/app/form-modal"
import { formatMilliCurrency } from "@/frontend/format"
import { adjustProductReserve, saveProductReserveCeiling } from "./actions"

type ReserveSectionProps = {
  readonly productId: string
  readonly view: ProductReserveViewDto
}

export function ProductReserveSection({ productId, view }: ReserveSectionProps) {
  return (
    <section className="mt-4" aria-label="احتياطي المنتج">
      <article className="card">
        <div>
          <h2 className="text-sm font-bold text-ink">احتياطي المنتج</h2>
          <p className="mt-1 text-xs text-muted">
            السقف الافتراضي = 2 × التكلفة الحالية. عند بلوغ السقف يتحول الفائض إلى ربح.
          </p>
          <p className="mt-1 text-xs text-muted">
            {view.isCustomCeiling ? "مخصص" : "افتراضي (2× التكلفة)"}
          </p>
        </div>

        <div className="kpi-grid mt-4">
          <div className="rounded-xl border border-line p-3">
            <p className="card-kicker">الرصيد</p>
            <p className="card-amount-text" dir="ltr">{formatMilliCurrency(view.balanceValue, view.currency)}</p>
          </div>
          <div className="rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="card-kicker">السقف</p>
              <FormModal triggerLabel="تعديل" title="تعديل سقف الاحتياطي" size="sm" triggerClassName="btn px-2 py-1 text-xs">
                <form action={saveProductReserveCeiling.bind(null, productId)} className="mt-4 rounded-xl border border-line p-4">
                  <h3 className="text-sm font-bold text-ink">تعديل السقف</h3>
                  <div className="field mt-3">
                    <label htmlFor={`reserve-ceiling-${productId}`}>السقف ({view.currency})</label>
                    <input
                      id={`reserve-ceiling-${productId}`}
                      name="ceiling"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      defaultValue={(view.ceilingValue / 1000).toFixed(2)}
                      className="input"
                    />
                  </div>
                  <button type="submit" className="btn btn-primary mt-3">حفظ السقف</button>
                </form>
              </FormModal>
            </div>
            <p className="card-amount-text" dir="ltr">{formatMilliCurrency(view.ceilingValue, view.currency)}</p>
          </div>
          <div className="rounded-xl border border-line p-3">
            <p className="card-kicker">المتاح حتى السقف</p>
            <p className="card-amount-text" dir="ltr">{formatMilliCurrency(view.headroomValue, view.currency)}</p>
          </div>
          <div className="rounded-xl border border-line p-3">
            <p className="card-kicker">إجمالي الفائض المحوّل للربح</p>
            <p className="card-amount-text" dir="ltr">{formatMilliCurrency(view.overflowTotalValue, view.currency)}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-start gap-3">
          <FormModal triggerLabel="حركة يدوية" title="تسجيل حركة احتياطي" size="sm" triggerClassName="btn px-2 py-1 text-xs">
            <form action={adjustProductReserve.bind(null, productId)} className="mt-4 rounded-xl border border-line p-4">
              <h3 className="text-sm font-bold text-ink">حركة يدوية</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div className="field">
                  <label htmlFor={`reserve-action-${productId}`}>النوع</label>
                  <select id={`reserve-action-${productId}`} name="action" className="input" defaultValue="reserve">
                    <option value="reserve">إيداع</option>
                    <option value="release">تحرير</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`reserve-value-${productId}`}>القيمة ({view.currency})</label>
                  <input
                    id={`reserve-value-${productId}`}
                    name="value"
                    type="number"
                    step="0.01"
                    min="0.01"
                    inputMode="decimal"
                    required
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`reserve-note-${productId}`}>ملاحظة</label>
                  <input
                    id={`reserve-note-${productId}`}
                    name="note"
                    type="text"
                    maxLength={255}
                    className="input"
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary mt-3">تنفيذ</button>
            </form>
          </FormModal>

          <form action={saveProductReserveCeiling.bind(null, productId)} className="rounded-xl border border-line p-3">
            <h3 className="text-sm font-bold text-ink">إعادة الافتراضي</h3>
            <input type="hidden" name="ceiling" value="" />
            <p className="mt-2 text-xs text-muted">إزالة السقف المخصص والعودة إلى 2× التكلفة.</p>
            <button type="submit" className="btn mt-3">إعادة الافتراضي (2× التكلفة)</button>
          </form>
        </div>

      </article>
    </section>
  )
}
