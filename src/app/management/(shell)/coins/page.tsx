/**
 * Management coin-deposits route at /management/coins: renders the purchase
 * operations log with a compact add-purchase dialog.
 */
import { adminGet } from "@/frontend/admin"
import type { TreasuryDashboardDto } from "@/api/contracts"
import { PurchaseModal } from "./purchase-modal"
import { DepositsTable } from "./deposits-table"
import { Icon } from "@/app/icons"

export const dynamic = "force-dynamic"

export default async function CoinsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>
}) {
  const params = await searchParams
  const data = await adminGet<TreasuryDashboardDto>("/api/admin/treasury")

  return (
    <main>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow"><Icon name="coins" size={12} />العملات</p>
          <h1 className="display-2 mt-3">عمليات شراء العملات</h1>
          <p className="lede mt-2 text-sm">شراء العميل للعملات مقابل دفع نقدي؛ ليس تمويل خزينة.</p>
        </div>
        <PurchaseModal />
      </header>

      {params.error === "deposit" ? (
        <p className="alert mt-4">ما قدرناش نسجل الإيداع. تحقق من رصيد الخزينة ومن صحة البيانات.</p>
      ) : null}
      {params.ok === "deposit" ? (
        <p className="notice mt-4">تم تسجيل الإيداع</p>
      ) : null}

      <section className="mt-6" aria-label="سجل العمليات">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-ink">سجل العمليات</h2>
          <span className="hud-chip">{data.deposits.length} حركة</span>
        </div>
        <DepositsTable deposits={data.deposits} />
      </section>
    </main>
  )
}
