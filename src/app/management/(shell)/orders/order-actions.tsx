import type { AdminOrderRowDto } from "@/api/contracts"
import { SubmitButton } from "@/app/submit-button"
import { applyOrderAction } from "./actions"

type ActionName = "confirm-payment" | "expire" | "fulfil" | "sync" | "refund"

const ACTION_LABELS: Record<ActionName, string> = {
  "confirm-payment": "تأكيد الدفع",
  expire: "تحديد كمنتهي",
  fulfil: "تنفيذ الطلب",
  sync: "مزامنة الحالة",
  refund: "استرداد",
}

function actionsFor(status: AdminOrderRowDto["status"], source: AdminOrderRowDto["source"]): ActionName[] {
  switch (status) {
    case "AWAITING_PAYMENT":
      return source === "MANUAL" ? ["confirm-payment", "expire"] : ["expire"]
    case "PAID":
      return ["fulfil"]
    case "FULFILLING":
      return ["sync"]
    case "FAILED":
      return ["refund"]
    default:
      return []
  }
}

export function OrderActions({
  id,
  status,
  source,
}: {
  id: string
  status: AdminOrderRowDto["status"]
  source: AdminOrderRowDto["source"]
}) {
  const actions = actionsFor(status, source)
  if (actions.length === 0) {
    return <span className="text-sm text-muted">—</span>
  }

  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => (
        <form key={action} action={applyOrderAction}>
          <input type="hidden" name="orderId" value={id} />
          <input type="hidden" name="action" value={action} />
          <SubmitButton
            className={action === "refund" ? "btn btn-ghost text-sm px-3 py-1.5" : "btn btn-primary text-sm px-3 py-1.5"}
          >
            {ACTION_LABELS[action]}
          </SubmitButton>
        </form>
      ))}
    </div>
  )
}
