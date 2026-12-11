import { getLocale } from "@/i18n/server"
import { PostDetail } from "../../_components/post-detail"

export default async function PrototypePostPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const locale = await getLocale()
  return <PostDetail id={id} locale={locale} />
}
