/**
 * Community layout shell: top bar + responsive 3-column grid for community routes.
 * Storefront routes keep their own (storefront) layout unchanged.
 */
import type { ReactNode } from "react"
import { NavigationProgress } from "@/app/navigation-progress"
import { getLocale } from "@/i18n/server"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import type { ProfileDto } from "@/api/contracts/profiles"
import { AppSidebar } from "./app-sidebar"
import { CommunityTopBar } from "./community-top-bar"
import { BottomNav } from "./bottom-nav"
import { RightRail } from "./right-rail"

export const dynamic = "force-dynamic"

type Viewer = {
  handle: string
  displayName: string
  avatarUrl: string | null
}

async function getViewerProfile(): Promise<ProfileDto | null> {
  try {
    return await (await serverApi()).get<ProfileDto>("/api/profile")
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    return null
  }
}

async function getUnreadCount(): Promise<number> {
  try {
    const data = await (await serverApi()).get<{ count?: number }>("/api/notifications/unread-count")
    return typeof data?.count === "number" ? data.count : 0
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return 0
    return 0
  }
}

async function getGraphCount(handle: string, kind: "followers" | "following"): Promise<number | undefined> {
  try {
    const list = await (await serverApi()).get<{ handle: string }[]>(
      `/api/graph/${kind}?handle=${encodeURIComponent(handle)}`,
    )
    return Array.isArray(list) ? list.length : undefined
  } catch {
    return undefined
  }
}

export default async function CommunityLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale()

  const viewerProfile = await getViewerProfile()
  const unread = await getUnreadCount()

  let viewer: Viewer | null = null
  let counts: { followers?: number; following?: number } | null = null

  if (viewerProfile) {
    viewer = {
      handle: viewerProfile.handle,
      displayName: viewerProfile.displayName,
      avatarUrl: viewerProfile.avatarUrl,
    }
    const [followers, following] = await Promise.all([
      getGraphCount(viewerProfile.handle, "followers"),
      getGraphCount(viewerProfile.handle, "following"),
    ])
    counts = { followers, following }
  }

  return (
    <>
      <NavigationProgress />
      <div className="community-skin min-h-screen">
        <div className="site-chrome">
          <CommunityTopBar locale={locale} viewer={viewer} unreadCount={unread} />
        </div>
        <div className="shell py-6 pb-28 lg:pb-20">
          <div className="grid gap-6 xl:grid-cols-[16rem_minmax(0,1fr)_18rem]">
            <div className="hidden xl:block sticky top-20 self-start">
              <AppSidebar locale={locale} viewerHandle={viewer?.handle ?? null} initialUnread={unread} />
            </div>
            <div className="min-w-0 max-w-2xl mx-auto w-full">{children}</div>
            <div className="hidden xl:block sticky top-20 self-start">
              <RightRail locale={locale} viewer={viewer} counts={counts} />
            </div>
          </div>
        </div>
        <div className="xl:hidden">
          <BottomNav locale={locale} viewerHandle={viewer?.handle ?? null} initialUnread={unread} />
        </div>
      </div>
    </>
  )
}
