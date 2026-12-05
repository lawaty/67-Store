"use client"

import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import { RollbackFundingButton } from "./rollback-funding-button"
import { formatMinor, formatUsdtMilli } from "@/frontend/format"

export type TreasuryOperation = {
  key: string
  createdAt: string
  type: "تمويل" | "خصم طلب"
  id?: string
  usdtInValue: number | null
  usdtOutValue: number | null
  egpValue: number
  wacEgpValue: number
}

const columns: readonly DataTableColumn<TreasuryOperation>[] = [
  {
    key: "date",
    header: "التاريخ",
    sortValue: (row) => row.createdAt,
    render: (row) => <span className="num text-sm text-muted">{row.createdAt}</span>,
  },
  {
    key: "type",
    header: "النوع",
    render: (row) => <span className="hud-chip">{row.type}</span>,
  },
  {
    key: "usdtIn",
    header: "USDT داخل",
    sortValue: (row) => row.usdtInValue ?? 0,
    render: (row) =>
      row.usdtInValue === null ? (
        <span className="text-muted">—</span>
      ) : (
        <span className="num font-bold text-jade" dir="ltr">{formatUsdtMilli(row.usdtInValue)}</span>
      ),
  },
  {
    key: "usdtOut",
    header: "USDT خارج",
    sortValue: (row) => row.usdtOutValue ?? 0,
    render: (row) =>
      row.usdtOutValue === null ? (
        <span className="text-muted">—</span>
      ) : (
        <span className="num font-bold" dir="ltr">{formatUsdtMilli(row.usdtOutValue)}</span>
      ),
  },
  {
    key: "egp",
    header: "EGP",
    sortValue: (row) => row.egpValue,
    render: (row) => <span className="num" dir="ltr">{formatMinor(row.egpValue, "EGP")}</span>,
  },
  {
    key: "wac",
    header: "WAC",
    sortValue: (row) => row.wacEgpValue,
    render: (row) => <span className="num" dir="ltr">{formatMinor(row.wacEgpValue, "EGP")}</span>,
  },
  {
    key: "action",
    header: "إجراء",
    render: (row) =>
      row.type === "تمويل" && row.id ? (
        <RollbackFundingButton id={row.id} usdtValue={row.usdtInValue as number} />
      ) : (
        <span className="text-muted">—</span>
      ),
  },
]

const filters: readonly DataTableFilter<TreasuryOperation>[] = [
  {
    id: "type",
    label: "النوع",
    options: [
      { value: "funding", label: "تمويل" },
      { value: "consumption", label: "خصم طلب" },
    ],
    predicate: (row, value) =>
      value === "funding" ? row.type === "تمويل" : row.type === "خصم طلب",
  },
]

export function TreasuryOperationsTable({
  operations,
}: {
  readonly operations: readonly TreasuryOperation[]
}) {
  return (
    <DataTable
      className="mt-4"
      columns={columns}
      rows={operations}
      getRowKey={(row) => row.key}
      searchValue={(row) => `${row.type} ${row.createdAt}`}
      filters={filters}
      initialSort={{ key: "date", dir: "desc" }}
      emptyMessage="مفيش عمليات"
      renderCard={(row) => (
        <article className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-center justify-between gap-3">
            <span className="hud-chip">{row.type}</span>
            <span className="num text-xs text-muted">{row.createdAt}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <p className="card-kicker">USDT داخل</p>
              <p className="num mt-1 text-sm font-bold text-jade">
                {row.usdtInValue === null ? "—" : formatUsdtMilli(row.usdtInValue)}
              </p>
            </div>
            <div>
              <p className="card-kicker">USDT خارج</p>
              <p className="num mt-1 text-sm font-bold text-ink">
                {row.usdtOutValue === null ? "—" : formatUsdtMilli(row.usdtOutValue)}
              </p>
            </div>
            <div><p className="card-kicker">EGP</p><p className="num mt-1 text-sm font-bold text-ink">{formatMinor(row.egpValue, "EGP")}</p></div>
            <div><p className="card-kicker">WAC</p><p className="num mt-1 text-sm text-muted">{formatMinor(row.wacEgpValue, "EGP")}</p></div>
          </div>
          {row.type === "تمويل" && row.id ? (
            <div className="mt-3">
              <RollbackFundingButton id={row.id} usdtValue={row.usdtInValue as number} />
            </div>
          ) : null}
        </article>
      )}
    />
  )
}
