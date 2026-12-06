"use client"
import { useState } from "react"
import type { ProfileDto } from "@/api/contracts"
import { Icon } from "@/app/icons"
import { usePlayerCheck } from "@/frontend/player-check"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

/** World-local identity form. It uses the shared player-check API wrapper. */
export function WorldPlayerFields({ locale, profiles }: { locale: Locale; profiles: readonly ProfileDto[] }) {
  const [selected, setSelected] = useState(profiles[0]?.id ?? "")
  const [userId, setUserId] = useState("")
  const [serverId, setServerId] = useState("")
  const check = usePlayerCheck("mlbb", userId, serverId)
  const current = profiles.find((profile) => profile.id === selected)

  return (
    <div className="fun-player-fields">
      {profiles.length > 0 ? (
        <label className="fun-dialogue-input">
          <span>{t(locale, "topup.profileLabel")}</span>
          <select name="profileId" value={selected} onChange={(event) => setSelected(event.target.value)}>
            <option value="">{t(locale, "topup.profileNew")}</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.playerName ?? `${profile.game.toUpperCase()} · ${profile.userId}/${profile.serverId}`}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {current ? (
        <div className="fun-player-current">
          <span>{current.playerName ?? `${current.userId} / ${current.serverId}`}</span>
          <small>{t(locale, "topup.verified")}</small>
        </div>
      ) : (
        <div className="fun-player-inputs">
          <label className="fun-dialogue-input">
            <span>{t(locale, "topup.playerIdLabel")}</span>
            <input name="userId" value={userId} onChange={(event) => setUserId(event.target.value)} inputMode="numeric" />
          </label>
          <label className="fun-dialogue-input">
            <span>{t(locale, "topup.zoneLabel")}</span>
            <input name="serverId" value={serverId} onChange={(event) => setServerId(event.target.value)} inputMode="numeric" />
          </label>
        </div>
      )}

      {!current && check.status !== "idle" ? (
        <p className={`fun-player-status is-${check.status}`} role="status">
          <Icon name={check.status === "valid" ? "check-circle" : "alert"} size={12} />
          {check.status === "checking"
            ? t(locale, "common.playerChecking")
            : check.status === "valid"
              ? `${t(locale, "topup.verified")}${check.name ? ` · ${check.name}` : ""}`
              : check.status === "invalid"
                ? t(locale, "account.profileInvalidPlayer")
                : t(locale, "account.profileVerifyFailed")}
        </p>
      ) : null}
    </div>
  )
}
