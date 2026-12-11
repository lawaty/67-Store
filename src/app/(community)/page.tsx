/**
 * Community home route: the home is the community (signed-in feed, signed-out
 * guest landing).
 */
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import { getLocale } from "@/i18n/server"
import type { ProfileDto } from "@/api/contracts/profiles"
import { Feed } from "./feed"
import type { ContentPostDto } from "@/app/post-card"
import { GuestLanding } from "./guest-landing"

export const dynamic = "force-dynamic"

type FeedScope = "following" | "all"

type FeedDto = { posts: ContentPostDto[] }

function normalizeScope(value: string | undefined): FeedScope {
  return value === "all" ? "all" : "following"
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>
}) {
  const { scope: rawScope } = await searchParams
  const scope = normalizeScope(rawScope)
  const locale = await getLocale()

  let feed: FeedDto
  try {
    feed = await (await serverApi()).get<FeedDto>(`/api/content/feed?scope=${scope}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return <GuestLanding locale={locale} />
    }
    throw error
  }

  let viewerHandle: string | null = null
  let profileIncomplete = false
  try {
    const profile = await (await serverApi()).get<ProfileDto>("/api/profile")
    viewerHandle = profile.handle
    profileIncomplete =
      profile.displayName === profile.handle ||
      !profile.bio ||
      !profile.interests ||
      profile.interests.length === 0
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) {
      // ignore profile fetch failures; feed still renders
    }
  }

  return (
    <Feed
      locale={locale}
      scope={scope}
      posts={feed.posts}
      viewerHandle={viewerHandle}
      profileIncomplete={profileIncomplete}
    />
  )
}
