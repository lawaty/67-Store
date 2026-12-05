"use client"

import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import type { AdminAchievementDto } from "@/api/contracts"
import { ACHIEVEMENT_TYPE_LABELS, ACHIEVEMENT_TYPES } from "@/shared/achievement"
import { FormModal } from "@/app/form-modal"
import { AchievementForm } from "./achievement-form"
import { AchievementDelete } from "./achievement-delete"

const columns: readonly DataTableColumn<AdminAchievementDto>[] = [
  {
    key: "title",
    header: "العنوان",
    sortValue: (row) => row.title,
    render: (row) => (
      <>
        <span className="font-bold text-ink">{row.title}</span>
        {row.description ? (
          <p className="mt-1 text-xs text-muted">{row.description}</p>
        ) : null}
      </>
    ),
  },
  {
    key: "type",
    header: "النوع",
    render: (row) => ACHIEVEMENT_TYPE_LABELS[row.type],
  },
  {
    key: "target",
    header: "الهدف",
    sortValue: (row) => row.target,
    render: (row) => <span className="num">{row.target}</span>,
  },
  {
    key: "sortOrder",
    header: "الترتيب",
    sortValue: (row) => row.sortOrder,
    render: (row) => <span className="num">{row.sortOrder}</span>,
  },
  {
    key: "status",
    header: "الحالة",
    render: (row) => (
      <span className={row.active ? "badge badge-paid" : "badge badge-expired"}>
        {row.active ? "مفعّل" : "معطّل"}
      </span>
    ),
  },
  {
    key: "actions",
    header: "",
    render: (row) => (
      <div className="flex flex-wrap items-center gap-2">
        <FormModal
          triggerLabel="تعديل"
          title="تعديل الإنجاز"
          triggerClassName="btn btn-ghost btn-sm"
        >
          {(close) => (
            <div className="mt-3">
              <AchievementForm initial={row} onSaved={close} />
            </div>
          )}
        </FormModal>
        <AchievementDelete id={row.id} />
      </div>
    ),
  },
]

const filters: readonly DataTableFilter<AdminAchievementDto>[] = [
  {
    id: "type",
    label: "النوع",
    options: ACHIEVEMENT_TYPES.map((type) => ({
      value: type,
      label: ACHIEVEMENT_TYPE_LABELS[type],
    })),
    predicate: (row, value) => row.type === value,
  },
  {
    id: "status",
    label: "الحالة",
    options: [
      { value: "active", label: "مفعّل" },
      { value: "inactive", label: "معطّل" },
    ],
    predicate: (row, value) => (value === "active" ? row.active : !row.active),
  },
]

export function AchievementListTable({
  achievements,
  rows,
}: {
  achievements?: readonly AdminAchievementDto[]
  rows?: readonly AdminAchievementDto[]
}) {
  const data = achievements ?? rows ?? []
  return (
    <DataTable
      className="mt-4"
      columns={columns}
      rows={data}
      getRowKey={(row) => row.id}
      searchValue={(row) => row.title}
      filters={filters}
      initialSort={{ key: "title", dir: "asc" }}
      emptyMessage="لا توجد إنجازات بعد"
      renderCard={(row) => (
        <article className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-bold text-ink">{row.title}</p>
              {row.description ? (
                <p className="mt-1 text-xs text-muted">{row.description}</p>
              ) : null}
            </div>
            <span className={row.active ? "badge badge-paid" : "badge badge-expired"}>
              {row.active ? "مفعّل" : "معطّل"}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-line bg-raised/50 p-2.5">
              <p className="card-kicker">النوع</p>
              <p className="mt-1 text-sm font-bold text-ink">{ACHIEVEMENT_TYPE_LABELS[row.type]}</p>
            </div>
            <div className="rounded-xl border border-line bg-raised/50 p-2.5">
              <p className="card-kicker">الهدف</p>
              <p className="num mt-1 font-bold text-ink">{row.target}</p>
            </div>
            <div className="rounded-xl border border-line bg-raised/50 p-2.5">
              <p className="card-kicker">الترتيب</p>
              <p className="num mt-1 font-bold text-ink">{row.sortOrder}</p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <FormModal
              triggerLabel="تعديل"
              title="تعديل الإنجاز"
              triggerClassName="btn btn-ghost btn-sm"
            >
              {(close) => (
                <div className="mt-3">
                  <AchievementForm initial={row} onSaved={close} />
                </div>
              )}
            </FormModal>
            <AchievementDelete id={row.id} />
          </div>
        </article>
      )}
    />
  )
}
