"use client"
import { useEffect, useRef, type ReactNode } from "react"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

export function WorldPanel({
  locale,
  title,
  lede,
  onClose,
  children,
}: {
  locale: Locale
  title: string
  lede: string
  onClose: () => void
  children: ReactNode
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose])

  return (
    <div className="fun-letter-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="fun-letter fun-letter--panel" role="dialog" aria-modal="true" aria-labelledby="world-panel-title" onMouseDown={(event) => event.stopPropagation()}>
        <button ref={closeRef} type="button" className="fun-letter-close" onClick={onClose} aria-label={t(locale, "home.city.letterClose")}>
          <Icon name="close" size={18} />
        </button>
        <p className="fun-letter-eyebrow"><Icon name="sparkles" size={13} /> 4FuN</p>
        <h2 id="world-panel-title" className="fun-letter-title">{title}</h2>
        <p className="fun-letter-lede">{lede}</p>
        {children}
      </section>
    </div>
  )
}
