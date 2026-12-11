import { getLocale } from "@/i18n/server"
import { ExploreView } from "../_components/explore-view"

export default async function PrototypeExplorePage() {
  const locale = await getLocale()
  return <ExploreView locale={locale} />
}
