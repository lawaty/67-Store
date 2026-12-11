"use client"

import { ProtoProvider, useProto } from "../_lib/state"
import { ProtoHeader } from "./proto-header"
import { LeftRail } from "./left-rail"
import { RightRail } from "./right-rail"
import { BottomNav } from "./bottom-nav"
import { Composer } from "./composer"
import type { Locale } from "@/i18n/locale"

function ShellFrame({
  locale,
  children,
}: {
  locale: Locale
  children?: React.ReactNode
}) {
  const { isGuest } = useProto()
  return (
    <div className="proto-shell min-h-screen bg-proto-bg text-proto-ink">
      <ProtoHeader locale={locale} />
      {isGuest ? (
        <div className="shell py-6">{children}</div>
      ) : (
        <div className="shell flex gap-6 py-6">
          <LeftRail locale={locale} />
          <main className="min-w-0 flex-1 pb-24 lg:pb-6">{children}</main>
          <RightRail locale={locale} />
        </div>
      )}
      <BottomNav locale={locale} />
      <Composer locale={locale} />
    </div>
  )
}

export function ProtoShell({
  locale,
  children,
}: {
  locale: Locale
  children?: React.ReactNode
}) {
  return (
    <ProtoProvider locale={locale}>
      <ShellFrame locale={locale}>{children}</ShellFrame>
    </ProtoProvider>
  )
}

export default ProtoShell
