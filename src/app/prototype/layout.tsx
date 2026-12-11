import type { ReactNode } from "react"
import { getLocale } from "@/i18n/server"
import { ProtoShell } from "./_components/proto-shell"

export const dynamic = "force-dynamic"

export const metadata = {
  robots: { index: false, follow: false },
}

export default async function PrototypeLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale()
  return <ProtoShell locale={locale}>{children}</ProtoShell>
}
