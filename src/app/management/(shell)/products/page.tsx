/**
 * /management/products route: renders the admin product catalogue with cost
 * changes, refresh controls, and client-side search/sort/filters.
 */

import { adminGet } from "@/frontend/admin"
import type { AdminProductDto } from "@/api/contracts"
import { priceAllCatalogue, refreshCatalogue } from "../actions"
import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { summarizeCostChanges } from "./cost-summary"
import { PriceAllButton } from "./price-all-button"
import { ProductListTable } from "./product-list-table"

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

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const { products } = await adminGet<{
    products: readonly AdminProductDto[]
  }>("/api/admin/products")

  const total = products.length
  const activeCount = products.filter((product) => product.active).length
  const inactiveCount = total - activeCount
  const buyableCount = products.filter((p) => p.buyable).length
  const { up, down, flat } = summarizeCostChanges(products.map((p) => ({ change: p.changeYesterday })))
  const missingYesterday = products.filter((p) => p.changeYesterday === null).length

  const synced = products.map((product) => product.syncedAt).filter((value): value is string => value !== null)
  const newest = synced.length > 0 ? synced.reduce((a, b) => (a > b ? a : b)) : null

  return (
    <main>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow"><Icon name="package" size={12} />الكتالوج</p>
          <h1 className="display-2 mt-3">المنتجات</h1>
          <p className="lede mt-2 text-sm">قائمة كل منتجات الكتالوج للمتجر.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted">
            آخر مزامنة <span className="num" dir="ltr">{newest ? formatDateTime(newest) : "—"}</span>
          </span>
          <PriceAllButton action={priceAllCatalogue} />
          <form action={refreshCatalogue}>
            <SubmitButton className="btn btn-primary"><Icon name="bolt" size={15} /> مزامنة الكتالوج الآن</SubmitButton>
          </form>
        </div>
      </header>

      {sp.ok === "priced-all" ? (
        <p className="notice mt-4" data-testid="price-all-result">تم تسعير كل المنتجات حسب التوصية.</p>
      ) : null}
      {sp.error === "priced-all" ? (
        <p className="alert mt-4" data-testid="price-all-error">تعذّر تسعير كل المنتجات. حاول مرة أخرى.</p>
      ) : null}

      {products.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-3">
          <div className="card">
            <div className="card-body">
              <p className="card-kicker">إجمالي المنتجات</p>
              <p className="card-amount" dir="ltr">{total}</p>
              <p className="card-desc">نشط {activeCount} · غير نشط {inactiveCount}</p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <p className="card-kicker">قابل للشراء</p>
              <p className="card-amount" dir="ltr">{buyableCount}</p>
              <p className="card-desc">من إجمالي {total}</p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <h2 className="text-base font-bold text-ink">حركة التكلفة</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="hud-chip" dir="ltr">ارتفع {up}</span>
                <span className="hud-chip" dir="ltr">ثابت {flat}</span>
                <span className="hud-chip" dir="ltr">انخفض {down}</span>
              </div>
              <p className="card-desc mt-3">
                مقارنة بقراءة الأمس{missingYesterday > 0 ? ` · ${missingYesterday} بدون قراءة أمس` : ""}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {products.length === 0 ? (
        <p className="empty mt-3">مفيش منتجات بعد. اضغط مزامنة الكتالوج.</p>
      ) : (
        <ProductListTable products={products} />
      )}
    </main>
  )
}
