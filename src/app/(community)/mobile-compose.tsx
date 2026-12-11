"use client"

import { useEffect, useRef, useState } from "react"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { PostComposer } from "./post-composer"

const focusableSelector = "[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])"

export function MobileCompose({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return

    previousFocus.current = document.activeElement as HTMLElement | null
    const sheet = sheetRef.current
    const first = sheet?.querySelector<HTMLElement>(focusableSelector)
    first?.focus?.()

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false)
        return
      }
      if (event.key !== "Tab" || !sheet) return
      const focusables = Array.from(sheet.querySelectorAll<HTMLElement>(focusableSelector))
      if (focusables.length === 0) return
      const firstEl = focusables[0]
      const lastEl = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault()
        lastEl.focus()
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault()
        firstEl.focus()
      }
    }

    const onFocusIn = (event: FocusEvent) => {
      if (sheet && !sheet.contains(event.target as Node)) {
        const firstEl = sheet.querySelector<HTMLElement>(focusableSelector)
        firstEl?.focus?.()
      }
    }

    document.addEventListener("keydown", onKeydown)
    document.addEventListener("focusin", onFocusIn)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    return () => {
      document.removeEventListener("keydown", onKeydown)
      document.removeEventListener("focusin", onFocusIn)
      document.body.style.overflow = previousOverflow
      if (previousFocus.current && document.contains(previousFocus.current)) {
        previousFocus.current.focus()
      }
      previousFocus.current = null
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        className="fab"
        aria-label={t(locale, "nav.compose")}
        onClick={() => setOpen(true)}
      >
        <Icon name="plus" size={20} />
      </button>

      {open ? (
        <>
          <div className="sheet-backdrop" onClick={() => setOpen(false)} />
          <div
            ref={sheetRef}
            className="sheet sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-label={t(locale, "composer.title")}
          >
            <PostComposer locale={locale} onPosted={() => setOpen(false)} />
          </div>
        </>
      ) : null}
    </>
  )
}

export default MobileCompose
