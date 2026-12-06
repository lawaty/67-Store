"use client"
/**
 * In-world shopkeeper conversation. Dialogue and checkout share one bottom
 * HUD; no parchment modal and no product-page redirect.
 */
import { useEffect, useMemo, useRef, useState } from "react"
import type { CheckoutRequestDto, CheckoutResultDto, FakePaymentViewDto, ProfileDto, StorefrontGatewaysDto, StorefrontMethodDto, StorefrontProductDto } from "@/api/contracts"
import { Icon } from "@/app/icons"
import { t, type MessageKey } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { displayCurrency, formatMinor, formatWholeEgp } from "@/frontend/format"
import { WorldPlayerFields } from "../ui/player-fields"
import { WORLD_EVENTS } from "../world/events"

type FormMethod = "egp" | "usdt" | "coins"
type Step = "greeting" | "diamonds" | "method" | "player" | "confirm" | "pay" | "done" | "news" | "about"

type Recipient = { readonly profileId: string; readonly userId: string; readonly serverId: string; readonly label: string }

const METHOD_TO_FORM: Record<StorefrontMethodDto, FormMethod> = {
  paymob: "egp",
  crypto: "usdt",
  coins: "coins",
}

function methodEnabled(method: StorefrontMethodDto, gateways: StorefrontGatewaysDto, signedIn: boolean): boolean {
  if (method === "paymob") return gateways.card || gateways.wallet
  if (method === "crypto") return gateways.crypto
  return gateways.coins && signedIn
}

function priceLabel(product: StorefrontProductDto, method: StorefrontMethodDto, locale: Locale): string {
  if (method === "coins") return `${product.coins} ${t(locale, "common.currencyCoins")}`
  if (method === "crypto") return `${formatMinor(product.price.value, product.price.currency)} ${displayCurrency(product.price.currency)}`
  return `${formatWholeEgp(product.egp.value)} ${t(locale, "common.currency")}`
}

function errorKey(code: string): MessageKey {
  const known: Record<string, MessageKey> = {
    player: "topup.errorPlayerCheck",
    terms: "legal.consent.error",
    coins: "topup.errorCoinsInsufficient",
    login: "topup.needLoginCoins",
    payment: "topup.errorPayment",
    unavailable: "topup.errorUnavailable",
    coverage: "topup.errorCoverage",
    unpriced: "topup.errorUnpriced",
    "level-price": "topup.errorLevelPrice",
    price: "topup.errorUnavailable",
    product: "topup.errorUnavailable",
    "promo-unknown": "topup.errorPromoUnknown",
    "promo-inactive": "topup.errorPromoInactive",
    "promo-expired": "topup.errorPromoExpired",
    "promo-exhausted": "topup.errorPromoExhausted",
  }
  return known[code] ?? "home.city.dialogue.error"
}

