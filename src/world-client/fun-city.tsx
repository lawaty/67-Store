"use client"
/**
 * Standalone 4FuN City experience. It never navigates to the ordinary
 * storefront: every shop, panel, and checkout stays inside the world.
 */
import dynamic from "next/dynamic"
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import type { ProfileDto, StorefrontGatewaysDto, StorefrontMethodDto, StorefrontProductDto } from "@/api/contracts"
import { Icon } from "@/app/icons"
import { brand } from "@/shared/brand"
import { t, type MessageKey } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { DialogueHud } from "./letter/dialogue-hud"
import { MobileControls } from "./mobile-controls"
import { ControlSettings } from "./control-settings"
import { Minimap } from "./minimap"
import { PlayersPanel } from "./players-panel"
import { SkillBar } from "./skill-bar"
import { usePhoneLike } from "./world/phone-like"
import { getControls, normalizeKey } from "./world/control-settings"
import { WorldPanel } from "./letter/world-panel"
import { SHOPS, type ShopSpec } from "./world/shops"
import { ROSTER } from "./world/roster"

const FunCityCanvas = dynamic(() => import("./fun-city-canvas"), {
  ssr: false,
  loading: () => null,
})

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas")
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"))
  } catch {
    return false
  }
}

const ICONS: Record<string, "gem" | "sparkles" | "grid" | "package"> = {
  mlbb: "gem",
  pubg: "package",
}

export function FunCity({
  locale,
  products,
  profiles,
  gateways,
  signedIn,
  defaultProductId,
  defaultMethod,
}: {
  locale: Locale
  products: readonly StorefrontProductDto[]
  profiles: readonly ProfileDto[]
  gateways: StorefrontGatewaysDto
  signedIn: boolean
  defaultProductId?: string
  defaultMethod: StorefrontMethodDto
}) {
  const sectionRef = useRef<HTMLElement | null>(null)
  const [ready, setReady] = useState(false)
  const [entered, setEntered] = useState(false)
  const [active, setActive] = useState(true)
  const [reduced, setReduced] = useState(false)
  const [selected, setSelected] = useState(ROSTER[0].id)
  const [nearShop, setNearShop] = useState<string | null>(null)
  const [activeShop, setActiveShop] = useState<string | null>(null)
  const [controlsOpen, setControlsOpen] = useState(false)
  const [playersOpen, setPlayersOpen] = useState(false)
  const phone = usePhoneLike()


  useEffect(() => {
    const prefersReduced =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    setReduced(prefersReduced)
    setReady(webglAvailable())
  }, [])

  useEffect(() => {
    const node = sectionRef.current
    if (!node || !ready) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        setActive(entry?.isIntersecting ?? false)
        if (entry?.isIntersecting) setEntered(true)
      },
      { rootMargin: "120px" },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [ready])

  const openShop = useCallback((id: string) => setActiveShop(id), [])
  const closeShop = useCallback(() => setActiveShop(null), [])
  const handleNearShop = useCallback((id: string | null) => setNearShop(id), [])

  useEffect(() => {
    if (activeShop !== null || controlsOpen) return
    const onKey = (event: KeyboardEvent) => {
      const node = event.target as HTMLElement | null
      if (typeof node?.closest === "function" && node.closest("input, textarea, select, [contenteditable='true']")) return
      if (event.key === "Tab") {
        event.preventDefault()
        setPlayersOpen((open) => !open)
        return
      }
      if (playersOpen) return
      const key = normalizeKey(event.key)
      if (key !== getControls().interact && key !== "enter") return
      if (nearShop !== null) {
        event.preventDefault()
        setActiveShop(nearShop)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [activeShop, controlsOpen, nearShop, playersOpen])

  const nearSpec = SHOPS.find((shop) => shop.id === nearShop)
  const activeSpec = SHOPS.find((shop) => shop.id === activeShop)
  return (
    <section ref={sectionRef} className={`fun-city ${phone ? "is-phone" : ""}`} aria-label={t(locale, "home.city.region")}>
      <div className="fun-city-stage">
        {ready && entered ? (
          <SceneBoundary>
            <FunCityCanvas
              active={active}
              heroId={selected}
              reduced={reduced}
              inputLocked={activeShop !== null || controlsOpen || playersOpen}
              onOpenShop={openShop}
              onNearShop={handleNearShop}
            />
          </SceneBoundary>
        ) : null}
        <div className="fun-city-sky" aria-hidden="true" />
        <div className="fun-city-grid" aria-hidden="true" />
        <div className="fun-city-glow" aria-hidden="true" />

        <div className="fun-city-copy">
          <div className="fun-city-note-head">
            <img src={brand.logo64} alt="" width={130} height={38} />
          </div>
          <p className="fun-city-mobile-lede">{t(locale, "home.city.hudMobileLede")}</p>
        </div>

        <div className="fun-map-panel">
          <Minimap />
          <div className="fun-map-actions">
            <button type="button" className="fun-players-button" onClick={() => setPlayersOpen(true)}>
              <Icon name="users" size={12} />
              {t(locale, "home.city.players")}
              <span>{ROSTER.length + 1}</span>
            </button>
            {!phone ? (
              <button type="button" className="fun-players-button" onClick={() => setControlsOpen(true)}>
                <Icon name="settings" size={12} />
                {t(locale, "home.city.controls")}
              </button>
            ) : null}
          </div>
        </div>

        {nearSpec && activeShop === null ? (
          <div className="fun-city-ribbon" role="status">
            <span className="fun-city-ribbon-key">Enter</span>
            <span>{t(locale, nearSpec.nearKey)}</span>
            <button type="button" onClick={() => openShop(nearSpec.id)}>
              {nearSpec.id === "mlbb" ? t(locale, "home.city.talk") : t(locale, "home.city.enter")}
            </button>
          </div>
        ) : null}

        {!ready ? <span className="fun-city-fallback-note">{t(locale, "home.city.fallback")}</span> : null}
        <SkillBar locale={locale} />
        <MobileControls locale={locale} hidden={activeShop !== null || controlsOpen || playersOpen} />
      </div>

      {activeSpec?.id === "mlbb" ? (
        <DialogueHud
          locale={locale}
          products={products}
          profiles={profiles}
          gateways={gateways}
          signedIn={signedIn}
          defaultProductId={defaultProductId}
          defaultMethod={defaultMethod}
          onClose={closeShop}
        />
      ) : null}

      {controlsOpen ? <ControlSettings locale={locale} onClose={() => setControlsOpen(false)} /> : null}

      {playersOpen ? (
        <PlayersPanel locale={locale} selected={selected} onSelect={setSelected} onClose={() => setPlayersOpen(false)} />
      ) : null}

      {activeSpec?.id === "pubg" ? (
        <WorldPanel locale={locale} title={t(locale, "home.city.nearPubg")} lede={t(locale, "home.city.comingSoon")} onClose={closeShop}>
          <p className="fun-letter-note">{t(locale, "home.city.gameSoon")}</p>
        </WorldPanel>
      ) : null}
    </section>
  )
}
