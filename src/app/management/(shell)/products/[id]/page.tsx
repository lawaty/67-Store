/**
 * /management/products/[id] route: product detail with lifetime/month stats,
 * the cost-window trend, reserve, and per-level sell-price management.
 */

import Link from "next/link"
import { notFound } from "next/navigation"
import { decodePathSegment } from "@/shared/path"
import { adminGet, adminGetOptional } from "@/frontend/admin"
import type {
  AdminProductDto,
  AdminProductHistoryDto,
  AdminProductStatsDto,
  ProductActivityListDto,
  ProductPricingViewDto,
  ProductReserveViewDto,
  ProductSellPricesDto,
} from "@/api/contracts"
import { formatMinor, formatSignedMilliCents } from "@/frontend/format"
import { CostChangeChip, changeValueOf } from "../cost-change-chip"
import { costWindowView } from "./cost-history-view"
import ProductCostTrend from "./product-cost-trend"
import { ProductHistorySection } from "./product-history-section"
import { ProductReserveSection } from "./reserve-section"
import { ProductSellPriceSection } from "./sell-price-section"

export const dynamic = "force-dynamic"

function formatDateTime(value: string | null): string {
  if (value === null) {
    return "-"
  }
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value))
}

function formatMoney(value: number, currency: "USD" | "EGP"): string {
  return `${formatMinor(value, currency)} ${currency === "USD" ? "USDT" : currency}`
}

