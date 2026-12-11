/**
 * Public following list for /u/[handle]. Unknown/hidden profile resolves to
 * notFound() when the graph endpoint returns 404.
 */
import Link from "next/link"
import { notFound } from "next/navigation"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import { PageGlow } from "@/app/page-glow"
import { Icon } from "@/app/icons"
import { getLocale } from "@/i18n/server"
import { t } from "@/i18n/dictionary"
import { UserRow } from "./user-row"
export const dynamic = "force-dynamic"

type PublicProfileRef = { handle: string; displayName: string }

export default async function Page({
  params,
}: {
  params: Promise<{ handle: string }>
}) {
  const { handle } = await params
  const locale = await getLocale()
  const api = await serverApi()

  const following = await api
    .get<PublicProfileRef[]>(`/api/graph/following?handle=${encodeURIComponent(handle)}`)
    .catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound()
      throw error
    })

  return (
    <main className="page relative">
      <PageGlow />
      <div className="relative z-10 mx-auto max-w-2xl">
        <header className="mb-6">
          <p className="eyebrow">
            <Icon name="user" size={12} />
            <Link className="hover:text-ember" href={`/u/${handle}`}>
              @{handle}
            </Link>
          </p>
          <h1 className="display-2 mt-2">{t(locale, "profile.following")}</h1>
        </header>

        <section className="card">
          <div className="card-body">
            {following.length === 0 ? (
              <p className="text-sm text-muted">{t(locale, "profile.notFollowingAnyone")}</p>
            ) : (
              <ul className="space-y-3">
                {following.map((entry) => (
                  <UserRow key={entry.handle} handle={entry.handle} displayName={entry.displayName} />
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
