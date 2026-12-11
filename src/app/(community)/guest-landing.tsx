import Link from "next/link"
import { PageGlow } from "@/app/page-glow"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

export type GuestLandingProps = { locale: Locale }

export function GuestLanding({ locale }: GuestLandingProps) {
  return (
    <main className="page relative">
      <PageGlow />
      <div className="relative z-10 mx-auto max-w-2xl">
        <header className="mb-6">
          <p className="eyebrow">
            <Icon name="sparkles" size={12} />
            {t(locale, "landing.eyebrow")}
          </p>
          <h1 className="display-2 mt-2">{t(locale, "landing.title")}</h1>
          <p className="lede mt-2 text-sm">{t(locale, "landing.description")}</p>
        </header>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card">
            <div className="card-body">
              <p className="card-kicker">{t(locale, "landing.featureFollowTitle")}</p>
              <p className="mt-2 text-sm text-muted">{t(locale, "landing.featureFollowBody")}</p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <p className="card-kicker">{t(locale, "landing.featureShareTitle")}</p>
              <p className="mt-2 text-sm text-muted">{t(locale, "landing.featureShareBody")}</p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <p className="card-kicker">{t(locale, "landing.featureStoreTitle")}</p>
              <p className="mt-2 text-sm text-muted">{t(locale, "landing.featureStoreBody")}</p>
              <Link className="btn btn-ghost btn-sm mt-3 inline-flex" href="/top-up">
                {t(locale, "landing.featureStoreCta")}
              </Link>
            </div>
          </div>
        </div>

        <div className="card mt-6">
          <div className="card-body flex flex-wrap gap-3">
            <Link className="btn btn-primary" href="/account/login?next=/">
              {t(locale, "landing.signIn")}
            </Link>
            <Link className="btn btn-ghost" href="/account/register">
              {t(locale, "landing.register")}
            </Link>
            <Link className="btn btn-ghost" href="/top-up">
              {t(locale, "landing.browseShop")}
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

export default GuestLanding