export function DialogueHud({
  locale,
  products,
  profiles,
  gateways,
  signedIn,
  defaultProductId,
  defaultMethod,
  onClose,
}: {
  locale: Locale
  products: readonly StorefrontProductDto[]
  profiles: readonly ProfileDto[]
  gateways: StorefrontGatewaysDto
  signedIn: boolean
  defaultProductId?: string
  defaultMethod: StorefrontMethodDto
  onClose: () => void
}) {
  const diamonds = useMemo(() => products.filter((product) => product.isDiamond), [products])
  const availableMethods = useMemo(
    () => (["paymob", "crypto", "coins"] as const).filter((method) => methodEnabled(method, gateways, signedIn)),
    [gateways, signedIn],
  )
  const initialMethod = availableMethods.includes(defaultMethod) ? defaultMethod : (availableMethods[0] ?? "paymob")
  const [step, setStep] = useState<Step>("greeting")
  const [productId, setProductId] = useState(
    defaultProductId && diamonds.some((item) => item.id === defaultProductId) ? defaultProductId : (diamonds[0]?.id ?? ""),
  )
  const [method, setMethod] = useState<StorefrontMethodDto>(initialMethod)
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [promoCode, setPromoCode] = useState("")
  const [terms, setTerms] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState("")
  const [payment, setPayment] = useState<FakePaymentViewDto | null>(null)
  const [orderToken, setOrderToken] = useState("")
  const playerForm = useRef<HTMLFormElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const product = diamonds.find((item) => item.id === productId) ?? diamonds[0]
  const selectedMethod = methodEnabled(method, gateways, signedIn) ? method : (availableMethods[0] ?? "paymob")

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  async function readJson<T>(response: Response): Promise<T | null> {
    try {
      return (await response.json()) as T
    } catch {
      return null
    }
  }

  function chooseRecipient() {
    const form = playerForm.current
    if (!form) return
    const data = new FormData(form)
    const profileId = String(data.get("profileId") ?? "")
    const userId = String(data.get("userId") ?? "")
    const serverId = String(data.get("serverId") ?? "")
    const profile = profiles.find((item) => item.id === profileId)
    const label = profile?.playerName ?? (userId !== "" ? `${userId} / ${serverId}` : profileId)
    setRecipient({ profileId, userId, serverId, label })
    setStep("confirm")
  }

  async function submitCheckout() {
    if (pending || !product || !recipient) return
    if (!terms) {
      setError(t(locale, "legal.consent.error"))
      return
    }
    setPending(true)
    setError(null)
    try {
      const payload: CheckoutRequestDto = {
        productId: product.id,
        method: METHOD_TO_FORM[selectedMethod],
        profileId: recipient.profileId,
        userId: recipient.userId,
        serverId: recipient.serverId,
        promoCode,
        locale,
        termsAccepted: true,
      }
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      })
      const result = await readJson<CheckoutResultDto>(response)
      if (!result) {
        setError(t(locale, "home.city.dialogue.error"))
        return
      }
      if (!result.ok) {
        setError(t(locale, errorKey(result.error)))
        return
      }
      const fake = /^\/checkout\/fake\/([^?#]+)/.exec(result.redirectUrl)
      if (fake) {
        const nextReference = decodeURIComponent(fake[1])
        setReference(nextReference)
        setStep("pay")
        const viewResponse = await fetch(`/api/payments/fake/${encodeURIComponent(nextReference)}`)
        const view = await readJson<FakePaymentViewDto>(viewResponse)
        if (!viewResponse.ok || !view) {
          setError(t(locale, "topup.errorPayment"))
          return
        }
        setPayment(view)
        return
      }
      const order = /^\/order\/([^?#]+)/.exec(result.redirectUrl)
      if (order) {
        setOrderToken(decodeURIComponent(order[1]))
        setStep("done")
        return
      }
      window.location.assign(result.redirectUrl)
    } catch {
      setError(t(locale, "home.city.dialogue.error"))
    } finally {
      setPending(false)
    }
  }

  async function payFake() {
    if (pending || reference === "") return
    setPending(true)
    setError(null)
    try {
      const response = await fetch(`/api/payments/fake/${encodeURIComponent(reference)}`, { method: "POST" })
      const result = await readJson<{ readonly ok: boolean; readonly redirectUrl: string | null }>(response)
      if (!result?.ok) {
        setError(t(locale, "topup.errorPayment"))
        return
      }
      const order = result.redirectUrl ? /^\/order\/([^?#]+)/.exec(result.redirectUrl) : null
      if (order) setOrderToken(decodeURIComponent(order[1]))
      setStep("done")
    } catch {
      setError(t(locale, "topup.errorPayment"))
    } finally {
      setPending(false)
    }
  }

  const methodLabel =
    selectedMethod === "paymob" ? t(locale, "topup.methodInstapay") : selectedMethod === "crypto" ? t(locale, "topup.methodCrypto") : t(locale, "topup.methodCoins")
  const message =
    step === "greeting"
      ? t(locale, "home.city.dialogue.greeting")
      : step === "diamonds"
        ? t(locale, "home.city.dialogue.browseIntro")
        : step === "method"
          ? t(locale, "home.city.dialogue.methodAsk")
          : step === "player"
            ? t(locale, "home.city.dialogue.playerAsk")
            : step === "confirm"
              ? t(locale, "home.city.dialogue.confirm", {
                  bundle: product?.name ?? "",
                  price: product ? priceLabel(product, selectedMethod, locale) : "",
                  player: recipient?.label ?? "",
                })
              : step === "news"
                ? t(locale, "home.city.dialogue.newsIntro")
                : step === "about"
                  ? t(locale, "home.city.dialogue.aboutText")
                  : step === "pay"
                    ? t(locale, "home.city.dialogue.payIntro")
                    : step === "done"
                      ? t(locale, "home.city.dialogue.success")
                      : ""

  return (
    <div className="fun-dialogue-overlay" role="presentation">
      <section className="fun-dialogue" role="dialog" aria-modal="true" aria-labelledby="fun-dialogue-speaker" onMouseDown={(event) => event.stopPropagation()}>
        <header className="fun-dialogue-head">
          <span className="fun-dialogue-portrait" aria-hidden="true">S</span>
          <div>
            <p className="fun-dialogue-kicker">{t(locale, "home.city.mlbbShop")}</p>
            <h2 id="fun-dialogue-speaker">{t(locale, "home.city.dialogue.speaker")}</h2>
          </div>
          <button ref={closeRef} type="button" className="fun-dialogue-close" onClick={onClose} aria-label={t(locale, "home.city.dialogue.close")}>
            <Icon name="close" size={18} />
          </button>
        </header>

        <p className="fun-dialogue-message" aria-live="polite">{message}</p>

        {step === "news" ? (
          <div className="fun-dialogue-news">
            {WORLD_EVENTS.map((item) => (
              <article key={item.titleKey}>
                <h3>{t(locale, item.titleKey)}</h3>
                <p>{t(locale, item.bodyKey)}</p>
              </article>
            ))}
          </div>
        ) : null}

        {step === "greeting" ? (
          <div className="fun-dialogue-choices">
            <button type="button" onClick={() => setStep("diamonds")}>{t(locale, "home.city.dialogue.diamonds")}</button>
            <button type="button" onClick={() => setStep("news")}>{t(locale, "home.city.dialogue.news")}</button>
            <button type="button" onClick={() => setStep("about")}>{t(locale, "home.city.dialogue.about")}</button>
            <button type="button" className="is-quiet" onClick={onClose}>{t(locale, "home.city.dialogue.leave")}</button>
          </div>
        ) : null}

        {step === "diamonds" ? (
          <div className="fun-dialogue-products">
            {diamonds.map((item) => (
              <button key={item.id} type="button" onClick={() => { setProductId(item.id); setStep("method") }}>
                <span>{item.name}</span>
                <strong>{priceLabel(item, selectedMethod, locale)}</strong>
              </button>
            ))}
            <button type="button" className="is-quiet" onClick={() => setStep("greeting")}>{t(locale, "home.city.dialogue.back")}</button>
          </div>
        ) : null}

        {step === "method" ? (
          <div className="fun-dialogue-choices">
            {availableMethods.map((option) => (
              <button key={option} type="button" onClick={() => { setMethod(option); setStep("player") }}>
                {option === "paymob" ? t(locale, "topup.methodInstapay") : option === "crypto" ? t(locale, "topup.methodCrypto") : t(locale, "topup.methodCoins")}
                {option === "coins" ? ` · ${product?.coins ?? 0}` : ""}
              </button>
            ))}
            <button type="button" className="is-quiet" onClick={() => setStep("diamonds")}>{t(locale, "home.city.dialogue.back")}</button>
          </div>
        ) : null}

        {step === "player" ? (
          <form ref={playerForm} className="fun-dialogue-form" onSubmit={(event) => { event.preventDefault(); chooseRecipient() }}>
            <WorldPlayerFields locale={locale} profiles={profiles} />
            <button type="submit" className="fun-dialogue-primary">{t(locale, "home.city.dialogue.continue")}</button>
            <button type="button" className="is-quiet" onClick={() => setStep("method")}>{t(locale, "home.city.dialogue.back")}</button>
          </form>
        ) : null}

        {step === "confirm" ? (
          <div className="fun-dialogue-form">
            <div className="fun-dialogue-summary">
              <span>{product?.name}</span>
              <strong>{product ? priceLabel(product, selectedMethod, locale) : ""}</strong>
              <span>{methodLabel}</span>
              <span dir="ltr">{recipient?.label}</span>
            </div>
            <label className="fun-dialogue-input">
              <span>{t(locale, "home.city.letterPromo")}</span>
              <input value={promoCode} onChange={(event) => setPromoCode(event.target.value)} dir="ltr" />
            </label>
            <label className="fun-dialogue-check">
              <input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} />
              <span>{t(locale, "home.city.letterTerms")}</span>
            </label>
            {error ? <p className="fun-dialogue-error" role="alert">{error}</p> : null}
            <button type="button" className="fun-dialogue-primary" onClick={() => void submitCheckout()} disabled={pending}>
              <Icon name="lock" size={15} />
              {pending ? t(locale, "home.city.letterPending") : t(locale, "home.city.dialogue.deal")}
            </button>
            <button type="button" className="is-quiet" onClick={() => setStep("player")}>{t(locale, "home.city.dialogue.back")}</button>
          </div>
        ) : null}

        {step === "pay" ? (
          <div className="fun-dialogue-form">
            {payment ? <p className="fun-dialogue-amount">{formatMinor(payment.amount.value, payment.amount.currency)} {displayCurrency(payment.amount.currency)}</p> : null}
            {error ? <p className="fun-dialogue-error" role="alert">{error}</p> : null}
            <button type="button" className="fun-dialogue-primary" onClick={() => void payFake()} disabled={pending}>
              <Icon name="lock" size={15} />
              {pending ? t(locale, "home.city.letterPending") : t(locale, "home.city.letterPayNow")}
            </button>
          </div>
        ) : null}

        {step === "done" ? (
          <div className="fun-dialogue-form">
            {orderToken ? <p className="fun-dialogue-order">{t(locale, "home.city.dialogue.order")} <strong dir="ltr">{orderToken}</strong></p> : null}
            <button type="button" className="fun-dialogue-primary" onClick={onClose}>{t(locale, "home.city.dialogue.close")}</button>
          </div>
        ) : null}

        {step === "news" || step === "about" ? (
          <button type="button" className="fun-dialogue-primary" onClick={() => setStep("greeting")}>{t(locale, "home.city.dialogue.back")}</button>
        ) : null}
      </section>
    </div>
  )
}
