/**
 * /management/achievements route: renders the admin achievement list with
 * inline create, edit and delete controls.
 */

import { adminGet } from "@/frontend/admin"
import type { AdminAchievementDto } from "@/api/contracts"
import { Icon } from "@/app/icons"
import { FormModal } from "@/app/form-modal"
import { AchievementForm } from "./achievement-form"
import { AchievementListTable } from "./achievement-list-table"

export const dynamic = "force-dynamic"

export default async function AchievementsPage() {
  const rows = await adminGet<AdminAchievementDto[]>("/api/admin/achievements")

  return (
    <main>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow"><Icon name="star" size={12} />الولاء</p>
          <h1 className="display-2 mt-3">الإنجازات</h1>
          <p className="lede mt-2 text-sm">
            إنجازات تُمنح عند بلوغ عدد الطلبات المحدد لكل نوع.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="hud-chip"><Icon name="star" size={12} />{rows.length} إنجاز</span>
          <FormModal triggerLabel="إنجاز جديد" title="إنجاز جديد">
            {(close) => (
              <div className="mt-4 max-w-xl">
                <AchievementForm onSaved={close} />
              </div>
            )}
          </FormModal>
        </div>
      </header>

      <section className="mt-6">
        <h2 className="text-base font-bold text-ink">الإنجازات الحالية</h2>

        <AchievementListTable achievements={rows} />
      </section>
    </main>
  )
}
