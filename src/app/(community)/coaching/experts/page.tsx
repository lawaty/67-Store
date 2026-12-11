/**
 * Experts & verification page: explains the planned expert verification concept
 * (proposal → manual review → verified expert) and the publishing gate for
 * lessons/content. Honest/Planned only — no invented data.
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
    title: t(locale, "coaching.experts.meta.title"),
    description: t(locale, "coaching.experts.meta.description"),
  }
}

export default async function Page() {
  const locale = await getLocale()

  return (
    <main className="page relative">
      <PageGlow />
      <div className="relative z-10 mx-auto max-w-3xl">
        <header className="mb-6">
          <p className="eyebrow">
            <Icon name="sparkles" size={12} />
            {t(locale, "coaching.experts.eyebrow")}
          </p>
          <h1 className="display-2 mt-2">{t(locale, "coaching.experts.title")}</h1>
          <p className="lede mt-2 text-sm">{t(locale, "coaching.experts.lede")}</p>
        </header>

        <div className="card mb-6">
          <div className="card-body flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">
              {t(locale, "coaching.experts.status.label")}
            </span>
            <span className="chip">
              {t(locale, "coaching.experts.status.planned")}
            </span>
          </div>
        </div>

        <section className="card">
          <div className="card-body">
            <p className="card-kicker">{t(locale, "coaching.experts.how.title")}</p>
          <ol className="timeline mt-4">
            <li className="timeline-step before:hidden">
              <span className="absolute start-[15px] top-8 bottom-0 w-px origin-top bg-line motion-safe:animate-timeline-fill" aria-hidden="true" />
              <span className="timeline-dot">{1}</span>
              <div className="timeline-body">
                <p className="text-sm font-semibold text-ink">{t(locale, "coaching.experts.how.step1.title")}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{t(locale, "coaching.experts.how.step1.body")}</p>
              </div>
            </li>
            <li className="timeline-step before:hidden">
              <span className="absolute start-[15px] top-8 bottom-0 w-px origin-top bg-line motion-safe:animate-timeline-fill" aria-hidden="true" />
              <span className="timeline-dot">{2}</span>
              <div className="timeline-body">
                <p className="text-sm font-semibold text-ink">{t(locale, "coaching.experts.how.step2.title")}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{t(locale, "coaching.experts.how.step2.body")}</p>
              </div>
            </li>
            <li className="timeline-step before:hidden last:pb-0">
              <span className="timeline-dot">{3}</span>
              <div className="timeline-body">
                <p className="text-sm font-semibold text-ink">{t(locale, "coaching.experts.how.step3.title")}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{t(locale, "coaching.experts.how.step3.body")}</p>
              </div>
            </li>
          </ol>
          </div>
        </section>

        <section className="card mt-6">
          <div className="card-body">
            <p className="card-kicker">{t(locale, "coaching.experts.publishing.title")}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t(locale, "coaching.experts.publishing.body")}</p>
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
