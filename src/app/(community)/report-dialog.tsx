"use client"
/**
 * Reusable moderation report dialog (post / comment / profile).
 *
 * Renders a sheet-style dialog (`role="dialog"`, `aria-modal`) with the seven
 * real `ReportReason` reasons mapped 1:1 to the `report.reason.*` keys, an
 * optional note, and submit/cancel. Posts to `/api/moderation/reports` and
 * announces the outcome through an `aria-live` region (`report.received`,
 * `report.hidden`, `report.already`, `report.error`).
 *
 * Focus is trapped while open and restored to the previously focused element
 * on close; Escape closes the dialog.
 */
import { useCallback, useEffect, useRef, useState } from "react"
import { Icon } from "@/app/icons"
import { t, type MessageKey } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import type { ReportReason, ReportTargetType } from "@/api/moderation"

type Props = {
  targetType: ReportTargetType
  targetId: string
  locale: Locale
  open: boolean
  onClose: () => void
}

type Reason = {
  value: ReportReason
  key: MessageKey
}

const REASONS: Reason[] = [
  { value: "HARASSMENT", key: "report.reason.harassment" },
  { value: "HATE", key: "report.reason.hate" },
  { value: "SPAM", key: "report.reason.spam" },
  { value: "SEXUAL", key: "report.reason.sexual" },
  { value: "VIOLENCE", key: "report.reason.violence" },
  { value: "SELF_HARM", key: "report.reason.selfHarm" },
  { value: "OTHER", key: "report.reason.other" },
]

type Status = "idle" | "received" | "hidden" | "already" | "error"

export function ReportDialog({ targetType, targetId, locale, open, onClose }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [note, setNote] = useState("")
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<Status>("idle")
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  const focusableSelector = "[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])"

  const focusFirst = useCallback(() => {
    const el = dialogRef.current?.querySelector<HTMLElement>(focusableSelector)
    el?.focus?.()
  }, [])

  // Open: trap focus, remember the previously focused element, listen for Escape.
  // Close: restore focus and remove listeners.
  useEffect(() => {
    if (!open) return

    previousFocus.current = document.activeElement as HTMLElement | null
    focusFirst()

    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    const onFocusIn = (e: FocusEvent) => {
      if (dialogRef.current && !dialogRef.current.contains(e.target as Node)) {
        focusFirst()
      }
    }

    document.addEventListener("keydown", onKeydown)
    document.addEventListener("focusin", onFocusIn)

    return () => {
      document.removeEventListener("keydown", onKeydown)
      document.removeEventListener("focusin", onFocusIn)
      if (previousFocus.current && document.contains(previousFocus.current)) {
        previousFocus.current.focus()
      }
      previousFocus.current = null
    }
  }, [open, onClose, focusFirst])

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!reason) return
    setPending(true)
    try {
      const response = await fetch("/api/moderation/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reason,
          ...(note.trim() === "" ? {} : { note: note.trim() }),
        }),
      })
      if (response.ok) {
        const data = (await response.json().catch(() => ({}))) as { hidden?: boolean }
        setStatus(data.hidden ? "hidden" : "received")
      } else if (response.status === 409) {
        setStatus("already")
      } else {
        setStatus("error")
      }
    } catch {
      setStatus("error")
    } finally {
      setPending(false)
    }
  }

  const statusMessage = (): string | null => {
    switch (status) {
      case "received":
        return t(locale, "report.received")
      case "hidden":
        return `${t(locale, "report.received")} ${t(locale, "report.hidden")}`
      case "already":
        return t(locale, "report.already")
      case "error":
        return t(locale, "report.error")
      default:
        return null
    }
  }

  if (!open) return null

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div
        ref={dialogRef}
        className="fixed inset-x-4 top-1/4 z-[60] mx-auto flex max-w-md flex-col gap-4 rounded-xl border border-line bg-surface p-5 text-ink shadow-e2"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-dialog-title"
      >
        <form id="report-form" onSubmit={onSubmit} className="flex flex-col gap-3">
          <h2 id="report-dialog-title" className="text-base font-bold text-ink">
            {t(locale, "report.title")}
          </h2>

          <div className="menu flex flex-col gap-1" role="radiogroup" aria-label={t(locale, "report.title")}>
            {REASONS.map((r) => (
              <button
                key={r.value}
                type="button"
                className={`menu-item ${reason === r.value ? "bg-raised" : ""}`}
                role="menuitemradio"
                aria-checked={reason === r.value}
                aria-pressed={reason === r.value}
                onClick={() => setReason(r.value)}
              >
                <Icon name="flag" size={14} />
                {t(locale, r.key)}
              </button>
            ))}
          </div>

          <div className="field">
            <label className="block text-sm font-semibold text-ink">{t(locale, "report.note")}</label>
            <textarea
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t(locale, "report.note")}
            />
          </div>

          <div className="mt-2 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {t(locale, "report.cancel")}
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={pending || !reason}
              aria-busy={pending || undefined}
            >
              {pending ? "…" : t(locale, "report.submit")}
            </button>
          </div>
        </form>

        {status !== "idle" ? (
          <p id="report-dialog-status" role="status" aria-live="polite" className="text-sm text-jade">
            {statusMessage()}
          </p>
        ) : null}
      </div>
    </>
  )
}
