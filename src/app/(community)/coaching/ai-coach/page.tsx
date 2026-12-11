/**
 * AI Coach page: planned future surface. Honest status only — no fake chat,
 * no automated review, no commitments.
 */
import type { Metadata } from "next"
import Link from "next/link"
import { PageGlow } from "@/app/page-glow"
import { Icon } from "@/app/icons"
import { getLocale } from "@/i18n/server"
import { t } from "@/i18n/dictionary"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  return {
    title: t(locale, "coaching.ai.meta.title"),
    description: t(locale, "coaching.ai.meta.description"),
  }
}

export default async function Page() {
  const locale = await getLocale()

  return (
    <main className="page relative">
      <PageGlow />
      <div className="relative z-10 mx-auto max-w-2xl">
        <header className="mb-6">
          <p className="eyebrow">
            <Icon name="sparkles" size={12} />
            {t(locale, "coaching.ai.eyebrow")}
          </p>
          <h1 className="display-2 mt-2">{t(locale, "coaching.ai.title")}</h1>
          <p className="lede mt-2 text-sm">{t(locale, "coaching.ai.lede")}</p>
        </header>

        <div className="card mb-6">
          <div className="card-body flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">
              {t(locale, "coaching.ai.status.label")}
            </span>
            <span className="chip">
              {t(locale, "coaching.ai.status.planned")}
            </span>
          </div>
        </div>

        <section className="card">
          <div className="card-body">
            <p className="card-kicker">{t(locale, "coaching.ai.note.title")}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t(locale, "coaching.ai.note.body")}</p>
            <div className="mt-5">
              <Link className="btn btn-ghost btn-sm" href="/coaching">
                <span className="rtl:-scale-x-100">
                  <Icon name="chevron-left" size={15} />
                </span>
                {t(locale, "coaching.title")}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
