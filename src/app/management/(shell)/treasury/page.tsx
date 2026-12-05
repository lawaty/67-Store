/**
 * Management treasury route at /management/treasury: renders the funding
 * form and one merged log of treasury credits (funding) and debits (order
 * consumption).
 */
import { adminGet } from "@/frontend/admin"
import type { TreasuryDashboardDto } from "@/api/contracts"
import { FundingModal } from "./funding-modal"
import { ProductReservesTable } from "./product-reserves-table"
import { TreasuryOperationsTable, type TreasuryOperation } from "./treasury-operations-table"
import { Icon } from "@/app/icons"
import { USDT_MILLI_PER_USDT } from "@/shared/usdt"
import { inferredEgpPerUsdtValue } from "@/shared/funding"

export const dynamic = "force-dynamic"

type OperationRow = TreasuryOperation

export default async function TreasuryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>
}) {
  const params = await searchParams
  const data = await adminGet<TreasuryDashboardDto>("/api/admin/treasury")

  const operations: OperationRow[] = [
    ...data.fundings.map(
      (f): TreasuryOperation => ({
        key: `funding-${f.id}`,
        createdAt: f.createdAt,
        type: "تمويل",
        id: f.id,
        usdtInValue: f.usdtValue,
        usdtOutValue: null,
        egpValue: f.egpPaidValue,
        wacEgpValue: inferredEgpPerUsdtValue(f.egpPaidValue, f.usdtValue),
      }),
    ),
    ...data.consumptions.map(
      (c): TreasuryOperation => ({
        key: `consumption-${c.id}`,
        createdAt: c.createdAt,
        type: "خصم طلب",
        usdtInValue: null,
        usdtOutValue: c.usdtValue,
        egpValue: c.basisEgpValue,
        wacEgpValue: c.wacEgpValue,
      }),
    ),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const defaultUsdtValue = data.freeUsdtValue
  const maxP2pEgpPerUsdtValue = data.p2pMaxEgpPerUsdtValue
  const defaultEgpPaidValue =
    maxP2pEgpPerUsdtValue !== null && defaultUsdtValue > 0
      ? Math.round((maxP2pEgpPerUsdtValue * defaultUsdtValue) / USDT_MILLI_PER_USDT)
      : 0

  return (
    <main>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow"><Icon name="coins" size={12} />الخزينة</p>
          <h1 className="display-2 mt-3">عمليات الخزينة</h1>
          <p className="lede mt-2 text-sm">تمويل الخزينة وسجل حركة USDT.</p>
        </div>
        <FundingModal defaultEgpPaidValue={defaultEgpPaidValue} defaultUsdtValue={defaultUsdtValue} maxUsdtValue={data.freeUsdtValue} />
      </header>

      {params.error === "reserve-adjust" ? (
        <p className="alert mt-4">تعذر تنفيذ حركة احتياطي المنتج</p>
      ) : params.error === "free" ? (
        <p className="alert mt-4">الكمية أكبر من USDT الحر المتاح</p>
      ) : params.error === "locked" ? (
        <p className="alert mt-4">مش ممكن التراجع: الحركة مرتبطة بأرصدة أو عملات محجوزة.</p>
      ) : params.error === "not_found" ? (
        <p className="alert mt-4">حركة التمويل مش موجودة.</p>
      ) : params.error ? (
        <p className="alert mt-4">بيانات غير صحيحة</p>
      ) : null}
      {params.ok === "reserve-adjust" ? (
        <p className="notice mt-4">تم تسجيل حركة احتياطي المنتج</p>
      ) : params.ok === "rolledback" ? (
        <p className="notice mt-4">تم التراجع عن التمويل</p>
      ) : params.ok ? (
        <p className="notice mt-4">تم تسجيل التمويل</p>
      ) : null}

      <ProductReservesTable reserves={data.reserves} />

      <section className="mt-6" aria-label="سجل عمليات الخزينة">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-ink">سجل العمليات</h2>
          <span className="hud-chip">{operations.length} حركة</span>
        </div>
        <TreasuryOperationsTable operations={operations} />
      </section>
    </main>
  )
}
