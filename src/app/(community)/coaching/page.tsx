/**
 * Coaching hub: explains the planned coaching surface (verified experts,
 * lessons/content, enquiries) and links to the AI Coach and Experts sub-pages.
 * Honest/Planned only — no invented data and no fake chat.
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
    title: t(locale, "coaching.meta.title"),
    description: t(locale, "coaching.meta.description"),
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
            {t(locale, "coaching.eyebrow")}
          </p>
          <h1 className="display-2 mt-2">{t(locale, "coaching.title")}</h1>
          <p className="lede mt-2 text-sm">{t(locale, "coaching.lede")}</p>
        </header>

        <div className="card mb-6">
          <div className="card-body flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">
              {t(locale, "coaching.status.label")}
            </span>
            <span className="chip">
              {t(locale, "coaching.status.planned")}
            </span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <section className="card">
            <div className="card-body">
              <div className="flex items-center gap-2">
                <Icon name="users" size={16} />
                <p className="card-kicker">{t(locale, "coaching.hub.experts.title")}</p>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t(locale, "coaching.hub.experts.body")}</p>
            </div>
          </section>
          <section className="card">
            <div className="card-body">
              <div className="flex items-center gap-2">
                <Icon name="sparkles" size={16} />
                <p className="card-kicker">{t(locale, "coaching.hub.lessons.title")}</p>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t(locale, "coaching.hub.lessons.body")}</p>
            </div>
          </section>
          <section className="card">
            <div className="card-body">
              <div className="flex items-center gap-2">
                <Icon name="chat" size={16} />
                <p className="card-kicker">{t(locale, "coaching.hub.enquiries.title")}</p>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t(locale, "coaching.hub.enquiries.body")}</p>
            </div>
          </section>
        </div>

        <section className="card mt-6">
          <div className="card-body">
            <p className="card-kicker">{t(locale, "coaching.hub.links.title")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link className="btn btn-primary" href="/coaching/experts">
                <Icon name="user" size={16} />
                {t(locale, "coaching.hub.links.experts")}
              </Link>
              <Link className="btn btn-ghost" href="/coaching/ai-coach">
                <Icon name="sparkles" size={16} />
                {t(locale, "coaching.hub.links.aiCoach")}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
