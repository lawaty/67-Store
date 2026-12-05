"use client"

import { useMemo } from "react"
import type { AdminOrderRowDto, AdminOrderSourceDto, OrderStatusDto } from "@/api/contracts"
import { statusClass, statusLabel } from "@/app/status-label"
import { Avatar } from "@/app/avatar"
import { ClickableCard } from "@/app/management/clickable-row"
import { OrderActions } from "./order-actions"
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import { formatMinor, formatUsdtMilli } from "@/frontend/format"

const ALL_STATUSES: OrderStatusDto[] = [
  "CREATED",
  "AWAITING_PAYMENT",
  "PAID",
  "FULFILLING",
  "DELIVERED",
  "FAILED",
  "EXPIRED",
  "REFUNDED",
]

const SOURCE_LABELS: Record<AdminOrderSourceDto, string> = {
  STOREFRONT: "المتجر",
  MANUAL: "يدوي",
}

function sourceLabel(source: AdminOrderSourceDto): string {
  return SOURCE_LABELS[source]
}

function sourceClass(source: AdminOrderSourceDto): string {
  return source === "MANUAL" ? "badge badge-expired" : "badge"
}

function currencyLabel(currency: string): string {
  return currency === "USD" ? "USDT" : currency
}
function formatMoney(value: number, currency: string): string {
  return `${formatMinor(value, currency)} ${currencyLabel(currency)}`
}
function formatExactCost(usdtValue: number, currency: string): string {
  return `${formatUsdtMilli(usdtValue)} ${currencyLabel(currency)}`
}

function formatDate(value: string | null) {
  if (value === null) return ""
  const date = new Date(value)
  try {
    return date.toLocaleString("ar-EG")
  } catch {
    return date.toISOString()
  }
}

const orderFilters: readonly DataTableFilter<AdminOrderRowDto>[] = [
  {
    id: "status",
    label: "الحالة",
    options: ALL_STATUSES.map((s) => ({ value: s, label: statusLabel(s) })),
    predicate: (row, value) => row.status === value,
  },
  {
    id: "source",
    label: "المصدر",
    options: [
      { value: "STOREFRONT", label: "المتجر" },
      { value: "MANUAL", label: "يدوي" },
    ],
    predicate: (row, value) => row.source === value,
  },
]

