import Link from "next/link"
import { Avatar } from "@/app/avatar"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

type Viewer = {
  handle: string
  displayName: string
  avatarUrl?: string | null
}

type Counts = {
  followers?: number
  following?: number
} | null

type Props = {
  locale: Locale
  viewer: Viewer | null
  counts?: Counts
}

export function RightRail({ locale, viewer, counts = null }: Props) {
  if (viewer) {
    return (
      <aside className="flex flex-col gap-4">
        <div className="rail-card">
          <p className="eyebrow">{t(locale, "rail.you")}</p>
          <div className="mt-3 flex items-center gap-3">
            <Avatar name={viewer.displayName} avatar={viewer.avatarUrl ?? null} size="md" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{viewer.displayName}</p>
              <p className="truncate text-sm text-muted" dir="ltr">
                @{viewer.handle}
              </p>
            </div>
          </div>
          {counts && (counts.followers !== undefined || counts.following !== undefined) ? (
            <div className="mt-3 flex gap-4 text-sm">
              {counts.followers !== undefined ? (
                <Link href={`/u/${viewer.handle}/followers`} className="text-muted hover:text-ink">
                  <span className="font-semibold text-ink num">{counts.followers}</span>{" "}
                  {t(locale, "rail.followers")}
                </Link>
              ) : null}
              {counts.following !== undefined ? (
                <Link href={`/u/${viewer.handle}/following`} className="text-muted hover:text-ink">
                  <span className="font-semibold text-ink num">{counts.following}</span>{" "}
                  {t(locale, "rail.following")}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="rail-card border-ember/40">
          <p className="eyebrow text-ember">{t(locale, "rail.storeTitle")}</p>
          <p className="mt-2 text-sm text-muted">{t(locale, "rail.storeBody")}</p>
          <Link href="/top-up" className="btn btn-gold mt-3 inline-flex">
            {t(locale, "rail.storeCta")}
          </Link>
        </div>

        <div className="rail-card">
          <div className="flex items-center justify-between gap-2">
            <p className="eyebrow">{t(locale, "rail.coachingTitle")}</p>
            <span className="chip">{t(locale, "rail.coachingPlanned")}</span>
          </div>
          <Link href="/coaching" className="btn mt-3 inline-flex w-full justify-center">
            {t(locale, "rail.coachingTitle")}
          </Link>
        </div>
      </aside>
    )
  }

  return (
    <aside className="flex flex-col gap-4">
      <div className="rail-card">
        <p className="eyebrow">{t(locale, "rail.signInTitle")}</p>
        <p className="mt-2 text-sm text-muted">{t(locale, "rail.signInBody")}</p>
        <Link href="/account/login" className="btn btn-gold mt-3 inline-flex">
          {t(locale, "nav.signIn")}
        </Link>
      </div>

      <div className="rail-card">
        <p className="eyebrow">{t(locale, "rail.aboutTitle")}</p>
        <p className="mt-2 text-sm text-muted">{t(locale, "rail.aboutBody")}</p>
      </div>
    </aside>
  )
}
