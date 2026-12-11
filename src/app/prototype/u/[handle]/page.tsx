import { getLocale } from "@/i18n/server"
import { ProfileView } from "../../_components/profile-view"

export default async function PrototypeProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>
}) {
  const { handle } = await params
  const locale = await getLocale()
  return <ProfileView handle={handle} locale={locale} />
}
