"use client"

import { useState } from "react"
import Link from "next/link"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

const DISMISS_KEYS = [
  "onboarding-dismissed",
  "onboard-dismissed",
  "onboardingCardDismissed",
  "4fun:onboarding-dismissed",
  "4fun:onboard-dismissed",
]

type ProfileLike = {
  handle?: string
  displayName?: string
  bio?: string | null
  interests?: readonly string[] | null
}

type Props = {
  locale: Locale
  handle?: string
  viewerHandle?: string
  profileHandle?: string
  incomplete?: boolean
  profileIncomplete?: boolean
  isIncomplete?: boolean
  incompleteProfile?: boolean
  show?: boolean
  shouldShow?: boolean
  profile?: ProfileLike
  viewerProfile?: ProfileLike
}

function profileIncompleteOf(p: ProfileLike | undefined): boolean {
  if (!p) return false
  const handle = p.handle ?? ""
  const displayName = p.displayName ?? handle
  const bio = p.bio ?? null
  const interests = p.interests ?? []
  return displayName === handle || !bio || interests.length === 0
}

function readDismissed(): boolean {
  if (typeof window === "undefined") return false
  try {
    return DISMISS_KEYS.some((key) => window.sessionStorage.getItem(key) !== null)
  } catch {
    return false
  }
}

export function OnboardingCard(props: Props) {
  const {
    locale,
    handle,
    viewerHandle,
    profileHandle,
    incomplete,
    profileIncomplete,
    isIncomplete,
    incompleteProfile,
    show,
    shouldShow,
    profile,
    viewerProfile,
  } = props

  const resolvedProfile = profile ?? viewerProfile
  const resolvedHandle = handle ?? viewerHandle ?? profileHandle ?? resolvedProfile?.handle ?? ""

  const boolCandidate =
    incomplete ?? profileIncomplete ?? isIncomplete ?? incompleteProfile ?? show ?? shouldShow
  const shouldRender =
    typeof boolCandidate === "boolean" ? boolCandidate : profileIncompleteOf(resolvedProfile)

  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed())

  if (!shouldRender || dismissed) return null

  const onDismiss = () => {
    try {
      for (const key of DISMISS_KEYS) window.sessionStorage.setItem(key, "1")
    } catch {
      // ignore storage errors
    }
    setDismissed(true)
  }

  return (
    <section className="card" data-testid="onboarding-card">
      <div className="card-body">
        <p className="card-kicker">{t(locale, "onboard.title")}</p>
        <p className="mt-2 text-sm text-muted">{t(locale, "onboard.body")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="btn btn-primary btn-sm" href={`/u/${resolvedHandle}?edit=1`}>
            {t(locale, "onboard.cta")}
          </Link>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onDismiss}>
            {t(locale, "onboard.dismiss")}
          </button>
        </div>
      </div>
    </section>
  )
}

export default OnboardingCard
