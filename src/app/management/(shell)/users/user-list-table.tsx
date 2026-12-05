"use client"

import Link from "next/link"
import { DataTable, type DataTableColumn } from "@/app/management/data-table"
import type { AdminUserRowDto } from "@/api/contracts"
import { Avatar } from "@/app/avatar"
import { WalletAdjustModal } from "./wallet-adjust-modal"
import { ClickableCard } from "@/app/management/clickable-row"

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleString("ar-EG")
  } catch {
    return value
  }
}

const columns: readonly DataTableColumn<AdminUserRowDto>[] = [
  {
    key: "user",
    header: "المستخدم",
    sortValue: (row) => row.username,
    className: "relative",
    render: (row) => (
      <>
        <Link
          href={`/management/users/${row.id}`}
          className="absolute inset-0 z-20"
          aria-label={`فتح تفاصيل ${row.username}`}
        />
        <div className="relative z-10 flex items-center gap-2">
          <Avatar name={row.username} size="sm" />
          <div>
            <p className="font-semibold text-ink">{row.username}</p>
            <p className="text-sm text-muted">{row.email}</p>
          </div>
        </div>
      </>
    ),
  },
  {
    key: "balance",
    header: "الرصيد",
    sortValue: (row) => row.coinBalance,
    render: (row) => <span className="num font-bold text-ink">{row.coinBalance}</span>,
  },
  {
    key: "created",
    header: "تاريخ الإنشاء",
    sortValue: (row) => row.createdAt,
    render: (row) => <span className="num text-sm text-muted">{formatDate(row.createdAt)}</span>,
  },
  {
    key: "action",
    header: "",
    render: (row) => (
      <div className="flex flex-wrap items-center gap-2">
        <WalletAdjustModal clientId={row.clientId} accountId={row.id} returnTo="users" />
      </div>
    ),
  },
]

export function UserListTable({ rows }: { readonly rows: readonly AdminUserRowDto[] }) {
  return (
    <DataTable
      className="mt-4"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      searchValue={(row) => `${row.username} ${row.email} ${row.id}`}
      emptyMessage="مفيش حسابات بعد."
      renderCard={(row) => (
        <ClickableCard href={`/management/users/${row.id}`} className="block cursor-pointer rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-center gap-2 min-w-0">
            <Avatar name={row.username} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{row.username}</p>
              <p className="truncate text-sm text-muted">{row.email}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-line bg-raised/50 p-2.5">
              <p className="card-kicker">الرصيد</p>
              <p className="num mt-1 font-bold text-ink">{row.coinBalance}</p>
            </div>
            <div className="rounded-xl border border-line bg-raised/50 p-2.5">
              <p className="card-kicker">تاريخ الإنشاء</p>
              <p className="num mt-1 text-sm text-muted">{formatDate(row.createdAt)}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <WalletAdjustModal clientId={row.clientId} accountId={row.id} returnTo="users" />
          </div>
        </ClickableCard>
      )}
    />
  )
}
