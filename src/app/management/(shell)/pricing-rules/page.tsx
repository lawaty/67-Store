/**
 * /management/pricing-rules route: renders the admin global pricing rules editor.
 */

import { adminGet } from "@/frontend/admin"
import type { AdminSettingsDto, PricingRulesDto } from "@/api/contracts"
import { Icon } from "@/app/icons"
import { savePricingRules } from "../actions"
import { PricingRulesEditor } from "./pricing-rules-editor"

export const dynamic = "force-dynamic"

export default async function PricingRulesPage(props: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  const searchParams = await props.searchParams
  const [rules, settings] = await Promise.all([
    adminGet<PricingRulesDto>("/api/admin/pricing-rules?game=mlbb"),
    adminGet<AdminSettingsDto>("/api/admin/settings"),
  ])

  const levels = settings.vipLevels.map((level) => ({
    key: level.key,
    title: level.title,
    percent: level.percent,
  }))

  return (
    <main>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">
            <Icon name="settings" size={12} />
            المالية
          </p>
          <h1 className="display-2 mt-3">قواعد التسعير</h1>
          <p className="lede mt-2 text-sm">
            إدارة قاعدة التسعير الافتراضية وشرائح التكلفة لكل منتج.
          </p>
        </div>
      </header>

      {searchParams.ok === "pricing-rules" ? (
        <p className="notice notice-ok mt-4">تم حفظ قواعد التسعير.</p>
      ) : null}
      {searchParams.error === "pricing-rules" ? (
        <p className="notice notice-error mt-4">تعذّر حفظ قواعد التسعير. تحقّق من القيم وحاول مرة أخرى.</p>
      ) : null}

      <PricingRulesEditor initialRules={rules} levels={levels} onSave={savePricingRules} />
    </main>
  )
}
