"use client"

/**
 * Route error boundary for the community shell: reports the error and retries
 * rendering via the provided reset callback.
 */

import { useEffect, useState } from "react"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { isLocale } from "@/i18n/locale"

function readLocale(): Locale {
  if (typeof document === "undefined") return "ar"
  const match = document.cookie.match(/(?:^|; )locale=(ar|en)/)
  const value = match?.[1]
  return isLocale(value) ? value : "ar"
}

export default function CommunityError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const [locale] = useState<Locale>(() => readLocale())

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="community-skin" role="alert">
      <div className="flex min-h-[50vh] items-center justify-center px-4 py-12">
        <div className="card w-full max-w-md">
          <div className="card-body text-center">
            <h2 className="text-xl font-semibold">{t(locale, "common.error")}</h2>
            <div className="mt-6 flex justify-center">
              <button type="button" className="btn btn-primary" onClick={reset}>
                {t(locale, "common.retry")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
