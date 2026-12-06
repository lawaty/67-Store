/**
 * Thin route shell for the independent 4FuN world client. All data is fetched
 * from the public API by the client module; no server service is imported.
 */
import type { Viewport } from "next"
import { getLocale } from "@/i18n/server"
import { WorldClientApp } from "@/world-client"

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" }

export default async function WorldPage() {
  const locale = await getLocale()
  return (
    <main className="world-page">
      <WorldClientApp locale={locale} />
    </main>
  )
}
