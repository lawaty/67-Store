"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import type { CartLineDto, MoneyDto } from "@/api/contracts"
import { Coin } from "@/app/coin"
import { Icon } from "@/app/icons"
import { Spinner } from "@/app/skeleton"
import { displayCurrency, formatMinor } from "@/frontend/format"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import type { MessageKey } from "@/i18n/dictionary"
import { LEGAL_ROUTES } from "@/shared/legal"
import { ProfileFields } from "../mlbb/profile-fields"

type Method = "paymob" | "crypto" | "coins"
type FormMethod = "egp" | "usdt" | "coins"

type Gateways = {
  readonly card: boolean
  readonly wallet: boolean
  readonly crypto: boolean
  readonly coins: boolean
}

type Profile = {
  readonly id: string
  readonly game: string
  readonly userId: string
  readonly serverId: string
  readonly playerName?: string | null
}

type QuoteItem = {
  readonly productId: string
  readonly quantity: number
  readonly unitPriceValue: number
  readonly discountValue: number
  readonly lineTotalValue: number
  readonly orderCount: number
}

type Quote = {
  readonly currency: string
  readonly subtotalValue: number
  readonly discountValue: number
  readonly totalValue: number
  readonly orderCount: number
  readonly items: readonly QuoteItem[]
}

type QuoteResponse = { readonly ok: true; readonly quote: Quote }
type PriceChangedResponse = { readonly ok: true; readonly status: "price_changed"; readonly quote: Quote }
type CreatedResponse = {
  readonly ok: true
  readonly status: "created"
  readonly checkoutId: string
  readonly receiptToken: string
  readonly orders: readonly { readonly id: string; readonly number: string }[]
  readonly payment: { readonly ok: true; readonly redirectUrl: string } | { readonly ok: false; readonly error: string }
}
type ErrorResponse = { readonly error?: string }

type Props = {
  readonly locale: Locale
  readonly items: readonly CartLineDto[]
  readonly profiles: readonly Profile[]
  readonly signedIn: boolean
  readonly gateways: Gateways
  readonly defaultMethod: Method
}

const METHOD_TO_FORM: Record<Method, FormMethod> = {
  paymob: "egp",
  crypto: "usdt",
  coins: "coins",
}

function moneyLabel(value: number, currency: string): string {
  return `${formatMinor(value, currency)} ${displayCurrency(currency)}`
}

function methodEnabled(method: Method, gateways: Gateways): boolean {
  if (method === "paymob") return gateways.card || gateways.wallet
  if (method === "crypto") return gateways.crypto
  return gateways.coins
}

function errorKey(code: string): MessageKey {
  const known: Record<string, MessageKey> = {
    game: "cart.checkout.error.game",
    unavailable: "cart.checkout.error.unavailable",
    product: "cart.checkout.error.unavailable",
    quantity: "cart.checkout.error.quantity",
    "promo-unknown": "cart.checkout.error.promoUnknown",
    "promo-inactive": "cart.checkout.error.promoInactive",
    "promo-expired": "cart.checkout.error.promoExpired",
    "promo-exhausted": "cart.checkout.error.promoExhausted",
    "promo-allocation": "cart.checkout.error.promoAllocation",
    coverage: "cart.checkout.error.coverage",
    terms: "cart.checkout.error.terms",
    player: "cart.checkout.error.player",
    coins: "cart.checkout.error.coins",
    login: "cart.checkout.error.login",
    payment: "cart.checkout.error.payment",
    unpriced: "cart.checkout.error.unpriced",
    "level-price": "cart.checkout.error.levelPrice",
    price: "cart.checkout.error.price",
    duplicate: "cart.checkout.error.duplicate",
    currency: "cart.checkout.error.currency",
    items: "cart.checkout.error.items",
  }
  return known[code] ?? "cart.checkout.error.generic"
}

async function readJson<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T
  } catch {
    return null
  }
}

