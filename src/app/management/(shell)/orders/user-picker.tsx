"use client"
/**
 * Client picker for manual orders: searches users by email and stores clientId.
 */
import { useState } from "react"
import type { AdminUserPageDto, AdminUserRowDto } from "@/api/contracts"

export function UserPicker() {
  const [query, setQuery] = useState("")
  const [rows, setRows] = useState<readonly AdminUserRowDto[]>([])
  const [clientId, setClientId] = useState("")
  const [selectedEmail, setSelectedEmail] = useState("")
  const [searched, setSearched] = useState(false)

  async function search() {
    const q = query.trim()
    if (!q) {
      setRows([])
      setSearched(true)
      return
    }
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(q)}`)
    if (!res.ok) {
      setRows([])
      setSearched(true)
      return
    }
    const data = (await res.json()) as AdminUserPageDto
    setRows(data.rows)
    setSearched(true)
  }

  return (
    <div className="field">
      <input type="hidden" name="clientId" value={clientId} />
      <label htmlFor="manualClientSearch">العميل</label>
      <div className="flex gap-2">
        <input
          id="manualClientSearch"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث بالإيميل"
        />
        <button type="button" className="btn btn-ghost" onClick={() => void search()}>
          بحث
        </button>
      </div>
      {selectedEmail ? (
        <p className="hint mt-2">العميل المختار: <span dir="ltr">{selectedEmail}</span></p>
      ) : null}
      {rows.length > 0 ? (
        <div className="mt-2 stack">
          {rows.map((row) => (
            <button
              key={row.id}
              type="button"
              className={`btn btn-ghost justify-between ${clientId === row.clientId ? "border-ember/40" : ""}`}
              onClick={() => {
                setClientId(row.clientId)
                setSelectedEmail(row.email)
              }}
            >
              <span dir="ltr">{row.email}</span>
              <span className="num text-xs text-muted" dir="ltr">{row.clientId}</span>
            </button>
          ))}
        </div>
      ) : searched ? (
        <p className="hint mt-2">مفيش عملاء مطابقين.</p>
      ) : null}
    </div>
  )
}
