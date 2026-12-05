/**
 * /management/orders route: renders the admin order list with status/date
 * filters, search, and pagination from the admin orders read model.
 */

import { adminGet } from "@/frontend/admin"
import type { AdminOrderPageDto, AdminOrderSourceDto, AdminProductOptionDto, OrderStatusDto } from "@/api/contracts"
import { statusClass, statusLabel } from "@/app/status-label"
import { Icon } from "@/app/icons"
import { formatMinor, formatUsdtMilli } from "@/frontend/format"

import { Avatar } from "@/app/avatar"
import { ManualOrderModal } from "./manual-order-modal"
import { OrderActions } from "./order-actions"
import { OrderListTable } from "./order-list-table"
import { FormModal } from "@/app/form-modal"

export const dynamic = "force-dynamic"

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

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; source?: string; from?: string; to?: string; q?: string; page?: string; error?: string; ok?: string }>
}) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page || "1") || 1)
  const from = params.from?.trim() ?? ""
  const to = params.to?.trim() ?? ""
  const q = params.q?.trim() ?? ""
  const source = params.source === "STOREFRONT" || params.source === "MANUAL" ? params.source : ""

  const search = new URLSearchParams()
  if (params.status && params.status !== "ALL") search.set("status", params.status)
  if (source !== "") search.set("source", source)
  if (from !== "") search.set("from", from)
  if (to !== "") search.set("to", to)
  if (q !== "") search.set("q", q)
  if (page > 1) search.set("page", String(page))
  const query = search.toString()

  const [pageData, products] = await Promise.all([
    adminGet<AdminOrderPageDto>(`/api/admin/orders${query === "" ? "" : `?${query}`}`),
    adminGet<AdminProductOptionDto[]>("/api/admin/products/options"),
  ])
  const { rows, total, skip } = pageData

  const buildUrl = (target: number) => {
    const sp = new URLSearchParams()
    if (params.status && params.status !== "ALL") sp.set("status", params.status)
    if (source !== "") sp.set("source", source)
    if (from !== "") sp.set("from", from)
    if (to !== "") sp.set("to", to)
    if (q !== "") sp.set("q", q)
    if (target > 1) sp.set("page", String(target))
    const qs = sp.toString()
    return `/management/orders${qs === "" ? "" : `?${qs}`}`
  }

  return (
    <main dir="rtl">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow"><Icon name="receipt" size={12} />الإدارة</p>
          <h1 className="display-2 mt-3">الطلبات</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="hud-chip"><Icon name="receipt" size={12} />{total} طلب</span>
          <FormModal triggerLabel="تصفية الطلبات" title="تصفية الطلبات" triggerClassName="btn">
            <form method="get" className="mt-4 rounded-2xl border border-line bg-surface p-4 shadow-e1">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="field">
                  <label htmlFor="status">الحالة</label>
                  <select id="status" name="status" defaultValue={params.status || "ALL"}>
                    <option value="ALL">الكل</option>
                    {ALL_STATUSES.map((status) => (
                      <option key={status} value={status}>{statusLabel(status)}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="source">المصدر</label>
                  <select id="source" name="source" defaultValue={source || "ALL"}>
                    <option value="ALL">الكل</option>
                    <option value="STOREFRONT">المتجر</option>
                    <option value="MANUAL">يدوي</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="from">من</label>
                  <input id="from" type="date" name="from" defaultValue={from} />
                </div>
                <div className="field">
                  <label htmlFor="to">إلى</label>
                  <input id="to" type="date" name="to" defaultValue={to} />
                </div>
                <div className="field lg:col-span-2">
                  <label htmlFor="q">بحث</label>
                  <input id="q" type="text" name="q" placeholder="التوكن / معرّف المستخدم / معرّف السيرفر" defaultValue={q} />
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button type="submit" className="btn btn-primary"><Icon name="search" size={15} /> تصفية</button>
              </div>
            </form>
          </FormModal>
          <ManualOrderModal products={products} />
        </div>
      </header>

      {params.error === "manual" ? (
        <p className="alert mt-4">ما قدرناش ننشئ الطلب اليدوي. تحقق من البيانات وحاول تاني.</p>
      ) : null}
      {params.ok === "manual" ? (
        <p className="notice mt-4">تم إنشاء الطلب اليدوي</p>
      ) : null}
      {params.error === "action" ? (
        <p className="alert mt-4">ما قدرناش ننفذ الإجراء على الطلب. حاول تاني.</p>
      ) : null}
      {params.ok === "action" ? (
        <p className="notice mt-4">تم تنفيذ الإجراء بنجاح</p>
      ) : null}

      {rows.length === 0 ? (
        <p className="empty mt-4">مفيش نتائج مطابقة.</p>
      ) : (
        <OrderListTable rows={rows} />
      )}

      <div className="mt-5 flex items-center justify-between gap-3">
        <div>{page > 1 ? <a className="btn btn-ghost" href={buildUrl(page - 1)}>السابق</a> : null}</div>
        <span className="hud-chip">صفحة {page}</span>
        <div>{skip + rows.length < total ? <a className="btn btn-ghost" href={buildUrl(page + 1)}>التالي</a> : null}</div>
      </div>
    </main>
  )
}
