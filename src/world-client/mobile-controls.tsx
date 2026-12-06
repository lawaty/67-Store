"use client"
import { useEffect, useRef, useState } from "react"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { requestDash, setJoystick } from "./world/touch-input"
import { isPhoneLike } from "./world/phone-like"

function useFullscreen() {
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", update)
    return () => document.removeEventListener("fullscreenchange", update)
  }, [])
  async function enter() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.()
      const orientation = screen.orientation as ScreenOrientation & { lock?: (value: string) => Promise<void> }
      await orientation.lock?.("landscape")
    } catch {
      // iOS and some browsers do not expose Fullscreen/orientation lock; CSS still fills the viewport.
    }
  }
  async function toggle() {
    if (document.fullscreenElement) {
      try { await document.exitFullscreen() } catch { /* ignore */ }
      return
    }
    await enter()
  }
  return { fullscreen, enter, toggle }
}

function Joystick({ label, onStart, hidden }: { label: string; onStart: () => void; hidden: boolean }) {
  const active = useRef<number | null>(null)
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const originRef = useRef<{ x: number; y: number } | null>(null)
  const radius = 58

  function update(event: React.PointerEvent<HTMLDivElement>) {
    const start = originRef.current
    if (!start) return
    let dx = event.clientX - start.x
    let dy = event.clientY - start.y
    const length = Math.hypot(dx, dy)
    if (length > radius) {
      dx = (dx / length) * radius
      dy = (dy / length) * radius
    }
    setKnob({ x: dx, y: dy })
    setJoystick(dx / radius, dy / radius)
  }

  function release(pointerId?: number) {
    if (pointerId !== undefined && active.current !== pointerId) return
    active.current = null
    originRef.current = null
    setOrigin(null)
    setKnob({ x: 0, y: 0 })
    setJoystick(0, 0)
  }

  useEffect(() => {
    if (hidden) release()
  }, [hidden])

  return (
    <div
      className="fun-joystick-zone"
      role="group"
      aria-label={label}
      onPointerDown={(event) => {
        if (active.current !== null) return
        onStart()
        event.currentTarget.setPointerCapture(event.pointerId)
        active.current = event.pointerId
        const origin = { x: event.clientX, y: event.clientY }
        originRef.current = origin
        setOrigin(origin)
        setKnob({ x: 0, y: 0 })
        setJoystick(0, 0)
      }}
      onPointerMove={(event) => {
        if (active.current === event.pointerId) update(event)
      }}
      onPointerUp={(event) => release(event.pointerId)}
      onPointerCancel={(event) => release(event.pointerId)}
    >
      {origin ? (
        <div className="fun-joystick" style={{ left: origin.x, top: origin.y }} aria-hidden="true">
          <span className="fun-joystick-ring" />
          <span className="fun-joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
        </div>
      ) : null}
    </div>
  )
}

export function MobileControls({ locale, hidden }: { locale: Locale; hidden: boolean }) {
  const [enabled, setEnabled] = useState(false)
  const { fullscreen, enter, toggle } = useFullscreen()

  useEffect(() => {
    const update = () => setEnabled(isPhoneLike())
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [])

  useEffect(() => {
    if (hidden) setJoystick(0, 0)
  }, [hidden])

  useEffect(() => () => {
    setJoystick(0, 0)
  }, [])

  if (!enabled) return null
  return (
    <div className={`fun-mobile-controls ${hidden ? "is-hidden" : ""}`} aria-hidden={hidden || undefined}>
      <button type="button" className="fun-fullscreen" onClick={() => void toggle()}>
        <Icon name={fullscreen ? "close" : "grid"} size={14} />
        {fullscreen ? t(locale, "home.city.exitFullscreen") : t(locale, "home.city.fullscreen")}
      </button>
      <span className="fun-rotate-hint">{t(locale, "home.city.rotate")}</span>
      <Joystick label={t(locale, "home.city.move")} hidden={hidden} onStart={() => { if (!fullscreen) void enter() }} />
      <div className="fun-action-pad">
        <button
          type="button"
          className="fun-action fun-action--dash"
          onPointerDown={(event) => {
            event.preventDefault()
            requestDash()
          }}
          aria-label={t(locale, "home.city.dash")}
        >
          <Icon name="bolt" size={20} />
        </button>
        <button
          type="button"
          className="fun-action fun-action--attack"
          onPointerDown={(event) => {
            event.preventDefault()
            window.dispatchEvent(new Event("fun-attack"))
          }}
          aria-label={t(locale, "home.city.attack")}
        >
          <Icon name="flame" size={22} />
        </button>
      </div>
    </div>
  )
}
