import Link from "next/link"
import { serverApi } from "@/frontend/server"
import { displayCurrency, formatMinor } from "@/frontend/format"
import type { CartDto, MoneyDto, StorefrontDto } from "@/api/contracts"
import { getLocale } from "@/i18n/server"
import { t } from "@/i18n/dictionary"
import type { MessageKey } from "@/i18n/dictionary"
import { readPreferredMethod } from "../preferred-method"
import { cartLineViews, cartTotal } from "./lines"
import { CartLineControls } from "./cart-line-controls"
import { CartCheckoutForm } from "./cart-checkout-form"

export const dynamic = "force-dynamic"

function formatMoney(money: MoneyDto): string {
  return `${formatMinor(money.value, money.currency)} ${displayCurrency(money.currency)}`
}

function unavailableReasonText(locale: Awaited<ReturnType<typeof getLocale>>, reason: string | null): string | null {
  if (!reason) return null
  const key = `cart.reason.${reason}` as MessageKey
  const translated = t(locale, key)
  return translated === key ? reason : translated
}

export default async function Page() {
  const locale = await getLocale()
  const api = await serverApi()
  const [cart, storefront] = await Promise.all([
    api.get<CartDto>("/api/cart"),
    api.get<StorefrontDto>("/api/storefront?audience=client"),
  ])
  const preferred = await readPreferredMethod()
  const method = preferred ?? storefront.defaultMethod
  const lines = cartLineViews(cart, storefront.products, method)
  const total = cartTotal(lines)
  const singleCheckoutLine =
    lines.length === 1 && lines[0].quantity === 1 && lines[0].buyable && lines[0].href ? lines[0] : null

  return (
    <main className="page">
      <section className="section">
        <p className="eyebrow">{t(locale, "cart.title")}</p>
        <h1 className="display-1 mt-3">{t(locale, "cart.title")}</h1>
      </section>

      {lines.length === 0 ? (
        <section className="section">
          <div className="empty">
            <p className="text-base font-bold text-ink">{t(locale, "cart.empty")}</p>
            <p className="mt-2 text-sm text-muted">{t(locale, "cart.emptyHint")}</p>
            <Link className="btn btn-primary mt-5" href="/products">
              {t(locale, "cart.continueShopping")}
            </Link>
          </div>
        </section>
      ) : (
        <div className="section grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <div className="grid gap-4">
            {lines.map((line) => {
              const reasonText = unavailableReasonText(locale, line.unavailableReason)
              return (
                <article key={line.productId} className="card">
                  <div className="card-body gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="card-kicker">{t(locale, "topup.product")}</p>
                        {line.href ? (
                          <Link href={line.href} className="mt-1 block text-lg font-bold text-ink hover:text-ember">
                            {line.name}
                          </Link>
                        ) : (
                          <p className="mt-1 text-lg font-bold text-ink">{line.name}</p>
                        )}
                        {!line.buyable ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="badge">{t(locale, "cart.unavailable")}</span>
                            {reasonText ? <span className="text-xs text-muted">{reasonText}</span> : null}
                          </div>
                        ) : null}
                      </div>
                      <div className="text-end">
                        <p className="card-kicker">{t(locale, "cart.lineTotal")}</p>
                        <p className="num mt-1 text-lg font-bold text-ink" dir="ltr">
                          {line.lineTotal ? formatMoney(line.lineTotal) : "—"}
                        </p>
                        {line.unitPrice ? (
                          <p className="mt-1 text-xs text-muted" dir="ltr">
                            {formatMoney(line.unitPrice)}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <CartLineControls productId={line.productId} quantity={line.quantity} locale={locale} />
                  </div>
                </article>
              )
            })}
          </div>

          <aside className="summary lg:sticky lg:top-28">
            <div>
              <span>{t(locale, "cart.subtotal")}</span>
              <strong className="num" dir="ltr">
                {total ? formatMoney(total) : "—"}
              </strong>
            </div>
            <p className="mt-3 border-0 py-0 text-xs leading-relaxed text-muted">{t(locale, "cart.estimateNotice")}</p>

            <div className="mt-4 grid gap-2 border-0 py-0">
              {singleCheckoutLine ? (
                <Link className="btn btn-primary btn-block" href={singleCheckoutLine.href!}>
                  {t(locale, "cart.checkout")}
                </Link>
              ) : (
                <CartCheckoutForm
                  locale={locale}
                  items={cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity }))}
                  profiles={storefront.profiles}
                  signedIn={storefront.signedIn}
                  gateways={storefront.gateways}
                  defaultMethod={method}
                />
              )}
              <Link className="btn btn-ghost btn-block" href="/products">
                {t(locale, "cart.continueShopping")}
              </Link>
            </div>
          </aside>
        </div>
      )}
    </main>
  )
}
