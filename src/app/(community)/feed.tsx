import Link from "next/link"
import { PageGlow } from "@/app/page-glow"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { PostComposer } from "./post-composer"
import { PostCard } from "@/app/post-card"
import type { ContentPostDto } from "@/app/post-card"
import { OnboardingCard } from "./onboarding-card"
import { StoreCard } from "./store-card"
import { MobileCompose } from "./mobile-compose"

export type FeedScope = "following" | "all"

export type FeedProps = {
  locale: Locale
  scope: FeedScope
  posts: ContentPostDto[]
  viewerHandle?: string | null
  profileIncomplete?: boolean
}

export function Feed({ locale, scope, posts, viewerHandle, profileIncomplete }: FeedProps) {
  return (
    <main className="page relative">
      <PageGlow />
      <div className="relative z-10 mx-auto max-w-2xl">
        <header className="mb-6">
          <p className="eyebrow">
            <Icon name="sparkles" size={12} />
            {t(locale, "feed.kicker")}
          </p>
          <h1 className="display-2 mt-2">{t(locale, "feed.title")}</h1>
          <p className="lede mt-2 text-sm">{t(locale, "feed.subtitle")}</p>
        </header>

        <OnboardingCard locale={locale} handle={viewerHandle ?? ""} incomplete={!!profileIncomplete} />

        <StoreCard locale={locale} />

        <PostComposer id="compose" locale={locale} />

        <nav className="segmented segmented-2 mt-6" aria-label="Feed scope">
          <Link
            className="segment"
            href="/?scope=following"
            aria-current={scope === "following" ? "page" : undefined}
          >
            {t(locale, "feed.scopeFollowing")}
          </Link>
          <Link
            className="segment"
            href="/?scope=all"
            aria-current={scope === "all" ? "page" : undefined}
          >
            {t(locale, "feed.scopeAll")}
          </Link>
        </nav>

        {posts.length === 0 ? (
          <>
            <p className="empty mt-6">
              {scope === "following"
                ? t(locale, "feed.emptyFollowingTitle")
                : t(locale, "feed.emptyAllTitle")}
            </p>
            {scope === "following" && (
              <p className="empty-hint mt-2 text-sm text-muted">
                {t(locale, "feed.emptyFollowingHint")}
              </p>
            )}
          </>
        ) : (
          <ul className="mt-6 space-y-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} locale={locale} />
            ))}
          </ul>
        )}
      </div>

      <MobileCompose locale={locale} />
    </main>
  )
}

export default Feed
