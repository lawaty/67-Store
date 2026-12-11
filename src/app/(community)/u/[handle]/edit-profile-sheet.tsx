"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import type { ProfileDto } from "@/api/contracts/profiles"
import { Avatar } from "@/app/avatar"
import { Icon } from "@/app/icons"
import { AVATARS, type AvatarOption } from "@/shared/avatar"

const SUGGESTED_INTERESTS = ["MLBB", "PUBG", "Free Fire", "CODM"]
const MAX_INTERESTS = 10
const MAX_INTEREST_LENGTH = 32

type ProfileLike = ProfileDto | null | undefined

type Props = {
  profile?: ProfileLike
  initialProfile?: ProfileLike
  viewerProfile?: ProfileLike
  locale: Locale
  open?: boolean
  defaultOpen?: boolean
  initialOpen?: boolean
  autoOpen?: boolean
  onClose?: () => void
  onOpen?: () => void
  onSaved?: () => void
  onOpenChange?: (open: boolean) => void
}

function normalizeProfile(props: Props): ProfileDto | null {
  return props.profile ?? props.initialProfile ?? props.viewerProfile ?? null
}

export function EditProfileSheet(props: Props) {
  const {
    locale,
    open: openProp,
    defaultOpen,
    initialOpen,
    autoOpen,
    onClose,
    onOpen,
    onSaved,
    onOpenChange,
  } = props

  const profile = normalizeProfile(props)
  const router = useRouter()

  const [internalOpen, setInternalOpen] = useState<boolean>(() => {
    if (defaultOpen || initialOpen || autoOpen) return true
    if (typeof window !== "undefined") {
      try {
        return new URLSearchParams(window.location.search).get("edit") === "1"
      } catch {
        return false
      }
    }
    return false
  })

  const isOpen = openProp !== undefined ? openProp : internalOpen

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInternalOpen(next)
    onOpenChange?.(next)
    if (next) onOpen?.()
    else onClose?.()
  }

  const [displayName, setDisplayName] = useState(profile?.displayName ?? "")
  const [bio, setBio] = useState(profile?.bio ?? "")
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatarUrl ?? null)
  const [interests, setInterests] = useState<string[]>([...(profile?.interests ?? [])])
  const [interestInput, setInterestInput] = useState("")
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle")

  const sheetRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  // Reset form when opening or profile changes.
  useEffect(() => {
    if (!isOpen) return
    setDisplayName(profile?.displayName ?? "")
    setBio(profile?.bio ?? "")
    setAvatarUrl(profile?.avatarUrl ?? null)
    setInterests([...(profile?.interests ?? [])])
    setInterestInput("")
    setStatus("idle")
  }, [isOpen, profile])

  // Focus/scroll lock.
  useEffect(() => {
    if (!isOpen) return

    previousFocus.current = document.activeElement as HTMLElement | null
    const sheet = sheetRef.current
    const first = sheet?.querySelector<HTMLElement>(
      "[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])",
    )
    first?.focus?.()

    const focusableSelector = "[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])"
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
  }, [isOpen])

  function addInterest(value: string) {
    const trimmed = value.trim()
    if (trimmed === "") return
    if (trimmed.length > MAX_INTEREST_LENGTH) return
    if (interests.length >= MAX_INTERESTS) return
    if (interests.includes(trimmed)) return
    setInterests((prev) => [...prev, trimmed])
    setInterestInput("")
  }

  function removeInterest(value: string) {
    setInterests((prev) => prev.filter((item) => item !== value))
  }

  function toggleSuggested(value: string) {
    if (interests.includes(value)) {
      removeInterest(value)
    } else {
      addInterest(value)
    }
  }

  async function onSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (displayName.trim() === "") return
    if (interests.length > MAX_INTERESTS) return
    if (interests.some((item) => item.trim() === "" || item.length > MAX_INTEREST_LENGTH)) return

    setPending(true)
    setStatus("idle")
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          bio: bio.trim() === "" ? null : bio.trim(),
          avatarUrl,
          interests: interests.map((item) => item.trim()).filter(Boolean),
        }),
      })
      if (!response.ok) throw new Error("save_failed")
      setStatus("saved")
      onSaved?.()
      router.refresh()
    } catch {
      setStatus("error")
    } finally {
      setPending(false)
    }
  }

  const triggerButton = openProp === undefined ? (
    <button
      type="button"
      className="btn btn-primary btn-sm"
      onClick={() => setOpen(true)}
    >
      {t(locale, "profile.actions.edit")}
    </button>
  ) : null

  return (
    <>
      {triggerButton}
      {isOpen ? (
        <>
          <div className="sheet-backdrop" onClick={() => setOpen(false)} />
          <div
            ref={sheetRef}
            className="sheet sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-label={t(locale, "profile.edit.title")}
          >
            <form onSubmit={onSave} className="flex flex-col gap-4">
              <h2 className="text-base font-bold text-ink">{t(locale, "profile.edit.title")}</h2>

              <div className="field">
                <p className="text-sm font-semibold text-ink">{t(locale, "profile.edit.avatar")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {AVATARS.map((avatar: AvatarOption) => (
                    <button
                      key={avatar.id}
                      type="button"
                      aria-label={avatar.id}
                      aria-pressed={avatarUrl === avatar.id}
                      className={`rounded-full border p-1 ${avatarUrl === avatar.id ? "border-ember" : "border-line"}`}
                      onClick={() => setAvatarUrl(avatarUrl === avatar.id ? null : avatar.id)}
                    >
                      <Avatar name={profile?.displayName ?? "?"} avatar={avatar.id} size="md" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label className="block text-sm font-semibold text-ink" htmlFor="edit-display-name">
                  {t(locale, "profile.edit.displayName")}
                </label>
                <input
                  id="edit-display-name"
                  type="text"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  disabled={pending}
                />
              </div>

              <div className="field">
                <label className="block text-sm font-semibold text-ink" htmlFor="edit-bio">
                  {t(locale, "profile.edit.bio")}
                </label>
                <textarea
                  id="edit-bio"
                  rows={3}
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  disabled={pending}
                />
              </div>

              <div className="field">
                <p className="text-sm font-semibold text-ink">{t(locale, "profile.edit.interests")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SUGGESTED_INTERESTS.map((interest) => (
                    <button
                      key={interest}
                      type="button"
                      className={`hud-chip ${interests.includes(interest) ? "bg-raised" : ""}`}
                      onClick={() => toggleSuggested(interest)}
                      disabled={pending}
                    >
                      {interest}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={interestInput}
                    maxLength={MAX_INTEREST_LENGTH}
                    onChange={(event) => setInterestInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault()
                        addInterest(interestInput)
                      }
                    }}
                    placeholder={t(locale, "profile.edit.addInterest")}
                    disabled={pending}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => addInterest(interestInput)}
                    disabled={pending}
                  >
                    {t(locale, "profile.edit.addInterest")}
                  </button>
                </div>
                {interests.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {interests.map((interest) => (
                      <span key={interest} className="hud-chip">
                        {interest}
                        <button
                          type="button"
                          className="ml-1 text-muted"
                          onClick={() => removeInterest(interest)}
                          aria-label={`remove ${interest}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
                <p className="mt-1 text-xs text-muted">
                  {interests.length}/{MAX_INTERESTS}
                </p>
              </div>

              {status === "saved" ? (
                <p role="status" className="text-sm text-jade">
                  {t(locale, "profile.edit.saved")}
                </p>
              ) : null}
              {status === "error" ? (
                <p role="alert" className="text-sm text-ember">
                  {t(locale, "profile.edit.error")}
                </p>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setOpen(false)}
                  disabled={pending}
                >
                  {t(locale, "profile.edit.cancel")}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={pending || displayName.trim() === "" || interests.length > MAX_INTERESTS}
                >
                  {pending ? t(locale, "profile.edit.saving") : t(locale, "profile.edit.save")}
                </button>
              </div>
            </form>
          </div>
        </>
      ) : null}
    </>
  )
}

export default EditProfileSheet
