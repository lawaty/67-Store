import { getLocale } from "@/i18n/server"
import { FrontFeed } from "./_components/front-feed"

export default async function PrototypePage() {
  const locale = await getLocale()
  return <FrontFeed locale={locale} />
}
