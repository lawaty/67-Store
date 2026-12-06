"use client"
import { useEffect, useState } from "react"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { cooldownState } from "./world/cooldown-state"
import { requestDash } from "./world/touch-input"

function percent(remaining: number, total: number): number {
  if (total <= 0) return 0
  return Math.max(0, Math.min(100, (remaining / total) * 100))
}

export function SkillBar({ locale }: { locale: Locale }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 90)
    return () => clearInterval(timer)
  }, [])
  const attackPct = percent(cooldownState.attackRemaining, cooldownState.attackTotal)
  const dashPct = percent(cooldownState.dashRemaining, cooldownState.dashTotal)
  return (
    <div className="fun-skillbar" aria-label={t(locale, "home.city.skills")}>
      <button type="button" className={`fun-skill ${attackPct > 0 ? "is-cooling" : ""}`} onPointerDown={() => window.dispatchEvent(new Event("fun-attack"))} aria-label={t(locale, "home.city.skillAttack")} title={t(locale, "home.city.skillAttack")}>
        <Icon name="flame" size={16} />
        <i style={{ height: `${attackPct}%` }} />
      </button>
      <button type="button" className={`fun-skill ${dashPct > 0 ? "is-cooling" : ""}`} onPointerDown={() => requestDash()} aria-label={t(locale, "home.city.skillDash")} title={t(locale, "home.city.skillDash")}>
        <Icon name="bolt" size={16} />
        <i style={{ height: `${dashPct}%` }} />
      </button>
    </div>
  )
}