export function OrderListTable({ rows }: { readonly rows: readonly AdminOrderRowDto[] }) {
  const hasDiscountOrCost =
    rows.some((row) => row.discountValue !== null) ||
    rows.some((row) => row.costValue !== null) ||
    rows.some((row) => row.costUsdtValue !== null)

  const columns = useMemo<readonly DataTableColumn<AdminOrderRowDto>[]>(() => {
    const cols: DataTableColumn<AdminOrderRowDto>[] = [
      {
        key: "token",
        header: "الطلب",
        render: (order) => (
          <a className="num text-sm font-bold text-ember hover:underline" href={`/order/${order.token}`}>
            {order.token.slice(0, 8).toUpperCase()}
          </a>
        ),
      },
      {
        key: "user",
        header: "المستخدم",
        render: (order) => (
          <div className="relative group inline-flex items-center gap-2">
            <Avatar name={order.user.username ?? "?"} size="sm" />
            {order.user.id !== null ? (
              <a href={`/management/users/${order.user.id}`} className="text-sm font-semibold text-ember hover:underline">
                {order.user.username ?? "—"}
              </a>
            ) : (
              <span className="text-sm">{order.user.username ?? "ضيف"}</span>
            )}
            <div className="absolute z-30 start-0 top-full mt-2 w-56 rounded-xl border border-line bg-surface p-3 shadow-e2 opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition">
              <div className="flex items-center gap-3">
                <Avatar name={order.user.username ?? "?"} size="md" />
                <div className="min-w-0">
                  <p className="font-bold text-ink truncate">{order.user.username ?? "ضيف"}</p>
                  <p className="text-sm text-muted truncate" dir="ltr">{order.user.email ?? "—"}</p>
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        key: "productName",
        header: "اسم المنتج",
        render: (order) => <span className="font-semibold">{order.productName}</span>,
      },
      {
        key: "profile",
        header: "الملف",
        render: (order) => (
          <span className="num text-sm" dir="ltr">
            {`${order.profile.game.toUpperCase()} · ${order.profile.userId}/${order.profile.serverId}`}
          </span>
        ),
      },
      {
        key: "price",
        header: "السعر",
        sortValue: (order) => order.price.value,
        render: (order) => <span className="num font-bold" dir="ltr">{formatMoney(order.price.value, order.price.currency)}</span>,
      },
    ]

    if (hasDiscountOrCost) {
      cols.push({
        key: "discount",
        header: "الخصم",
        render: (order) =>
          order.discountValue !== null ? (
            <span className="num" dir="ltr">{formatMoney(order.discountValue, order.price.currency)}</span>
          ) : (
            <span>-</span>
          ),
      })
      cols.push({
        key: "cost",
        header: "التكلفة",
        render: (order) =>
          order.costUsdtValue != null ? (
            <span className="num" dir="ltr">{formatExactCost(order.costUsdtValue, order.price.currency)}</span>
          ) : order.costValue !== null ? (
            <span className="num" dir="ltr">{formatMoney(order.costValue, order.price.currency)}</span>
          ) : (
            <span>-</span>
          ),
      })
    }

    cols.push(
      {
        key: "source",
        header: "المصدر",
        render: (order) => <span className={sourceClass(order.source)}>{sourceLabel(order.source)}</span>,
      },
      {
        key: "status",
        header: "الحالة",
        render: (order) => <span className={statusClass(order.status)}>{statusLabel(order.status)}</span>,
      },
      {
        key: "createdAt",
        header: "تاريخ الإنشاء",
        sortValue: (order) => (order.createdAt ? new Date(order.createdAt).getTime() : 0),
        render: (order) => <span className="num text-sm text-muted">{formatDate(order.createdAt)}</span>,
      },
      {
        key: "actions",
        header: "الإجراءات",
        render: (order) => <OrderActions id={order.id} status={order.status} source={order.source} />,
      },
    )

    return cols
  }, [hasDiscountOrCost])

  const checkoutGroups = useMemo(() => {
    const groups = new Map<string, AdminOrderRowDto[]>()
    for (const row of rows) {
      const id = row.checkout?.id ?? row.checkoutId ?? null
      if (id === null || id === undefined || id === "") continue
      const key = String(id)
      const list = groups.get(key)
      if (list === undefined) groups.set(key, [row])
      else list.push(row)
    }
    return [...groups.entries()]
  }, [rows])

  const legacyRows = useMemo(
    () => rows.filter((row) => {
      const id = row.checkout?.id ?? row.checkoutId ?? null
      return id === null || id === undefined || id === ""
    }),
    [rows],
  )

  const renderTable = (tableRows: readonly AdminOrderRowDto[]) => (
    <DataTable
      className="mt-4"
      columns={columns}
      rows={tableRows}
      getRowKey={(order) => order.id}
      searchValue={(order) =>
        `${order.id} ${order.token} ${order.user.username ?? ""} ${order.productName}`
      }
      filters={orderFilters}
      emptyMessage="مفيش نتائج مطابقة."
      renderCard={(order) => (
        <ClickableCard href={`/order/${order.token}`} className="rounded-2xl border border-line bg-surface p-4 shadow-e1 transition hover:border-ember/30 cursor-pointer">
          <div className="flex items-center justify-between gap-3">
            <a href={`/order/${order.token}`} className="num text-sm font-bold text-ember hover:underline">
              #{order.token.slice(0, 8).toUpperCase()}
            </a>
            <span className={statusClass(order.status)}>{statusLabel(order.status)}</span>
          </div>
          <div className="mt-2">
            <span className={sourceClass(order.source)}>{sourceLabel(order.source)}</span>
          </div>
          <p className="mt-2 text-sm font-bold text-ink">{order.productName}</p>
          <div className="mt-2 space-y-1 text-sm">
            <div className="flex items-center gap-2">
              <Avatar name={order.user.username ?? "?"} size="sm" />
              <div className="min-w-0">
                {order.user.id !== null ? (
                  <a href={`/management/users/${order.user.id}`} className="font-semibold text-ember hover:underline">
                    {order.user.username ?? "—"}
                  </a>
                ) : (
                  <span className="font-semibold">{order.user.username ?? "ضيف"}</span>
                )}
                <p className="text-xs text-muted truncate" dir="ltr">{order.user.email ?? "—"}</p>
              </div>
            </div>
            <p className="num text-xs text-muted" dir="ltr">
              {`${order.profile.game.toUpperCase()} · ${order.profile.userId}/${order.profile.serverId}`}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="num text-sm font-bold text-ink" dir="ltr">{formatMoney(order.price.value, order.price.currency)}</span>
            <span className="num text-xs text-muted">{formatDate(order.createdAt)}</span>
          </div>
          <div className="mt-3 border-t border-line pt-3">
            <OrderActions id={order.id} status={order.status} source={order.source} />
          </div>
        </ClickableCard>
      )}
    />
  )

  if (rows.length === 0) {
    return <div className="mt-4"><p className="empty">مفيش نتائج مطابقة.</p></div>
  }

  return (
    <div className="space-y-4">
      {checkoutGroups.map(([id, groupRows]) => {
        const checkout = groupRows.map((r) => r.checkout).find((c) => c != null) ?? null
        const total = checkout?.totalValue ?? groupRows.reduce((sum, r) => sum + r.price.value - (r.discountValue ?? 0), 0)
        const currency = checkout?.currency ?? groupRows[0].price.currency
        const status = (checkout?.status ?? groupRows[0].status) as OrderStatusDto
        const ref = checkout?.token ? checkout.token.slice(0, 8).toUpperCase() : String(id)
        return (
          <section key={id} className="space-y-2">
            <div className="rounded-2xl border border-line bg-surface p-3 shadow-e1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="num text-sm font-bold text-ember">{ref}</span>
                <span className="num text-sm font-bold text-ink" dir="ltr">{formatMoney(total, currency)}</span>
                <span className={statusClass(status)}>{statusLabel(status)}</span>
              </div>
            </div>
            {renderTable(groupRows)}
          </section>
        )
      })}
      {legacyRows.length > 0 ? renderTable(legacyRows) : null}
    </div>
  )
}
