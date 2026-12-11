"use client"

import { useState } from "react"
import { t, type MessageKey } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { ReportDialog } from "@/app/(community)/report-dialog"

type Props = {
  targetHandle: string
  isSelf: boolean
  initiallyFollowing?: boolean
  locale: Locale
}

type Action = "follow" | "unfollow" | "block" | "unblock" | "mute" | "unmute"

async function postAction(action: Action, targetHandle: string): Promise<boolean> {
  const res = await fetch(`/api/graph/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ targetHandle }),
  })
  return res.ok
}

function toastMessage(locale: Locale, key: string, handle: string): string {
  return t(locale, key as MessageKey).replace("{handle}", handle)
}

export function ProfileActions({ targetHandle, isSelf, initiallyFollowing = false, locale }: Props) {
  const [following, setFollowing] = useState(initiallyFollowing)
  const [blocked, setBlocked] = useState(false)
  const [muted, setMuted] = useState(false)
  const [pending, setPending] = useState<Action | null>(null)
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  if (isSelf) return null

  async function run(action: Action, apply: () => void, message?: string) {
    setPending(action)
    try {
      const ok = await postAction(action, targetHandle)
      if (ok) {
        apply()
        if (message) setToast(message)
      } else {
        setToast(t(locale, "profile.actions.error"))
      }
    } catch {
      setToast(t(locale, "profile.actions.error"))
    } finally {
      setPending(null)
    }
  }

  function onFollowToggle() {
    if (following) {
      void run("unfollow", () => setFollowing(false), toastMessage(locale, "profile.actions.unfollowed", targetHandle))
    } else {
      void run("follow", () => setFollowing(true), toastMessage(locale, "profile.actions.followed", targetHandle))
    }
  }

  function onMuteToggle() {
    if (muted) {
      void run("unmute", () => setMuted(false), toastMessage(locale, "profile.actions.unmuted", targetHandle))
    } else {
      void run("mute", () => setMuted(true), toastMessage(locale, "profile.actions.muted", targetHandle))
    }
  }

  function onBlockRequest() {
    if (blocked) {
      void run("unblock", () => setBlocked(false), toastMessage(locale, "profile.actions.unblocked", targetHandle))
    } else {
      setConfirmBlockOpen(true)
    }
  }

  function onBlockConfirm() {
    setConfirmBlockOpen(false)
    void run("block", () => {
      setBlocked(true)
      setFollowing(false)
    }, toastMessage(locale, "profile.actions.blocked", targetHandle))
  }

  return (
    <>
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={pending !== null}
          aria-pressed={following}
          onClick={onFollowToggle}
        >
          {following ? t(locale, "profile.actions.unfollow") : t(locale, "profile.actions.follow")}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={pending !== null}
          aria-pressed={blocked}
          onClick={onBlockRequest}
        >
          {blocked ? t(locale, "profile.actions.unblock") : t(locale, "profile.actions.block")}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={pending !== null}
          aria-pressed={muted}
          onClick={onMuteToggle}
        >
          {muted ? t(locale, "profile.actions.unmute") : t(locale, "profile.actions.mute")}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={pending !== null}
          onClick={() => setReportOpen(true)}
        >
          {t(locale, "profile.actions.report")}
        </button>
      </div>

      {toast ? (
        <p role="status" aria-live="polite" className="mt-3 text-sm text-muted">
          {toast}
        </p>
      ) : null}

      {confirmBlockOpen ? (
        <>
          <div className="sheet-backdrop" onClick={() => setConfirmBlockOpen(false)} />
          <div
            className="sheet sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-label={t(locale, "profile.actions.blockConfirmTitle").replace("{handle}", targetHandle)}
          >
            <h2 className="text-base font-bold text-ink">
              {t(locale, "profile.actions.blockConfirmTitle").replace("{handle}", targetHandle)}
            </h2>
            <p className="mt-2 text-sm text-muted">{t(locale, "profile.actions.blockConfirmBody")}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmBlockOpen(false)}
              >
                {t(locale, "profile.actions.cancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onBlockConfirm}
              >
                {t(locale, "profile.actions.blockConfirm")}
              </button>
            </div>
          </div>
        </>
      ) : null}

      <ReportDialog
        targetType="PROFILE"
        targetId={targetHandle}
        locale={locale}
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </>
  )
}

export default ProfileActions
