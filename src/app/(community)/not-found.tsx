/**
 * Community 404 boundary: rendered when `notFound()` is thrown inside the
 * community route group (e.g. unknown profile or post). Keeps the community
 * skin and offers a clear way back to the feed/home.
 */
import Link from "next/link"
import { getLocale } from "@/i18n/server"
import { t } from "@/i18n/dictionary"

export default async function CommunityNotFound() {
  const locale = await getLocale()

  return (
    <div className="community-skin">
      <main className="page">
        <div className="mx-auto max-w-md text-center">
          <p className="eyebrow">{t(locale, "postDetail.notFound")}</p>
          <h1 className="display-2 mt-2">404</h1>
          <div className="mt-6">
            <Link href="/" className="btn btn-primary">
              {t(locale, "nav.home")}
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
