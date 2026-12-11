import { getLocale } from "@/i18n/server"
import { CommunityView } from "../../_components/community-view"

export default async function PrototypeCommunityPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const locale = await getLocale()
  return <CommunityView slug={slug} locale={locale} />
}
