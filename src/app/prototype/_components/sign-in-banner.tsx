"use client"

import { useProto } from "../_lib/state"
import { pick, strings } from "../_lib/strings"
import type { Locale } from "@/i18n/locale"

export function SignInBanner({ locale }: { locale: Locale }) {
  const { isGuest, signIn } = useProto()
  if (!isGuest) return null

  return (
    <div className="rounded-2xl border border-proto-line bg-proto-surface p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-proto-ink">
            {pick(strings.feed.banner.title, locale)}
          </h2>
          <p className="text-sm text-proto-muted">
            {pick(strings.feed.banner.body, locale)}
          </p>
        </div>
        <button
          type="button"
          onClick={signIn}
          className="rounded-xl bg-proto-blue px-4 py-2 text-sm font-semibold text-white"
        >
          {pick(strings.feed.banner.cta, locale)}
        </button>
      </div>
    </div>
  )
}

export default SignInBanner
