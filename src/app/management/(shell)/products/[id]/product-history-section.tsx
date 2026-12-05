"use client"

import type { ProductActivityItemDto, ProductActivityKindDto } from "@/api/contracts"
import { DataTable } from "@/app/management/data-table"
import { formatMilliCurrency } from "@/frontend/format"

type ProductHistorySectionProps = {
  readonly productId: string
  readonly items: readonly ProductActivityItemDto[]
}

const KIND_LABELS: Record<ProductActivityKindDto, string> = {
  AVAILABLE: "اللعبة متاحة للدفع",
  UNAVAILABLE: "اللعبة غير متاحة للدفع",
  ORDER_PAID: "تم دفع الطلب",
  ORDER_DELIVERED: "تم تسليم الطلب",
  RESERVE_IN: "إيداع في الاحتياطي",
  RESERVE_RELEASE: "تحرير من الاحتياطي",
  PROFIT_OVERFLOW: "فائض → ربح",
  CEILING_SET: "تعديل سقف الاحتياطي",
  CEILING_RESET: "إعادة السقف الافتراضي",
  PRICE_PUBLISHED: "نشر الأسعار",
  COST_CHANGED: "تغيّرت التكلفة",
}

type Group = {
  readonly slug: string
  readonly label: string
  readonly aliases: readonly string[]
  readonly kinds: readonly ProductActivityKindDto[]
}

const GROUPS: readonly Group[] = [
  { slug: "availability", label: "التوفر", aliases: ["availability", "available", "التوفر", "avail"], kinds: ["AVAILABLE", "UNAVAILABLE"] },
  { slug: "orders", label: "الطلبات", aliases: ["orders", "order", "الطلبات"], kinds: ["ORDER_PAID", "ORDER_DELIVERED"] },
  { slug: "reserve", label: "الاحتياطي", aliases: ["reserve", "الاحتياطي", "reserves"], kinds: ["RESERVE_IN", "RESERVE_RELEASE", "PROFIT_OVERFLOW"] },
  { slug: "ceiling", label: "السقف", aliases: ["ceiling", "السقف", "ceilings"], kinds: ["CEILING_SET", "CEILING_RESET"] },
  { slug: "pricing", label: "التسعير", aliases: ["pricing", "price", "التسعير", "prices"], kinds: ["PRICE_PUBLISHED"] },
  { slug: "cost", label: "التكلفة", aliases: ["cost", "التكلفة", "costs"], kinds: ["COST_CHANGED"] },
]

function kindsForValue(value: string): Set<string> | null {
  if (value === "") return null
  if (KIND_LABELS[value as ProductActivityKindDto]) return new Set([value])
  for (const group of GROUPS) {
    const candidates = [group.slug, group.label, ...group.aliases, group.kinds.join("|"), group.kinds.join(","), group.kinds.join(" ")]
    if (candidates.includes(value)) return new Set(group.kinds)
  }
  for (const group of GROUPS) {
    if (group.kinds.includes(value as ProductActivityKindDto)) return new Set([value])
  }
  for (const group of GROUPS) {
    if (group.label.includes(value) || value.includes(group.label) || group.slug.includes(value) || value.includes(group.slug)) {
      return new Set(group.kinds)
    }
  }
  for (const group of GROUPS) {
    const matched = group.kinds.filter((k) => value.includes(k))
    if (matched.length > 0) return new Set(matched)
  }
  return new Set()
}

export function ProductHistorySection({ productId, items }: ProductHistorySectionProps) {
  const columns = [
    {
      key: "at",
      header: "التاريخ",
      sortValue: (row: ProductActivityItemDto) => Date.parse(row.at),
      render: (row: ProductActivityItemDto) => (
        <span className="num text-sm text-muted" dir="ltr">
          {new Date(row.at).toLocaleString("ar-EG")}
        </span>
      ),
    },
    {
      key: "kind",
      header: "النوع",
      render: (row: ProductActivityItemDto) => (
        <span className="hud-chip">{KIND_LABELS[row.kind]}</span>
      ),
    },
    {
      key: "value",
      header: "القيمة",
      render: (row: ProductActivityItemDto) =>
        row.value !== null && row.currency !== null ? (
          <span dir="ltr">{formatMilliCurrency(row.value, row.currency)}</span>
        ) : (
          "—"
        ),
    },
    {
      key: "orderId",
      header: "رقم الطلب",
      render: (row: ProductActivityItemDto) =>
        row.orderId ? <span className="num" dir="ltr">{row.orderId}</span> : "—",
    },
    {
      key: "note",
      header: "ملاحظة",
      render: (row: ProductActivityItemDto) => row.note ?? "—",
    },
    {
      key: "actor",
      header: "بواسطة",
      render: (row: ProductActivityItemDto) => row.actor ?? "—",
    },
  ]

  const filterOptions = [
    { value: "", label: "الكل" },
    ...GROUPS.map((g) => ({ value: g.slug, label: g.label })),
  ]

  return (
    <section aria-label="سجل النشاط" className="mt-4">
      <article className="card">
        <h2 className="text-sm font-bold text-ink">سجل النشاط</h2>
        <p className="mt-1 text-xs text-muted">
          كل نشاطات المنتج: التوفر، الطلبات، الاحتياطي، التسعير والتكلفة.
        </p>
        <div className="mt-4">
          <DataTable
            columns={columns}
            rows={items}
            getRowKey={(row) => row.id}
            searchValue={(row) =>
              [KIND_LABELS[row.kind], row.orderId, row.note, row.actor]
                .filter(Boolean)
                .join(" ")
            }
            filters={[
              {
                id: "kind",
                label: "النوع",
                options: filterOptions,
                predicate: (row, value) => {
                  const ks = kindsForValue(value)
                  if (ks === null) return true
                  return ks.has(row.kind)
                },
              },
            ]}
            initialSort={{ key: "at", dir: "desc" }}
            pageSize={25}
            emptyMessage="لا توجد نشاطات بعد."
            renderCard={(row) => (
              <article className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
                <div className="flex items-center justify-between gap-3">
                  <span className="hud-chip">{KIND_LABELS[row.kind]}</span>
                  <span className="num text-xs text-muted" dir="ltr">
                    {new Date(row.at).toLocaleString("ar-EG")}
                  </span>
                </div>
                <p className="num mt-2 text-sm font-bold text-ink" dir="ltr">
                  {row.value !== null && row.currency !== null
                    ? formatMilliCurrency(row.value, row.currency)
                    : "—"}
                </p>
                <p className="mt-1 text-sm text-muted">رقم الطلب: {row.orderId ?? "—"}</p>
                <p className="mt-1 text-sm text-muted">ملاحظة: {row.note ?? "—"}</p>
                <p className="mt-1 text-sm text-muted">بواسطة: {row.actor ?? "—"}</p>
              </article>
            )}
          />
        </div>
      </article>
    </section>
  )
}