export function CartCheckoutForm({ locale, items, profiles, signedIn, gateways, defaultMethod }: Props) {
  const [method, setMethod] = useState<Method>(methodEnabled(defaultMethod, gateways) ? defaultMethod : "paymob")
  const [promoCode, setPromoCode] = useState("")
  const [pending, setPending] = useState(false)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [confirmedTotal, setConfirmedTotal] = useState<number | null>(null)
  const [priceChanged, setPriceChanged] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receiptToken, setReceiptToken] = useState<string | null>(null)

  const availableMethods = useMemo(
    () => (["paymob", "crypto", "coins"] as const).filter((value) => methodEnabled(value, gateways)),
    [gateways],
  )

  const needsLogin = method === "coins" && !signedIn
  const selectedMethod = methodEnabled(method, gateways) ? method : (availableMethods[0] ?? "paymob")

  function resetQuote() {
    setQuote(null)
    setConfirmedTotal(null)
    setPriceChanged(false)
    setReceiptToken(null)
  }

  async function submit(expectedTotalValue?: number) {
    if (pending) return
    setPending(true)
    setError(null)
    setReceiptToken(null)

    try {
      const form = document.getElementById("cart-checkout-form") as HTMLFormElement | null
      const data = form ? new FormData(form) : new FormData()
      const payload = {
        items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        method: METHOD_TO_FORM[selectedMethod],
        profileId: String(data.get("profileId") ?? ""),
        userId: String(data.get("userId") ?? ""),
        serverId: String(data.get("serverId") ?? ""),
        promoCode: promoCode.trim(),
        locale,
        termsAccepted: data.get("termsAccepted") === "on",
        ...(expectedTotalValue === undefined ? {} : { expectedTotalValue }),
      }

      const response = await fetch("/api/checkout/cart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      })
      const body = await readJson<QuoteResponse | PriceChangedResponse | CreatedResponse | ErrorResponse>(response)

      if (!body) {
        setError(t(locale, "cart.checkout.error.generic"))
        return
      }

      if ("status" in body && body.status === "price_changed") {
        setQuote(body.quote)
        setConfirmedTotal(body.quote.totalValue)
        setPriceChanged(true)
        return
      }

      if ("status" in body && body.status === "created") {
        if (body.payment.ok) {
          if (body.payment.redirectUrl) {
            window.location.assign(body.payment.redirectUrl)
            return
          }
          window.location.assign(`/receipt/${encodeURIComponent(body.receiptToken)}`)
          return
        }
        setReceiptToken(body.receiptToken)
        setError(t(locale, "cart.checkout.paymentFailed"))
        return
      }

      if ("quote" in body && body.ok) {
        setQuote(body.quote)
        setConfirmedTotal(body.quote.totalValue)
        setPriceChanged(false)
        setError(null)
        return
      }

      const code = typeof (body as ErrorResponse).error === "string" ? (body as ErrorResponse).error! : "generic"
      setError(t(locale, errorKey(code)))
      if (code === "price" && quote) {
        // keep quote visible but force re-quote
        setConfirmedTotal(null)
      }
    } catch {
      setError(t(locale, "cart.checkout.error.generic"))
    } finally {
      setPending(false)
    }
  }

  const showConfirm = quote !== null && confirmedTotal !== null

  return (
    <form
      id="cart-checkout-form"
      className="mt-6 grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        void submit(showConfirm ? (confirmedTotal ?? undefined) : undefined)
      }}
    >
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-e1 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-ink">{t(locale, "topup.step.player")}</h2>
          <span className="hud-chip"><Icon name="shield" size={12} />{t(locale, "topup.verified")}</span>
        </div>
        <div className="mt-4">
          <ProfileFields locale={locale} profiles={profiles} />
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-e1 sm:p-6">
        <h2 className="text-base font-bold text-ink">{t(locale, "topup.chooseMethod")}</h2>
        <div className="mt-4 grid gap-2">
          {availableMethods.map((option) => (
            <label key={option} className="flex items-center gap-3 rounded-xl border border-line bg-raised/40 px-4 py-3 text-sm font-semibold text-ink">
              <input
                type="radio"
                name="methodChoice"
                value={option}
                checked={selectedMethod === option}
                onChange={() => {
                  setMethod(option)
                  resetQuote()
                }}
              />
              <span>
                {option === "paymob"
                  ? t(locale, "topup.methodInstapay")
                  : option === "crypto"
                    ? t(locale, "topup.methodCrypto")
                    : t(locale, "topup.methodCoins")}
              </span>
            </label>
          ))}
        </div>
        {needsLogin ? (
          <div className="mt-4">
            <p className="notice">{t(locale, "topup.needLoginCoins")}</p>
            <Link className="btn btn-primary mt-4" href="/account/login?next=%2Fcart">
              <Icon name="user" size={15} /> {t(locale, "topup.login")}
            </Link>
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-e1 sm:p-6">
        <label className="field">
          <span className="field-label">{t(locale, "topup.promoCodeOptional")}</span>
          <input
            name="promoCode"
            type="text"
            dir="ltr"
            autoComplete="off"
            value={promoCode}
            onChange={(event) => {
              setPromoCode(event.target.value)
              resetQuote()
            }}
          />
        </label>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-e1 sm:p-6">
        <div className="flex items-start gap-3">
          <input
            id="terms-accepted"
            className="check mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--ember))]"
            type="checkbox"
            name="termsAccepted"
            value="on"
            required
          />
          <label htmlFor="terms-accepted" className="text-sm leading-relaxed text-ink">
            {t(locale, "legal.consent.before")}{" "}
            <Link className="font-semibold text-ember underline decoration-ember/30 underline-offset-2 hover:decoration-ember" href={LEGAL_ROUTES.terms}>
              {t(locale, "legal.nav.terms")}
            </Link>{" "}
            {t(locale, "legal.consent.and")}{" "}
            <Link className="font-semibold text-ember underline decoration-ember/30 underline-offset-2 hover:decoration-ember" href={LEGAL_ROUTES.refund}>
              {t(locale, "legal.nav.refund")}
            </Link>
            {t(locale, "legal.consent.after")}
          </label>
        </div>
        <p className="mt-3 text-xs text-muted">{t(locale, "legal.consent.deliveryNote")}</p>
      </div>

      {quote ? (
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-e1 sm:p-6">
          <h2 className="text-base font-bold text-ink">{t(locale, "cart.checkout.quoteTitle")}</h2>
          <div className="mt-4 grid gap-2 text-sm">
            {quote.items.map((item) => (
              <div key={item.productId} className="flex items-center justify-between gap-4">
                <span className="text-muted">
                  {t(locale, "cart.checkout.lineQty", { count: item.quantity })}
                </span>
                <strong className="num text-ink" dir="ltr">
                  {moneyLabel(item.lineTotalValue, quote.currency)}
                </strong>
              </div>
            ))}
            <div className="mt-2 flex items-center justify-between gap-4 border-t border-line pt-3">
              <span className="text-muted">{t(locale, "cart.subtotal")}</span>
              <strong className="num text-ink" dir="ltr">{moneyLabel(quote.subtotalValue, quote.currency)}</strong>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted">{t(locale, "cart.checkout.discount")}</span>
              <strong className="num text-ink" dir="ltr">
                {quote.discountValue > 0 ? `-${formatMinor(quote.discountValue, quote.currency)}` : formatMinor(0, quote.currency)} {displayCurrency(quote.currency)}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
              <span className="font-semibold text-ink">{t(locale, "cart.checkout.total")}</span>
              <strong className="num text-lg text-ink" dir="ltr">
                {moneyLabel(quote.totalValue, quote.currency)}
              </strong>
            </div>
          </div>
          {priceChanged ? (
            <p className="notice mt-4" aria-live="polite">{t(locale, "cart.checkout.priceChanged")}</p>
          ) : null}
        </div>
      ) : null}

      {error ? <p className="notice" aria-live="polite">{error}</p> : null}
      {receiptToken ? (
        <Link className="btn btn-secondary w-fit" href={`/receipt/${encodeURIComponent(receiptToken)}`}>
          {t(locale, "cart.checkout.goToReceipt")}
        </Link>
      ) : null}

      {needsLogin ? null : (
        <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
          {pending ? <Spinner className="h-4 w-4" /> : null}
          {showConfirm
            ? (priceChanged ? t(locale, "cart.checkout.confirmNewTotal") : t(locale, "cart.checkout.confirmPay"))
            : t(locale, "cart.checkout.reviewOrder")}
        </button>
      )}

      {selectedMethod === "coins" && signedIn ? (
        <p className="text-xs text-muted">{t(locale, "topup.coinsDeducted")}</p>
      ) : null}
    </form>
  )
}