function MoneyPair({ usd, egp }: { readonly usd: number; readonly egp: number }) {
  return (
    <div className="space-y-0.5">
      <p className="num text-sm font-bold text-ink" dir="ltr">{formatMoney(usd, "USD")}</p>
      <p className="num text-xs text-muted" dir="ltr">{formatMoney(egp, "EGP")}</p>
    </div>
  )
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string; ok?: string }>
}) {
  const { id: rawId } = await params
  const id = decodePathSegment(rawId)
  const sp = await searchParams

  const [{ products }, history] = await Promise.all([
    adminGet<{ products: readonly AdminProductDto[] }>("/api/admin/products"),
    adminGet<AdminProductHistoryDto>(`/api/admin/products/${encodeURIComponent(id)}/history?limit=1000`),
  ])
  const windows = history.windows ?? []
  const [pricingView, sellPrices, stats, reserveView, activity] = await Promise.all([
    adminGetOptional<ProductPricingViewDto>(
      `/api/admin/products/${encodeURIComponent(id)}/pricing`,
    ),
    adminGetOptional<ProductSellPricesDto>(
      `/api/admin/products/${encodeURIComponent(id)}/sell-prices`,
    ),
    adminGetOptional<AdminProductStatsDto>(
      `/api/admin/products/${encodeURIComponent(id)}/stats`,
    ),
    adminGetOptional<ProductReserveViewDto>(
      `/api/admin/products/${encodeURIComponent(id)}/reserve`,
    ),
    adminGetOptional<ProductActivityListDto>(
      `/api/admin/products/${id}/activity?limit=500`,
    ).catch(() => null),
  ])

  const product = products.find((item) => item.id === id)
  if (!product) {
    notFound()
  }

  const view = costWindowView(windows)
  const changeValue = changeValueOf(product.change)

  return (
    <main>
      <header>
        <p className="eyebrow">تفاصيل المنتج</p>
        <h1 className="display-2 mt-3">{product.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted">التغير</span>
          <CostChangeChip change={product.change} />
          {changeValue === null ? (
            <span className="text-sm text-muted">—</span>
          ) : (
            <span className="num text-sm text-muted" dir="ltr">{formatSignedMilliCents(changeValue)}</span>
          )}
        </div>
        <Link href="/management/products" className="mt-2 inline-block text-sm text-muted underline">
          الرجوع للمنتجات
        </Link>
      </header>

      {sp.error === "sell-prices" ? <p className="alert mt-4">تعذّر حفظ أسعار البيع. تحقق من البيانات وحاول مرة أخرى.</p> : null}
      {sp.error === "sell-price-cost-stale" ? <p className="alert mt-4">تكلفة المنتج تغيّرت — أعد تحميل الصفحة قبل تأكيد السعر</p> : null}
      {sp.error === "sell-price-cost" ? <p className="alert mt-4">تعذّر نشر السعر: تكلفة المنتج غير متاحة.</p> : null}
      {sp.error === "reserve-ceiling" ? <p className="alert mt-4">تعذّر حفظ سقف الاحتياطي. تحقق من البيانات وحاول مرة أخرى.</p> : null}
      {sp.error === "reserve-adjust" ? <p className="alert mt-4">تعذّر تنفيذ حركة الاحتياطي. تحقق من البيانات وحاول مرة أخرى.</p> : null}
      {sp.ok === "sell-prices" ? <p className="notice mt-4">تم حفظ أسعار البيع.</p> : null}
      {sp.ok === "reserve-ceiling" ? <p className="notice mt-4">تم حفظ سقف الاحتياطي.</p> : null}
      {sp.ok === "reserve-adjust" ? <p className="notice mt-4">تم تنفيذ حركة الاحتياطي.</p> : null}

      <div className="kpi-grid mt-4">
        <article className="card">
          <p className="card-kicker">الطلبات</p>
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <p className="card-desc">الإجمالي</p>
              <p className="card-amount card-amount-text">
                <span className="num" dir="ltr">{stats === null ? "—" : stats.lifetime.orders}</span>
              </p>
            </div>
            <div>
              <p className="card-desc">هذا الشهر</p>
              <p className="card-amount card-amount-text">
                <span className="num" dir="ltr">{stats === null ? "—" : stats.thisMonth.orders}</span>
              </p>
            </div>
          </div>
        </article>
        <article className="card">
          <p className="card-kicker">تكلفة المنتج</p>
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <p className="card-desc">الإجمالي</p>
              {stats === null ? <p className="card-amount-text">—</p> : (
                <MoneyPair usd={stats.lifetime.cogsValue} egp={stats.lifetime.cogsEgpValue} />
              )}
            </div>
            <div>
              <p className="card-desc">هذا الشهر</p>
              {stats === null ? <p className="card-amount-text">—</p> : (
                <MoneyPair usd={stats.thisMonth.cogsValue} egp={stats.thisMonth.cogsEgpValue} />
              )}
            </div>
          </div>
        </article>
        <article className="card">
          <p className="card-kicker">الربح</p>
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <p className="card-desc">الإجمالي</p>
              {stats === null ? <p className="card-amount-text">—</p> : (
                <MoneyPair usd={stats.lifetime.profitValue} egp={stats.lifetime.profitEgpValue} />
              )}
            </div>
            <div>
              <p className="card-desc">هذا الشهر</p>
              {stats === null ? <p className="card-amount-text">—</p> : (
                <MoneyPair usd={stats.thisMonth.profitValue} egp={stats.thisMonth.profitEgpValue} />
              )}
            </div>
          </div>
        </article>
        <article className="card">
          <p className="card-kicker">إحصاءات نافذة التكلفة</p>
          {view.currentWindow === null ? (
            <>
              <p className="card-amount-text">—</p>
              <p className="card-desc">لا توجد بيانات نافذة التكلفة بعد.</p>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <p className="card-desc">الحد الأدنى</p>
                <p className="num text-sm font-bold text-ink" dir="ltr">{formatMoney(view.currentWindow.minValue, "USD")}</p>
              </div>
              <div>
                <p className="card-desc">الحد الأعلى</p>
                <p className="num text-sm font-bold text-ink" dir="ltr">{formatMoney(view.currentWindow.maxValue, "USD")}</p>
              </div>
              <div>
                <p className="card-desc">المتوسط</p>
                <p className="num text-sm font-bold text-ink" dir="ltr">{formatMoney(view.currentWindow.avgValue, "USD")}</p>
              </div>
              <div>
                <p className="card-desc">الحالي</p>
                <p className="num text-sm font-bold text-ink" dir="ltr">{formatMoney(view.currentWindow.currentValue, "USD")}</p>
              </div>
              <div>
                <p className="card-desc">عدد السجلات</p>
                <p className="num text-sm font-bold text-ink" dir="ltr">{view.currentWindow.sampleCount}</p>
              </div>
              <div>
                <p className="card-desc">آخر تحديث</p>
                <p className="num text-sm font-bold text-ink" dir="ltr">{formatDateTime(view.currentWindow.updatedAt)}</p>
              </div>
            </div>
          )}
        </article>
      </div>

      <article className="chart-card mt-4">
        <div>
          <p className="card-kicker">سجل التكلفة</p>
          <h2 className="card-title">سجل التكلفة</h2>
        </div>
        {windows.length === 0 ? (
          <p className="empty mt-3">مفيش بيانات تكلفة بعد.</p>
        ) : (
          <div className="mt-3 text-ink">
            <ProductCostTrend windows={windows} />
          </div>
        )}
      </article>

      {reserveView ? (
        <ProductReserveSection productId={id} view={reserveView} />
      ) : (
        <article className="card mt-4">
          <p className="card-desc">تعذّر تحميل بيانات الاحتياطي.</p>
        </article>
      )}

      {pricingView ? (
        <ProductSellPriceSection
          productId={id}
          view={pricingView}
          sellPrices={sellPrices}
          costValue={product.cost.value}
        />
      ) : (
        <article className="card mt-4">
          <p className="notice">تعذّر تحميل بيانات التسعير.</p>
        </article>
      )}

      <ProductHistorySection productId={id} items={activity?.items ?? []} />
    </main>
  )
}
