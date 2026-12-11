/**
 * Public profile page at /u/[handle]. Shows a visible social profile, its wall
 * posts, and links to follower/following sub-pages; hidden or unknown handles
 * resolve to notFound().
 */
import Link from "next/link"
import { notFound } from "next/navigation"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import type { ProfileDto } from "@/api/contracts/profiles"
import { Avatar } from "@/app/avatar"
import { Icon } from "@/app/icons"
import { PageGlow } from "@/app/page-glow"
import { PostCard } from "@/app/post-card"
import type { ContentPostDto } from "@/app/post-card"
import { getLocale } from "@/i18n/server"
import { t } from "@/i18n/dictionary"
import { ProfileActions } from "./profile-actions"
import { EditProfileSheet } from "./edit-profile-sheet"

export const dynamic = "force-dynamic"

type PublicProfileRef = { handle: string; displayName: string }
type FeedDto = { posts: ContentPostDto[] }

async function getViewerProfile(): Promise<ProfileDto | null> {
  try {
    return await (await serverApi()).get<ProfileDto>("/api/profile")
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>
  searchParams?: Promise<{ edit?: string }>
}) {
  const { handle } = await params
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const editRequested = resolvedSearchParams?.edit === "1"
  const api = await serverApi()
  const locale = await getLocale()

  const profile = await api.get<ProfileDto>(`/api/profiles/${encodeURIComponent(handle)}`).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  })

  const [viewer, followers, following, wall] = await Promise.all([
    getViewerProfile(),
    api.get<PublicProfileRef[]>(`/api/graph/followers?handle=${encodeURIComponent(handle)}`),
    api.get<PublicProfileRef[]>(`/api/graph/following?handle=${encodeURIComponent(handle)}`),
    api.get<FeedDto>(`/api/profiles/${encodeURIComponent(handle)}/posts`).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound()
      throw error
    }),
  ])

  const isSelf = viewer?.handle === profile.handle
  const initiallyFollowing = viewer
    ? followers.some((entry) => entry.handle === viewer.handle)
    : false

  return (
    <main className="page relative">
      <PageGlow />
      <div className="relative z-10 mx-auto max-w-2xl">
        <section className="card">
          <div className="card-body">
            <div className="flex items-start gap-4">
              <Avatar name={profile.displayName} avatar={profile.avatarUrl} size="lg" />
              <div className="min-w-0 flex-1">
                  <p className="eyebrow">
                    <Icon name="user" size={12} />
                    {t(locale, "nav.profile")}
                  </p>
                <h1 className="display-2 mt-2 truncate">{profile.displayName}</h1>
                <p className="mt-1 text-sm font-semibold text-muted" dir="ltr">
                  @{profile.handle}
                </p>
              </div>
            </div>

            {profile.bio ? (
              <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-muted">{profile.bio}</p>
            ) : null}

            {profile.interests.length > 0 ? (
              <div className="mt-5">
                <p className="card-kicker">Interests</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {profile.interests.map((interest) => (
                    <span key={interest} className="hud-chip">
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-4 text-sm">
              <Link
                className="rounded-xl transition hover:text-ember"
                href={`/u/${profile.handle}/followers`}
              >
                <span className="font-semibold text-ink">{followers.length}</span>{" "}
                <span className="text-muted">{t(locale, "profile.stats.followers")}</span>
              </Link>
              <Link
                className="rounded-xl transition hover:text-ember"
                href={`/u/${profile.handle}/following`}
              >
                <span className="font-semibold text-ink">{following.length}</span>{" "}
                <span className="text-muted">{t(locale, "profile.stats.following")}</span>
              </Link>
              <span className="rounded-xl">
                <span className="font-semibold text-ink">{wall.posts.length}</span>{" "}
                <span className="text-muted">{t(locale, "profile.stats.posts")}</span>
              </span>
            </div>

            {isSelf ? (
              <EditProfileSheet profile={profile} locale={locale} defaultOpen={editRequested} />
            ) : (
              <ProfileActions
                targetHandle={profile.handle}
                isSelf={false}
                initiallyFollowing={initiallyFollowing}
                locale={locale}
              />
            )}
          </div>
        </section>

        <section className="mt-6">
          <h2 className="card-kicker">{t(locale, "profile.stats.posts")}</h2>
          {wall.posts.length === 0 ? (
            <p className="empty mt-3">{t(locale, "profile.noPosts")}</p>
          ) : (
            <ul className="mt-3 space-y-4">
              {wall.posts.map((post) => (
                <PostCard key={post.id} post={post} locale={locale} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
