import type { CostChangeDto } from "@/api/contracts"
import { formatPercent, formatMilliUsdCount } from "@/frontend/format"

type CostChangeChipProps = {
  change: CostChangeDto | null
}

export function changeValueOf(change: CostChangeDto | null): number | null {
  if (change === null) return null
  if (change.basis === "raw") return change.deltaValue
  return change.deltaValue !== null ? change.deltaValue * 10 : null
}

const RAW_TITLE =
  "التغيّر المطلق مقارنة بالعيّنة السابقة بالملي دولار على أساس التكلفة الخام من المزوّد (1 سنت = 10 ملي دولار)"
const ROUNDED_TITLE =
  "التغيّر المطلق مقارنة بالعيّنة السابقة بالملي دولار على أساس السنتات المقرّبة (1 سنت = 10 ملي دولار؛ لا تتوفر تكلفة خام للعيّنتين)"
const NO_PREVIOUS_TITLE = "لا توجد عيّنة سابقة للمقارنة"

export function CostChangeChip({ change }: CostChangeChipProps) {
  if (change === null) {
    return (
      <span className="text-sm text-muted" title={NO_PREVIOUS_TITLE}>
        —
      </span>
    )
  }

  const title = change.basis === "raw" ? RAW_TITLE : ROUNDED_TITLE
  const deltaValue =
    change.basis === "raw"
      ? change.deltaValue
      : change.deltaValue !== null
        ? change.deltaValue * 10
        : null

  if (deltaValue === null) {
    return (
      <span className="num text-sm whitespace-nowrap" dir="ltr" title={title}>
        {formatPercent(Math.abs(change.percent))}
      </span>
    )
  }

  const arrow = deltaValue > 0 ? "▲ " : deltaValue < 0 ? "▼ " : ""

  return (
    <span className="num text-sm whitespace-nowrap" dir="ltr" title={title}>
      {`${arrow}${formatMilliUsdCount(Math.abs(deltaValue))} (${formatPercent(Math.abs(change.percent))})`}
    </span>
  )
}
