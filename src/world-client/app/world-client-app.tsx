"use client"
import { useCallback, useEffect, useState } from "react"
import type { StorefrontDto } from "@/api/contracts"
import type { Locale } from "@/i18n/locale"
import { FunCity } from "../fun-city"
import { fetchWorldStorefront } from "../api/client"
import { WorldPreloader } from "../ui/preloader"

/** The world's only entry: fetch the public API, then mount the client. */
export function WorldClientApp({ locale }: { locale: Locale }) {
  const [data, setData] = useState<StorefrontDto | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setError(false)
    fetchWorldStorefront(controller.signal)
      .then(setData)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return
        setError(true)
      })
    return () => controller.abort()
  }, [attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  if (error) {
    return (
      <div className="world-preloader">
        <p className="world-preloader-label">4FuN</p>
        <p className="world-preloader-sub">The city gate is not answering.</p>
        <button type="button" className="fun-dialogue-primary" onClick={retry}>Try again</button>
      </div>
    )
  }

  if (!data) return <WorldPreloader />

  const diamonds = data.products.filter((product) => product.isDiamond)
  const featured = diamonds.find((product) => product.buyable) ?? diamonds[0]
  return (
    <FunCity
      locale={locale}
      products={data.products}
      profiles={data.profiles}
      gateways={data.gateways}
      signedIn={data.signedIn}
      defaultProductId={featured?.id}
      defaultMethod={data.defaultMethod}
    />
  )
}
