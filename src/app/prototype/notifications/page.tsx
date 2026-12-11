import { getLocale } from "@/i18n/server"
import { NotificationsList } from "../_components/notifications-list"

export default async function PrototypeNotificationsPage() {
  const locale = await getLocale()
  return <NotificationsList locale={locale} />
}
