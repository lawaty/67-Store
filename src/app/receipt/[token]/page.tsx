/**
 * Public token-addressed checkout receipt. Shows every order on the checkout
 * and lets the buyer resume payment while the checkout is still awaiting it.
 */
import Link from "next/link"
import { notFound } from "next/navigation"
import type { CheckoutReceiptDto, CheckoutReceiptOrderDto, ReceiptMoneyDto } from "@/api/contracts"
import { loadCheckoutReceipt } from "@/api/receipt"
import { Icon } from "@/app/icons"
import { statusClass, statusLabel } from "@/app/status-label"
import { displayCurrency, formatMinor } from "@/frontend/format"
import { t } from "@/i18n/dictionary"
import { getLocale } from "@/i18n/server"
import { retryReceiptPayment } from "./actions"

export const dynamic = "force-dynamic"

function moneyLabel(money: ReceiptMoneyDto): string {
  return `${formatMinor(money.value, money.currency)} ${displayCurrency(money.currency)}`
}

function OrderRow({ order, locale }: { order: CheckoutReceiptOrderDto; locale: "ar" | "en" }) {
  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-e1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="card-kicker">{t(locale, "receipt.orderProduct")}</p>
          <p className="text-base font-bold text-ink">{order.productName}</p>
          <p className="mt-1 text-xs text-muted">
            {t(locale, "receipt.orderPlayer")}:{" "}
            <span className="num" dir="ltr">
              {order.player.userId} / {order.player.serverId}
            </span>
          </p>
        </div>
        <span className={statusClass(order.status)}>{statusLabel(order.status, locale)}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-4 border-t border-line pt-3">
        <span className="text-xs font-semibold text-muted">{t(locale, "receipt.orderPrice")}</span>
        <strong className="text-sm text-ink" dir="ltr">
          {moneyLabel(order.price)}
        </strong>
      </div>
      {order.discount !== null ? (
        <div className="mt-2 flex items-center justify-between gap-4">
          <span className="text-xs text-muted">
            {t(locale, "receipt.discount")}
            {order.promoCode ? ` · ${order.promoCode}` : ""}
          </span>
          <strong className="text-sm text-jade" dir="ltr">
            − {moneyLabel(order.discount)}
          </strong>
        </div>
      ) : null}
    </article>
  )
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ retry?: string }>
}) {
  const { token } = await params
  const { retry } = await searchParams
  const locale = await getLocale()

  const receipt: CheckoutReceiptDto | null = await loadCheckoutReceipt(token)
  if (receipt === null) {
    notFound()
  }

  const statusText =
    receipt.status === "PAID" ? t(locale, "receipt.statusPaid") : t(locale, "receipt.statusAwaiting")

  return (
    <main className="page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link className="btn btn-ghost btn-sm" href="/products">
          <span className="rtl:-scale-x-100">
            <Icon name="chevron-left" size={15} />
          </span>
          {t(locale, "common.backToCatalogue")}
        </Link>
        <span className="hud-chip">
          {t(locale, "receipt.reference")}{" "}
          <span className="num text-ink" dir="ltr">
            {receipt.token}
          </span>
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div>
          <header>
            <p className="eyebrow">
              <Icon name="receipt" size={12} />
              {t(locale, "receipt.title")}
            </p>
            <h1 className="display-1 mt-3">{t(locale, "receipt.title")}</h1>
            <p className="lede mt-3">{t(locale, "receipt.keepNote")}</p>
            <span className={`${statusClass(receipt.status)} mt-3`}>{statusText}</span>
          </header>

          {typeof retry === "string" && retry !== "" ? (
            <div className="alert mt-4">{t(locale, "receipt.retryFailed")}</div>
          ) : null}

          <section className="mt-6">
            <h2 className="text-base font-bold text-ink">{t(locale, "receipt.orders")}</h2>
            {receipt.orders.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t(locale, "receipt.noOrders")}</p>
            ) : (
              <div className="mt-4 grid gap-4">
                {receipt.orders.map((order, index) => (
                  <OrderRow key={`${order.productName}-${index}`} order={order} locale={locale} />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-28">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-e1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">{t(locale, "receipt.summary")}</h2>
              <Icon name="receipt" size={18} />
            </div>
            <dl className="mt-4 grid gap-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-xs font-semibold text-muted">{t(locale, "receipt.game")}</dt>
                <dd className="font-bold text-ink">{receipt.game.toUpperCase()}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-xs font-semibold text-muted">{t(locale, "receipt.status")}</dt>
                <dd>
                  <span className={statusClass(receipt.status)}>{statusText}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-xs font-semibold text-muted">{t(locale, "receipt.reference")}</dt>
                <dd className="num text-end text-xs font-bold text-ink" dir="ltr">
                  {receipt.token}
                </dd>
              </div>
            </dl>
            <div className="mt-4 border-t border-line pt-4">
              <p className="card-kicker">{t(locale, "receipt.total")}</p>
              <p className="price mt-1" dir="ltr">
                {moneyLabel(receipt.total)}
              </p>
            </div>
            {receipt.status === "AWAITING_PAYMENT" ? (
              <form action={retryReceiptPayment} className="mt-4 border-t border-line pt-4">
                <input type="hidden" name="token" value={receipt.token} />
                <button type="submit" className="btn btn-primary w-full">
                  {t(locale, "receipt.retryPayment")}
                </button>
              </form>
            ) : null}
          </div>

          <div className="mt-3 rounded-2xl border border-line bg-surface/60 p-4">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
              <Icon name="lock" size={14} />
              {t(locale, "receipt.keepNote")}
            </p>
          </div>
        </aside>
      </div>
    </main>
  )
}
