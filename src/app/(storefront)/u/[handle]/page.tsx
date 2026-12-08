/**
 * Public profile page at /u/[handle]. Shows a visible social profile; hidden or
 * unknown handles resolve to notFound().
 */
import { notFound } from "next/navigation"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import type { ProfileDto } from "@/api/contracts/profiles"
import { Avatar } from "@/app/avatar"
import { Icon } from "@/app/icons"
import { PageGlow } from "../../page-glow"

export const dynamic = "force-dynamic"

export default async function Page({
  params,
}: {
  params: Promise<{ handle: string }>
}) {
  const { handle } = await params
  const profile = await (await serverApi())
    .get<ProfileDto>(`/api/profiles/${encodeURIComponent(handle)}`)
    .catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound()
      throw error
    })

  return (
    <main className="page relative">
      <PageGlow />
      <div className="relative z-10 mx-auto max-w-2xl">
        <section className="card">
          <div className="card-body">
            <div className="flex items-start gap-4">
              {profile.avatarUrl ? (
                <Avatar name={profile.displayName} avatar={profile.avatarUrl} size="xl" />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="eyebrow">
                  <Icon name="user" size={12} />
                  Profile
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
          </div>
        </section>
      </div>
    </main>
  )
}
