"use client"

import Link from "next/link"
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import type { AdminProductDto } from "@/api/contracts"
import { formatMilliUsd, formatMinor } from "@/frontend/format"
import { CostChangeChip } from "./cost-change-chip"

function formatDateTime(value: string | null): string {
  if (value === null) {
    return "-"
  }
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value))
}

function formatCost(product: AdminProductDto): string {
  if (product.costValue !== null) {
    return formatMilliUsd(product.costValue)
  }
  return formatMinor(product.cost.value, "USD")
}

function movementOf(product: AdminProductDto): "up" | "flat" | "down" | null {
  const percent = product.change?.percent
  if (percent == null) return null
  if (percent > 0) return "up"
  if (percent === 0) return "flat"
  return "down"
}

function productCostValue(product: AdminProductDto): number | null {
  return product.costValue ?? product.cost.value
}

const columns: readonly DataTableColumn<AdminProductDto>[] = [
  {
    key: "name",
    header: "الاسم",
    sortValue: (p) => p.name,
    className: "relative",
    render: (product) => (
      <>
        <Link
          href={`/management/products/${product.id}`}
          className="absolute inset-0 z-20"
          aria-label={`فتح تفاصيل ${product.name}`}
        />
        <span className="relative z-10 font-semibold">{product.name}</span>
      </>
    ),
  },
  {
    key: "cost",
    header: "التكلفة (USDT)",
    sortValue: (p) => productCostValue(p) ?? Number.POSITIVE_INFINITY,
    render: (product) => (
      <span className="num" dir="ltr">
        {formatCost(product)}
      </span>
    ),
  },
  {
    key: "change",
    header: "التغير",
    sortValue: (p) => p.change?.percent ?? Number.NEGATIVE_INFINITY,
    render: (product) => <CostChangeChip change={product.change} />,
  },
  {
    key: "status",
    header: "الحالة",
    render: (product) => (
      <div className="flex flex-col gap-1">
        {product.buyable ? (
          <span className="badge badge-paid">قابل للشراء</span>
        ) : (
          <span className="badge">غير قابل للشراء</span>
        )}
        {product.unavailableReason === "insufficient_funds" ? (
          <span className="text-sm text-muted">
            عجز تمويل: <span className="num" dir="ltr">{formatMinor(product.fundingGapValue, "USD")}</span> USDT
          </span>
        ) : null}
        {product.unavailableReason === "inactive" ? (
          <span className="text-sm text-muted">المنتج غير نشط</span>
        ) : null}
        {product.unavailableReason === "unknown_balance" ? (
          <span className="text-sm text-muted">رصيد الخزينة غير معروف</span>
        ) : null}
      </div>
    ),
  },
  {
    key: "lastRead",
    header: "آخر قراءة",
    render: (product) => (
      <span className="num text-sm text-muted">{formatDateTime(product.sampledAt ?? product.syncedAt)}</span>
    ),
  },
]

const filters: readonly DataTableFilter<AdminProductDto>[] = [
  {
    id: "availability",
    label: "الحالة",
    options: [
      { value: "buyable", label: "قابل للشراء" },
      { value: "unavailable", label: "غير قابل للشراء" },
    ],
    predicate: (row, value) => (value === "buyable" ? row.buyable : !row.buyable),
  },
  {
    id: "movement",
    label: "التغير",
    options: [
      { value: "up", label: "ارتفع" },
      { value: "flat", label: "ثابت" },
      { value: "down", label: "انخفض" },
    ],
    predicate: (row, value) => movementOf(row) === value,
  },
]

export function ProductListTable({ products }: { products: readonly AdminProductDto[] }) {
  return (
    <DataTable
      className="mt-4"
      columns={columns}
      rows={products}
      getRowKey={(p) => p.id}
      searchValue={(p) => `${p.name} ${p.id}`}
      filters={filters}
      initialSort={{ key: "name", dir: "asc" }}
      emptyMessage="لا توجد منتجات تطابق البحث أو التصفية الحالية."
      renderCard={(product) => (
        <article className="relative cursor-pointer rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <Link
            href={`/management/products/${product.id}`}
            className="absolute inset-0 z-20"
            aria-label={`فتح تفاصيل ${product.name}`}
          />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <span className="text-sm font-bold text-ink">{product.name}</span>
            {product.buyable ? (
              <span className="badge badge-paid">قابل للشراء</span>
            ) : (
              <span className="badge">غير قابل للشراء</span>
            )}
          </div>
          <div className="relative z-10 mt-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="num font-bold text-ink" dir="ltr">{formatCost(product)} USDT</span>
            <CostChangeChip change={product.change} />
          </div>
          {product.unavailableReason === "insufficient_funds" ? (
            <p className="relative z-10 mt-2 text-sm text-muted">
              عجز تمويل: <span className="num" dir="ltr">{formatMinor(product.fundingGapValue, "USD")}</span> USDT
            </p>
          ) : null}
          {product.unavailableReason === "inactive" ? (
            <p className="relative z-10 mt-2 text-sm text-muted">المنتج غير نشط</p>
          ) : null}
          {product.unavailableReason === "unknown_balance" ? (
            <p className="relative z-10 mt-2 text-sm text-muted">رصيد الخزينة غير معروف</p>
          ) : null}
          <div className="relative z-10 mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-muted">آخر قراءة</span>
            <span className="num text-xs text-muted">{formatDateTime(product.sampledAt ?? product.syncedAt)}</span>
          </div>
        </article>
      )}
    />
  )
}
