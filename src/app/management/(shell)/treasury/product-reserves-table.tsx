"use client"
import Link from "next/link"
import type { ProductReserveSummaryDto } from "@/api/contracts"
import { DataTable, type DataTableColumn } from "@/app/management/data-table"
import { FormModal } from "@/app/form-modal"
import { formatMilliCurrency } from "@/frontend/format"
import { adjustProductReserveFromTreasury } from "./actions"

export function ProductReservesTable({
  reserves,
}: {
  readonly reserves: readonly ProductReserveSummaryDto[]
}) {
  return (
    <section className="mt-6" aria-label="احتياطي المنتجات">
      <div className="card">
        <h2 className="text-base font-bold text-ink">احتياطي المنتجات</h2>
        <p className="mt-1 text-sm text-muted">
          كل منتج له رصيد احتياطي مستقل وسقف افتراضي = 2 × تكلفته. الفائض يتحول إلى ربح.
        </p>

        <div className="kpi-grid mt-4">
          <div className="card">
            <div className="card-body">
              <p className="card-kicker">عدد المنتجات</p>
              <p className="card-amount" dir="ltr">{reserves.length}</p>
            </div>
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={reserves}
          getRowKey={(reserve) => reserve.productId}
          searchValue={(reserve) => reserve.productName}
          emptyMessage="لا توجد منتجات."
          renderCard={(reserve) => (
            <article className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
              <p className="text-sm font-bold text-ink">{reserve.productName}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div><p className="card-kicker">الرصيد</p><p className="num mt-1 text-sm font-bold text-ink" dir="ltr">{formatMilliCurrency(reserve.balanceValue, reserve.currency)}</p></div>
                <div><p className="card-kicker">السقف</p><p className="num mt-1 text-sm text-ink" dir="ltr">{formatMilliCurrency(reserve.ceilingValue, reserve.currency)}</p></div>
                <div><p className="card-kicker">المتاح حتى السقف</p><p className="num mt-1 text-sm text-ink" dir="ltr">{formatMilliCurrency(reserve.headroomValue, reserve.currency)}</p></div>
                <div><p className="card-kicker">الفائض</p><p className="num mt-1 text-sm text-ink" dir="ltr">{formatMilliCurrency(reserve.overflowTotalValue, reserve.currency)}</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/management/products/${reserve.productId}`} className="btn">فتح المنتج</Link>
                <FormModal triggerLabel="تعديل" title="تعديل احتياطي المنتج" triggerClassName="btn">
                  <form action={adjustProductReserveFromTreasury.bind(null, reserve.productId)} className="mt-4 rounded-xl border border-line p-4">
                    <div className="field mt-3">
                      <label htmlFor={`reserve-action-m-${reserve.productId}`}>النوع</label>
                      <select id={`reserve-action-m-${reserve.productId}`} name="action" className="input" defaultValue="reserve">
                        <option value="reserve">إيداع</option>
                        <option value="release">تحرير</option>
                      </select>
                    </div>
                    <div className="field mt-2">
                      <label htmlFor={`reserve-value-m-${reserve.productId}`}>القيمة (EGP)</label>
                      <input id={`reserve-value-m-${reserve.productId}`} name="value" type="number" step="0.01" min="0.01" required className="input" />
                    </div>
                    <div className="field mt-2">
                      <label htmlFor={`reserve-note-m-${reserve.productId}`}>ملاحظة</label>
                      <input id={`reserve-note-m-${reserve.productId}`} name="note" type="text" maxLength={255} className="input" />
                    </div>
                    <button type="submit" className="btn btn-primary mt-3">تنفيذ</button>
                  </form>
                </FormModal>
              </div>
            </article>
          )}
        />
      </div>
    </section>
  )
}

const columns: readonly DataTableColumn<ProductReserveSummaryDto>[] = [
  {
    key: "product",
    header: "المنتج",
    sortValue: (r) => r.productName,
    render: (r) => <span className="font-bold text-ink">{r.productName}</span>,
  },
  {
    key: "balance",
    header: "الرصيد",
    sortValue: (r) => r.balanceValue,
    render: (r) => <span className="num font-bold text-ink" dir="ltr">{formatMilliCurrency(r.balanceValue, r.currency)}</span>,
  },
  {
    key: "ceiling",
    header: "السقف",
    sortValue: (r) => r.ceilingValue,
    render: (r) => <span className="num text-ink" dir="ltr">{formatMilliCurrency(r.ceilingValue, r.currency)}</span>,
  },
  {
    key: "headroom",
    header: "المتاح حتى السقف",
    sortValue: (r) => r.headroomValue,
    render: (r) => <span className="num text-ink" dir="ltr">{formatMilliCurrency(r.headroomValue, r.currency)}</span>,
  },
  {
    key: "overflow",
    header: "الفائض",
    sortValue: (r) => r.overflowTotalValue,
    render: (r) => <span className="num text-ink" dir="ltr">{formatMilliCurrency(r.overflowTotalValue, r.currency)}</span>,
  },
  {
    key: "action",
    header: "إجراء",
    render: (r) => (
      <div className="flex flex-wrap gap-2">
        <Link href={`/management/products/${r.productId}`} className="btn">فتح المنتج</Link>
        <FormModal triggerLabel="تعديل" title="تعديل احتياطي المنتج" triggerClassName="btn">
          <form action={adjustProductReserveFromTreasury.bind(null, r.productId)} className="mt-4 rounded-xl border border-line p-4">
            <div className="field mt-3">
              <label htmlFor={`reserve-action-${r.productId}`}>النوع</label>
              <select id={`reserve-action-${r.productId}`} name="action" className="input" defaultValue="reserve">
                <option value="reserve">إيداع</option>
                <option value="release">تحرير</option>
              </select>
            </div>
            <div className="field mt-2">
              <label htmlFor={`reserve-value-${r.productId}`}>القيمة (EGP)</label>
              <input id={`reserve-value-${r.productId}`} name="value" type="number" step="0.01" min="0.01" required className="input" />
            </div>
            <div className="field mt-2">
              <label htmlFor={`reserve-note-${r.productId}`}>ملاحظة</label>
              <input id={`reserve-note-${r.productId}`} name="note" type="text" maxLength={255} className="input" />
            </div>
            <button type="submit" className="btn btn-primary mt-3">تنفيذ</button>
          </form>
        </FormModal>
      </div>
    ),
  },
]
