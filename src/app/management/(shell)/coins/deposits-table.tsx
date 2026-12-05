"use client"

import { DataTable, type DataTableColumn } from "@/app/management/data-table"
import type { TreasuryDashboardDto } from "@/api/contracts"
import { formatMinor } from "@/frontend/format"

type Deposit = TreasuryDashboardDto["deposits"][number]

function currencyLabel(currency: string): string {
  return currency === "USD" ? "USDT" : currency
}

const columns: readonly DataTableColumn<Deposit>[] = [
  {
    key: "date",
    header: "التاريخ",
    sortValue: (d) => d.createdAt,
    render: (d) => <span className="num text-sm text-muted">{d.createdAt}</span>,
  },
  {
    key: "paid",
    header: "المدفوع",
    sortValue: (d) => d.amountValue,
    render: (d) => (
      <>
        <span className="num" dir="ltr">{formatMinor(d.amountValue, d.currency)}</span>{" "}
        <span className="hud-chip">{currencyLabel(d.currency)}</span>
      </>
    ),
  },
  {
    key: "price",
    header: "السعر",
    sortValue: (d) => d.rateValue,
    render: (d) => <span className="num" dir="ltr">{formatMinor(d.rateValue, d.currency)}</span>,
  },
  {
    key: "coins",
    header: "العملات",
    sortValue: (d) => d.coins,
    render: (d) => <span className="num font-bold" dir="ltr">{d.coins}</span>,
  },
  {
    key: "egp",
    header: "قيمة EGP",
    sortValue: (d) => d.egpValue,
    render: (d) => <span className="num" dir="ltr">{formatMinor(d.egpValue, "EGP")}</span>,
  },
  {
    key: "wac",
    header: "WAC",
    sortValue: (d) => d.wacEgpValue,
    render: (d) => <span className="num" dir="ltr">{formatMinor(d.wacEgpValue, "EGP")}</span>,
  },
]

export function DepositsTable({
  deposits,
  rows,
}: {
  deposits?: readonly Deposit[]
  rows?: readonly Deposit[]
}) {
  const data = deposits ?? rows ?? []
  return (
    <DataTable
      className="mt-4"
      columns={columns}
      rows={data}
      getRowKey={(d) => d.id}
      searchValue={(d) => `${d.clientId} ${d.currency} ${d.id}`}
      initialSort={{ key: "date", dir: "desc" }}
      emptyMessage="مفيش عمليات شراء"
      renderCard={(d) => (
        <article className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-center justify-between gap-3">
            <span className="hud-chip">{currencyLabel(d.currency)}</span>
            <span className="num text-xs text-muted">{d.createdAt}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div><p className="card-kicker">المدفوع</p><p className="num mt-1 text-sm font-bold text-ink">{formatMinor(d.amountValue, d.currency)} {currencyLabel(d.currency)}</p></div>
            <div><p className="card-kicker">العملات</p><p className="num mt-1 text-sm font-bold text-ink">{d.coins}</p></div>
            <div><p className="card-kicker">السعر</p><p className="num mt-1 text-sm text-muted">{formatMinor(d.rateValue, d.currency)}</p></div>
            <div><p className="card-kicker">قيمة EGP</p><p className="num mt-1 text-sm text-muted">{formatMinor(d.egpValue, "EGP")}</p></div>
            <div><p className="card-kicker">WAC</p><p className="num mt-1 text-sm text-muted">{formatMinor(d.wacEgpValue, "EGP")}</p></div>
          </div>
        </article>
      )}
    />
  )
}
