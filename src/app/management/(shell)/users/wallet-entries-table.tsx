"use client"

import { DataTable, type DataTableColumn } from "@/app/management/data-table"
import type { WalletEntryDto } from "@/api/contracts"

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleString("ar-EG")
  } catch {
    return value
  }
}

const columns: readonly DataTableColumn<WalletEntryDto>[] = [
  {
    key: "amount",
    header: "الحركة",
    sortValue: (entry) => entry.amount,
    render: (entry) => (
      <span className={entry.amount > 0 ? "num font-bold text-jade" : "num font-bold text-danger"} dir="ltr">
        {entry.amount > 0 ? `+${entry.amount}` : entry.amount}
      </span>
    ),
  },
  {
    key: "reason",
    header: "السبب",
    sortValue: (entry) => entry.reason,
    render: (entry) => <span className="font-semibold">{entry.reason}</span>,
  },
  {
    key: "date",
    header: "التاريخ",
    sortValue: (entry) => entry.createdAt,
    render: (entry) => <span className="num text-sm text-muted">{formatDate(entry.createdAt)}</span>,
  },
]

export function WalletEntriesTable({ entries }: { readonly entries: readonly WalletEntryDto[] }) {
  return (
    <DataTable
      columns={columns}
      rows={entries}
      getRowKey={(entry) => entry.id}
      searchValue={(entry) => entry.reason}
      initialSort={{ key: "date", dir: "desc" }}
      emptyMessage="مفيش حركات بعد."
      renderCard={(entry) => (
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-start justify-between gap-3">
            <span className={entry.amount > 0 ? "num text-sm font-bold text-jade" : "num text-sm font-bold text-danger"} dir="ltr">
              {entry.amount > 0 ? `+${entry.amount}` : entry.amount}
            </span>
            <span className="num text-xs text-muted">{formatDate(entry.createdAt)}</span>
          </div>
          <p className="mt-2 text-sm font-semibold text-ink">{entry.reason}</p>
        </div>
      )}
    />
  )
}
