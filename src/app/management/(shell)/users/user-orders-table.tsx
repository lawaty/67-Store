"use client"

import Link from "next/link"
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import type { AdminUserOrderDto } from "@/api/contracts"
import { statusClass, statusLabel } from "@/app/status-label"
import { formatMinor } from "@/frontend/format"
import { ClickableCard } from "@/app/management/clickable-row"

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleString("ar-EG")
  } catch {
    return value
  }
}

function currencyLabel(currency: string): string {
  return currency === "USD" ? "USDT" : currency
}

function formatMoney(value: number, currency: string): string {
  return `${formatMinor(value, currency)} ${currencyLabel(currency)}`
}

const columns: readonly DataTableColumn<AdminUserOrderDto>[] = [
  {
    key: "order",
    header: "الطلب",
    sortValue: (order) => order.token,
    render: (order) => (
      <a className="num font-semibold text-ink underline decoration-line underline-offset-4" href={`/order/${order.token}`}>
        {order.token.slice(0, 8).toUpperCase()}
      </a>
    ),
  },
  {
    key: "product",
    header: "المنتج",
    sortValue: (order) => order.productName,
    render: (order) => <span className="font-semibold">{order.productName}</span>,
  },
  {
    key: "profile",
    header: "الملف",
    sortValue: (order) => `${order.game} ${order.userId} ${order.serverId}`,
    render: (order) => <span className="num text-sm text-muted">{order.game.toUpperCase()} · {order.userId}/{order.serverId}</span>,
  },
  {
    key: "price",
    header: "السعر",
    sortValue: (order) => order.price.value,
    render: (order) => <span className="num font-bold" dir="ltr">{formatMoney(order.price.value, order.price.currency)}</span>,
  },
  {
    key: "status",
    header: "الحالة",
    render: (order) => <span className={statusClass(order.status)}>{statusLabel(order.status)}</span>,
  },
  {
    key: "date",
    header: "التاريخ",
    sortValue: (order) => order.createdAt ?? "",
    render: (order) => <span className="num text-sm text-muted">{formatDate(order.createdAt ?? "")}</span>,
  },
]

const filters: readonly DataTableFilter<AdminUserOrderDto>[] = [
  {
    id: "status",
    label: "الحالة",
    options: [
      { value: "CREATED", label: "اتنشأ" },
      { value: "AWAITING_PAYMENT", label: "مستني الدفع" },
      { value: "PAID", label: "اتدفع" },
      { value: "FULFILLING", label: "بيتنفذ" },
      { value: "DELIVERED", label: "تم التسليم" },
      { value: "FAILED", label: "فشل" },
      { value: "EXPIRED", label: "خلصت صلاحيته" },
      { value: "REFUNDED", label: "تم الاسترجاع" },
    ],
    predicate: (row, value) => row.status === value,
  },
]

export function UserOrdersTable({ orders }: { readonly orders: readonly AdminUserOrderDto[] }) {
  return (
    <DataTable
      columns={columns}
      rows={orders}
      getRowKey={(order) => order.token}
      searchValue={(order) => `${order.token} ${order.productName} ${order.game} ${order.userId} ${order.serverId}`}
      filters={filters}
      initialSort={{ key: "date", dir: "desc" }}
      emptyMessage="لا توجد طلبات"
      renderCard={(order) => (
        <ClickableCard href={`/order/${order.token}`} className="block cursor-pointer rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-start justify-between gap-3">
            <span className="num text-sm font-bold text-ink">{order.token.slice(0, 8).toUpperCase()}</span>
            <span className={statusClass(order.status)}>{statusLabel(order.status)}</span>
          </div>
          <p className="mt-2 text-sm font-semibold text-ink">{order.productName}</p>
          <p className="num mt-1 text-sm text-muted">{order.game.toUpperCase()} · {order.userId}/{order.serverId}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="num font-bold" dir="ltr">{formatMoney(order.price.value, order.price.currency)}</span>
            <span className="num text-sm text-muted">{formatDate(order.createdAt ?? "")}</span>
          </div>
        </ClickableCard>
      )}
    />
  )
}
