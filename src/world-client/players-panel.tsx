"use client"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { ROSTER } from "./world/roster"

export function PlayersPanel({
  locale,
  selected,
  onSelect,
  onClose,
}: {
  locale: Locale
  selected: string
  onSelect: (id: string) => void
  onClose: () => void
}) {
  return (
    <div className="fun-controls-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="fun-controls fun-players" role="dialog" aria-modal="true" aria-labelledby="fun-players-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="fun-controls-head">
          <span className="fun-controls-portrait" aria-hidden="true"><Icon name="users" size={18} /></span>
          <div>
            <p className="fun-dialogue-kicker">4FuN</p>
            <h2 id="fun-players-title">{t(locale, "home.city.playersTitle")}</h2>
          </div>
          <button type="button" className="fun-dialogue-close" onClick={onClose} aria-label={t(locale, "home.controls.close")}>
            <Icon name="close" size={18} />
          </button>
        </header>
        <p className="fun-controls-lede">{t(locale, "home.city.playersLede")}</p>
        <div className="fun-players-list">
          {ROSTER.map((hero) => (
            <button
              key={hero.id}
              type="button"
              className={selected === hero.id ? "is-active" : ""}
              onClick={() => { onSelect(hero.id); onClose() }}
            >
              <span className="fun-players-dot" style={{ background: hero.color }} />
              <span>{hero.name}</span>
              <span className="fun-players-state">{selected === hero.id ? t(locale, "home.city.playing") : t(locale, "home.city.active")}</span>
            </button>
          ))}
          <div className="fun-players-row">
            <span className="fun-players-dot" style={{ background: "#fbbf24" }} />
            <span>{t(locale, "home.city.merchantName")}</span>
            <span className="fun-players-state">{t(locale, "home.city.merchantRole")}</span>
          </div>
        </div>
        <button type="button" className="fun-dialogue-primary" onClick={onClose}>{t(locale, "home.controls.done")}</button>
      </section>
    </div>
  )
}
