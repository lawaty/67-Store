"use client"
import { useEffect, useRef, useState } from "react"
import { Icon } from "@/app/icons"
import { t, type MessageKey } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import {
  CONTROL_ACTIONS,
  getControls,
  keyLabel,
  normalizeKey,
  resetControls,
  saveControls,
  type ControlAction,
  type ControlBindings,
} from "./world/control-settings"

const LABEL_KEY: Record<ControlAction, MessageKey> = {
  forward: "home.controls.forward",
  back: "home.controls.back",
  left: "home.controls.left",
  right: "home.controls.right",
  attack: "home.controls.attack",
  dash: "home.controls.dash",
  interact: "home.controls.interact",
}

export function ControlSettings({ locale, onClose }: { locale: Locale; onClose: () => void }) {
  const [draft, setDraft] = useState<ControlBindings>(() => getControls())
  const [listening, setListening] = useState<ControlAction | null>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panel.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (listening !== null) {
        event.preventDefault()
        event.stopPropagation()
        if (event.key !== "Escape") {
          const next = { ...draft, [listening]: normalizeKey(event.key) }
          setDraft(next)
          saveControls(next)
        }
        setListening(null)
        return
      }
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [draft, listening, onClose])

  return (
    <div className="fun-controls-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section
        ref={panel}
        className="fun-controls"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fun-controls-title"
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="fun-controls-head">
          <span className="fun-controls-portrait" aria-hidden="true"><Icon name="settings" size={18} /></span>
          <div>
            <p className="fun-dialogue-kicker">4FuN</p>
            <h2 id="fun-controls-title">{t(locale, "home.controls.title")}</h2>
          </div>
          <button type="button" className="fun-dialogue-close" onClick={onClose} aria-label={t(locale, "home.controls.close")}>
            <Icon name="close" size={18} />
          </button>
        </header>
        <p className="fun-controls-lede">{t(locale, "home.controls.lede")}</p>
        <div className="fun-controls-list">
          {CONTROL_ACTIONS.map((action) => (
            <div key={action} className="fun-controls-row">
              <span>{t(locale, LABEL_KEY[action])}</span>
              <button
                type="button"
                className={listening === action ? "is-listening" : ""}
                onClick={() => setListening(action)}
                aria-label={`${t(locale, LABEL_KEY[action])}: ${keyLabel(draft[action])}`}
              >
                {listening === action ? t(locale, "home.controls.press") : keyLabel(draft[action])}
              </button>
            </div>
          ))}
        </div>
        <div className="fun-controls-actions">
          <button type="button" className="is-quiet" onClick={() => setDraft(resetControls())}>{t(locale, "home.controls.reset")}</button>
          <button type="button" className="fun-dialogue-primary" onClick={onClose}>{t(locale, "home.controls.done")}</button>
        </div>
      </section>
    </div>
  )
}
