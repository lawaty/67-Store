/**
 * /management route: renders the financial position, trend chart, performance,
 * and projections from the admin dashboard read model.
 */

import { adminGet } from "@/frontend/admin"
import type { AdminDashboardDto } from "@/api/contracts"
import DashboardTrend from "./dashboard-trend"
import { CoinIndexCapModal } from "./coin-index-cap-modal"
import ProductWeeklyMargins from "./product-weekly-margins"
import { formatIndex, formatMinor, formatUsdtMilli } from "@/frontend/format"
import BridgeBar from "@/frontend/viz/bridge-bar"
import P2pPriceStrip from "@/frontend/viz/p2p-price-strip"
import { P2pSettingsModal } from "./p2p-settings-modal"
import PartitionBar from "@/frontend/viz/partition-bar"
import StatusChips from "@/frontend/viz/status-chips"
import type { VizTone } from "@/frontend/viz/types"

export const dynamic = "force-dynamic"

function p2pSourceLabel(source: AdminDashboardDto["p2p"] extends infer T ? (T extends { source: infer S } ? S : never) : never): string {
  if (source === "binance-p2p") return "مباشر"
  if (source === "settings:manual") return "يدوي"
  return "آخر قيمة"
}

export default async function AdminPage() {
  const data = await adminGet<AdminDashboardDto>("/api/admin/dashboard")

  const recorded = data.treasury.recordedUsdtValue
  const free = data.treasury.freeUsdtValue
  const available = data.treasury.availableUsdtValue
  const availableOverTotal = data.treasury.availableOverTotalUsdtValue
  const live = data.balance?.usdValue ?? null
  const wacEgpValue = data.treasury.wacEgpValue

  const statusItems: { label: string; tone: VizTone; detail?: string }[] = []
  if (data.balanceError) {
    statusItems.push({ label: "الرصيد المباشر ما يتوفر", tone: "danger" })
  }
  if (free > 0) {
    statusItems.push({ label: "USDT حر ما مسجل", tone: "gold", detail: formatUsdtMilli(free) })
  }
  if (available < 0) {
    statusItems.push({ label: "عجز في المسجل", tone: "danger", detail: formatUsdtMilli(available) })
  }
  if (availableOverTotal > 0) {
    statusItems.push({ label: "المتاح أعلى من إجمالي الخزينة", tone: "danger", detail: formatUsdtMilli(availableOverTotal) })
  }
  if (data.treasury.coinIndexCapped) {
    statusItems.push({ label: "المؤشر مثبت عند الحد", tone: "gold" })
  }
  if (data.showWarning) {
    statusItems.push({ label: "الرصيد ما يكفي للطلبات", tone: "danger" })
  }
  if (statusItems.length === 0) {
    statusItems.push({ label: "المطابقة سليمة", tone: "jade" })
  }

  return (
    <main>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="display-2">لوحة التحكم</h1>
          <p className="lede mt-2 text-sm sm:text-base">ملخص الخزينة والأداء والتوقعات.</p>
        </div>
      </header>

      {data.balanceError ? <p className="alert mt-4">ما قدرناش نقرأ رصيد الخزينة</p> : null}
      {!data.balanceError && data.showWarning ? (
        <p className="alert mt-4">الرصيد غير كافٍ لتنفيذ الطلبات — أضف رصيدًا لدى الخزينة.</p>
      ) : null}
      {!data.balanceError && availableOverTotal > 0 ? (
        <p className="alert mt-4">المتاح أعلى من إجمالي الخزينة بمقدار {formatUsdtMilli(availableOverTotal)} — راجع تمويل الخزينة أو إيداعًا خارج الموقع.</p>
      ) : null}

      <section className="section" aria-label="الملاءة والتكلفة">
        <div className="mb-3">
          <p className="eyebrow">الملاءة والتكلفة</p>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <article className="card">
            <div className="card-body">
              <p className="card-kicker">الملاءة</p>
              <h2 className="text-lg font-bold text-ink">الرصيد والتسوية</h2>
              <div className="mt-2">
                <StatusChips items={statusItems} />
              </div>
              <div className="mt-4 border-t border-line/60 pt-4">
                <p className="card-title">جسر التسوية</p>
                <p className="card-desc">من المسجل إلى الرصيد المباشر</p>
                <div className="mt-2">
                  <BridgeBar
                    total={{ label: "إجمالي الخزينة", value: live }}
                    parts={[
                      { label: "مسجل", value: recorded, tone: "jade" },
                      { label: "حر (غير مسجل)", value: free, tone: "ember" },
                    ]}
                    format={formatUsdtMilli}
                  />
                </div>
              </div>
              <div className="mt-4 border-t border-line/60 pt-4">
                <p className="card-title">توزيع USDT المسجل</p>
                <div className="mt-2">
                  <PartitionBar
                    total={{ label: "المسجل", value: recorded }}
                    parts={[
                      { label: "محجوز", value: data.treasury.reservedUsdtValue, tone: "sky" },
                      { label: "متاح", value: available, tone: available < 0 ? "danger" : "jade" },
                    ]}
                    showTotal={false}
                    emptyLabel="مفيش USDT مسجل بعد"
                    format={formatUsdtMilli}
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-baseline gap-2 border-t border-line/60 pt-4">
                <span className="text-xs font-semibold text-muted">WAC</span>
                <span className="num text-sm font-bold text-ink" dir="ltr">
                  {wacEgpValue > 0 ? formatMinor(wacEgpValue, "EGP") + " ج.م" : "—"}
                </span>
                <span className="card-desc">متوسط تكلفة USDT المسجل</span>
              </div>
              <a href="/management/treasury" className="btn btn-primary mt-4 inline-flex">تسجيل تمويل جديد</a>
            </div>
          </article>

          <div className="grid gap-4">
            <article className="card">
              <div className="card-body">
                <p className="card-kicker">السوق</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-ink">نطاق عروض P2P على Binance</h2>
                    <p className="card-desc">آخر {data.p2pSettings.windowHours} ساعة</p>
                  </div>
                  <P2pSettingsModal p2pSettings={data.p2pSettings} />
                </div>
                <div className="mt-2">
                  <P2pPriceStrip
                    range={data.p2p?.range ?? null}
                    currentEgpPerUsdtValue={data.p2p?.egpPerUsdtValue ?? null}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="muted">المصدر</span>
                  {data.p2p ? (
                    <>
                      <span>{p2pSourceLabel(data.p2p.source)}</span>
                      {data.p2p.stale ? <span className="badge">قديم</span> : null}
                    </>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </div>
              </div>
            </article>

            <article className="card">
              <div className="card-body">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="card-kicker">العملات</p>
                    <h2 className="text-lg font-bold text-ink">اقتصاد العملة</h2>
                  </div>
                  <CoinIndexCapModal coinIndexCapPercent={data.treasury.coinIndexCapPercent} />
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-wrap items-baseline gap-2 border-b border-line/60 pb-2">
                    <span className="text-xs font-semibold text-muted">مؤشر العملة</span>
                    <span className="num text-sm font-bold text-ink" dir="ltr">{formatIndex(data.treasury.coinIndex)}</span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2 border-b border-line/60 pb-2">
                    <span className="text-xs font-semibold text-muted">قيمة العملة</span>
                    <span className="num text-sm font-bold text-ink" dir="ltr">{formatMinor(data.treasury.coinValueUsdValue, "USD") + " USD"}</span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-xs font-semibold text-muted">العملات المحجوزة</span>
                    <span className="num text-sm font-bold text-ink" dir="ltr">{data.treasury.coinsOutstanding}</span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-xs font-semibold text-muted">العملات المتاحة</span>
                    <span className="num text-sm font-bold text-ink" dir="ltr">{data.treasury.availableCoins}</span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <DashboardTrend
        p2p={data.history.p2p}
        wac={data.history.wac}
        profit={data.summary.series}
        series={data.summary.series}
        clientProjections={data.clientProjections}
        currentP2pValue={data.p2p?.egpPerUsdtValue ?? null}
      />

      <section className="section" aria-label="هوامش المنتجات الأسبوعية">
        <ProductWeeklyMargins rows={data.productWeeklyMargins} />
      </section>
    </main>
  )
}
