/**
 * Admin users list page that fetches paginated client accounts and renders per-user wallet adjustment forms.
 */
import { adminGet } from "@/frontend/admin"
import type { AdminUserPageDto } from "@/api/contracts"
import { Icon } from "@/app/icons"
import { UserListTable } from "./user-list-table"

export const dynamic = "force-dynamic"

function mapError(code: string) {
  switch (code) {
    case "insufficient":
      return "الرصيد ما يكفي."
    case "amount":
      return "عدد العملات مش صالح."
    case "reason":
      return "اكتب السبب."
    case "account":
      return "الحساب ما موجود."
    case "invalid":
      return "البيانات المدخلة مش صالحة."
    default:
      return "حصل خطأ أثناء تعديل الرصيد."
  }
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; ok?: string; error?: string }>
}) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page || "1") || 1)
  const { rows, total, skip } = await adminGet<AdminUserPageDto>(
    `/api/admin/users${page > 1 ? `?page=${page}` : ""}`,
  )

  const buildUrl = (target: number) =>
    target > 1 ? `/management/users?page=${target}` : "/management/users"

  return (
    <main dir="rtl">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow"><Icon name="users" size={12} />الإدارة</p>
          <h1 className="display-2 mt-2">المستخدمين</h1>
        </div>
        <span className="hud-chip"><Icon name="users" size={12} />{total} مستخدم</span>
      </header>

      {params.ok === "1" ? <p className="notice mt-4">تم تعديل الرصيد بنجاح.</p> : null}
      {params.error ? <p className="alert mt-4">{mapError(params.error)}</p> : null}

      {rows.length === 0 ? (
        <p className="empty mt-4">مفيش حسابات بعد.</p>
      ) : (
        <UserListTable rows={rows} />
      )}

      <div className="mt-5 flex items-center justify-between gap-3">
        <div>
          {page > 1 ? <a className="btn btn-ghost" href={buildUrl(page - 1)}>السابق</a> : null}
        </div>
        <span className="hud-chip">صفحة {page}</span>
        <div>
          {skip + rows.length < total ? <a className="btn btn-ghost" href={buildUrl(page + 1)}>التالي</a> : null}
        </div>
      </div>
    </main>
  )
}
