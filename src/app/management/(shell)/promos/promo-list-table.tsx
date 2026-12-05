"use client"

import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import type { AdminPromoDto } from "@/api/contracts"
import { togglePromo } from "./actions"
import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"

function promoValue(promo: AdminPromoDto) {
  return promo.kind === "PERCENT"
    ? `${((promo.percent ?? 0) / 100).toFixed(2)}%`
    : `${((promo.amountEgpValue ?? 0) / 100).toFixed(2)} ج.م`
}

function promoExpiry(promo: AdminPromoDto) {
  return promo.expiresAt ? new Date(promo.expiresAt).toLocaleDateString("ar") : "بلا انتهاء"
}

const columns: readonly DataTableColumn<AdminPromoDto>[] = [
  {
    key: "code",
    header: "الكود",
    sortValue: (promo) => promo.code,
    render: (promo) => <span className="num font-bold text-ink" dir="ltr">{promo.code}</span>,
  },
  {
    key: "kind",
    header: "النوع",
    render: (promo) => (promo.kind === "PERCENT" ? "نسبة" : "مبلغ ثابت"),
  },
  {
    key: "value",
    header: "القيمة",
    render: (promo) => <span className="num" dir="ltr">{promoValue(promo)}</span>,
  },
  {
    key: "uses",
    header: "الاستخدامات",
    sortValue: (promo) => promo.uses,
    render: (promo) => (
      <span className="num">{promo.uses} / {promo.maxUses === null ? "بلا حد" : promo.maxUses}</span>
    ),
  },
  {
    key: "expiry",
    header: "الانتهاء",
    sortValue: (promo) =>
      promo.expiresAt ? new Date(promo.expiresAt).getTime() : Number.POSITIVE_INFINITY,
    render: (promo) => <span className="text-sm text-muted">{promoExpiry(promo)}</span>,
  },
  {
    key: "status",
    header: "الحالة",
    render: (promo) => (
      <span className={promo.active ? "badge badge-paid" : "badge badge-expired"}>
        {promo.active ? "نشط" : "معطّل"}
      </span>
    ),
  },
  {
    key: "actions",
    header: "",
    render: (promo) => (
      <form action={togglePromo}>
        <input type="hidden" name="id" value={promo.id} />
        <input type="hidden" name="active" value={String(promo.active)} />
        <SubmitButton className="btn btn-ghost btn-sm">
          {promo.active ? "تعطيل" : "تفعيل"}
        </SubmitButton>
      </form>
    ),
  },
]

const filters: readonly DataTableFilter<AdminPromoDto>[] = [
  {
    id: "status",
    label: "الحالة",
    options: [
      { value: "active", label: "نشط" },
      { value: "inactive", label: "معطّل" },
    ],
    predicate: (row, value) => (value === "active" ? row.active : !row.active),
  },
  {
    id: "kind",
    label: "النوع",
    options: [
      { value: "PERCENT", label: "نسبة" },
      { value: "FIXED", label: "مبلغ ثابت" },
    ],
    predicate: (row, value) => row.kind === value,
  },
]

export function PromoListTable({
  promos,
  rows,
}: {
  promos?: readonly AdminPromoDto[]
  rows?: readonly AdminPromoDto[]
}) {
  const data = promos ?? rows ?? []
  return (
    <DataTable
      className="mt-4"
      columns={columns}
      rows={data}
      getRowKey={(promo) => promo.id}
      searchValue={(promo) => promo.code}
      filters={filters}
      initialSort={{ key: "code", dir: "asc" }}
      emptyMessage="مفيش كوبونات خصم بعد."
      renderCard={(promo) => (
        <article className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-center justify-between gap-3">
            <span className="num text-sm font-bold text-ink" dir="ltr">{promo.code}</span>
            <span className={promo.active ? "badge badge-paid" : "badge badge-expired"}>
              {promo.active ? "نشط" : "معطّل"}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-line bg-raised/50 p-2.5">
              <p className="card-kicker">القيمة</p>
              <p className="num mt-1 font-bold text-ink" dir="ltr">{promoValue(promo)}</p>
            </div>
            <div className="rounded-xl border border-line bg-raised/50 p-2.5">
              <p className="card-kicker">الاستخدامات</p>
              <p className="num mt-1 font-bold text-ink">{promo.uses} / {promo.maxUses === null ? "∞" : promo.maxUses}</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted">{promoExpiry(promo)} · {promo.kind === "PERCENT" ? "نسبة" : "مبلغ ثابت"}</p>
          <form action={togglePromo} className="mt-3">
            <input type="hidden" name="id" value={promo.id} />
            <input type="hidden" name="active" value={String(promo.active)} />
            <SubmitButton className="btn btn-ghost btn-sm btn-block">
              {promo.active ? "تعطيل" : "تفعيل"}
            </SubmitButton>
          </form>
        </article>
      )}
    />
  )
}
