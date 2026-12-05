import type { ProductPricingViewDto, ProductSellPricesDto } from "@/api/contracts"
import SellPriceMatrix, { type SellPriceLimits, type SellPriceMatrixLevel } from "./sell-price-matrix"
import { BulkSellPriceConfirm } from "./bulk-sell-price-confirm"
import { saveProductSellPrice } from "./actions"

const MILLI_PER_CENT = 10

function toCent(value: number): number {
  const rounded = Math.round(value / MILLI_PER_CENT) * MILLI_PER_CENT
  return rounded === 0 ? 0 : rounded
}

export function ProductSellPriceSection({
  productId,
  view,
  sellPrices,
  costValue,
}: {
  readonly productId: string
  readonly view: ProductPricingViewDto
  readonly sellPrices: ProductSellPricesDto | null
  readonly costValue: number
}) {
  const confirmedByKey = new Map((sellPrices?.prices ?? []).map((price) => [price.levelKey, price]))
  const currency = view.tiers[0]?.price.currency ?? sellPrices?.currency ?? "USD"

  const limitsFor = (draft: { costValue: number; reserveValue: number; profitValue: number }): SellPriceLimits => {
    const cost = draft.costValue
    const legacyGuardMin = toCent(Math.round((cost * (view.guard.baseReservePercent - view.guard.floorPercent)) / 10_000))
    const legacyGuardMax = Math.max(0, toCent(Math.round((cost * (view.guard.baseReservePercent + view.guard.capPercent)) / 10_000)))
    const legacyMarkupMax = Math.max(0, toCent(Math.round((cost * view.maxEffectivePercent) / 10_000)))
    return {
      guardMin: Math.min(legacyGuardMin, draft.reserveValue),
      guardMax: Math.max(legacyGuardMax, draft.reserveValue),
      markupMax: Math.max(legacyMarkupMax, draft.profitValue),
    }
  }

  const levels: SellPriceMatrixLevel[] = view.tiers.map((tier) => {
    const confirmed = confirmedByKey.get(tier.key)
    return {
      levelKey: tier.key,
      title: tier.title,
      coins: tier.coins,
      recommendedPercent: tier.effectivePercent,
      recommended: {
        costValue: tier.recommended.costValue,
        reserveValue: tier.recommended.reserveValue,
        profitValue: tier.recommended.markupValue,
        priceValue: tier.recommended.priceValue,
        reservePercent: tier.recommended.reservePercent,
        profitPercent: tier.recommended.profitPercent,
      },
      confirmed: confirmed
        ? {
            costValue: confirmed.costValue,
            reserveValue: confirmed.reserveValue,
            profitValue: confirmed.profitValue,
            priceValue: confirmed.priceValue,
            reservePercent: confirmed.reservePercent,
            profitPercent: confirmed.profitPercent,
          }
        : null,
      limits: limitsFor({
        costValue: tier.recommended.costValue,
        reserveValue: tier.recommended.reserveValue,
        profitValue: tier.recommended.markupValue,
      }),
      serverEgp: tier.egp,
    }
  })

  const guardNotice = costValue <= 0 ? "التكلفة الحالية غير متاحة بعد." : null
  const hasConfirmed = levels.some((level) => level.confirmed !== null)
  const draftNotice =
    view.bandId !== null
      ? `المسودة محسوبة من قواعد التسعير (الشريحة: ${view.bandId}). الواجهة العامة تعرض الأسعار المنشورة فقط.`
      : "المسودة محسوبة من القاعدة الافتراضية. الواجهة العامة تعرض الأسعار المنشورة فقط."

  return (
    <section className="mt-4" aria-label="أسعار البيع">
      <article className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">أسعار البيع حسب الفئة</h2>
            <p className="mt-1 text-sm text-muted">{draftNotice}</p>
            {guardNotice ? <p className="mt-1 text-sm text-muted">{guardNotice}</p> : null}
            {!hasConfirmed ? (
              <p className="mt-1 text-sm text-muted">لا توجد أسعار منشورة لهذا المنتج بعد — الواجهة العامة تعرض الأسعار المنشورة فقط.</p>
            ) : null}
          </div>
          {view.tiers.length > 0 ? (
            <BulkSellPriceConfirm
              productId={productId}
              currency={currency}
              levels={levels.map((level) => ({
                levelKey: level.levelKey,
                title: level.title,
                priceValue: level.recommended.priceValue,
              }))}
            />
          ) : null}
        </div>
        <SellPriceMatrix
          levels={levels}
          currency={currency}
          costEgp={view.costEgp}
          previewEndpoint="/api/admin/pricing-preview"
          onSubmit={saveProductSellPrice.bind(null, productId)}
        />
      </article>
    </section>
  )
}
