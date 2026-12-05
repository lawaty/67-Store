"use client"

import { useActionState, useEffect } from "react"
import { useFormStatus } from "react-dom"
import type { AccountIdentityDto } from "@/api/contracts/account"
import { Avatar } from "@/app/avatar"
import { FormModal } from "@/app/form-modal"
import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { AVATARS, findAvatar } from "@/shared/avatar"
import { updateIdentity, type IdentityFormState } from "./identity-actions"

function SaveButton({ locale }: { readonly locale: Locale }) {
  const { pending } = useFormStatus()
  return (
    <SubmitButton className="btn btn-primary" disabled={pending}>
      <Icon name="save" size={15} /> {t(locale, "account.saveProfile")}
    </SubmitButton>
  )
}

function IdentityForm({
  identity,
  locale,
  close,
}: {
  readonly identity: AccountIdentityDto
  readonly locale: Locale
  readonly close: () => void
}) {
  const [state, action] = useActionState<IdentityFormState, FormData>(updateIdentity, { status: "idle" })
  const selected = findAvatar(identity.avatar)?.id ?? null

  useEffect(() => {
    if (state.status === "saved") close()
  }, [state.status, close])

  const errorMessage =
    state.status === "error"
      ? state.error === "invalid_username"
        ? t(locale, "account.invalidUsername")
        : state.error === "username_taken"
          ? t(locale, "account.usernameTaken")
          : state.error === "invalid_avatar"
            ? t(locale, "account.invalidAvatar")
            : t(locale, "account.registerFailed")
      : null

  return (
    <form action={action} className="stack mt-4">
      <div className="field">
        <span className="text-sm font-medium text-ink">{t(locale, "account.avatarLabel")}</span>
        <div role="radiogroup" aria-label={t(locale, "account.avatarLabel")} className="mt-2 grid grid-cols-6 gap-2">
          <label className="cursor-pointer">
            <input
              type="radio"
              name="avatar"
              value=""
              defaultChecked={selected === null}
              className="peer sr-only"
            />
            <span className="flex min-h-12 items-center justify-center rounded-xl p-1 text-xs text-muted ring-line peer-checked:ring-2 peer-checked:ring-ember peer-focus-visible:ring-2 peer-focus-visible:ring-ember/60">
              {t(locale, "account.noAvatar")}
            </span>
          </label>
          {AVATARS.map((option) => (
            <label key={option.id} className="cursor-pointer">
              <input
                type="radio"
                name="avatar"
                value={option.id}
                defaultChecked={option.id === selected}
                className="peer sr-only"
              />
              <span className="flex items-center justify-center rounded-xl p-1 ring-line peer-checked:ring-2 peer-checked:ring-ember peer-focus-visible:ring-2 peer-focus-visible:ring-ember/60">
                <Avatar name={identity.username} avatar={option.id} size="md" />
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="field">
        <label htmlFor="username">{t(locale, "account.username")}</label>
        <input
          id="username"
          name="username"
          type="text"
          defaultValue={identity.username}
          minLength={3}
          maxLength={32}
          pattern="[A-Za-z0-9_]+"
          required
          autoComplete="username"
        />
        <p className="hint">{t(locale, "account.usernameHint")}</p>
      </div>

      {errorMessage ? <p className="text-sm text-danger">{errorMessage}</p> : null}

      <SaveButton locale={locale} />
    </form>
  )
}

export function EditIdentityDialog({
  identity,
  locale,
}: {
  readonly identity: AccountIdentityDto
  readonly locale: Locale
}) {
  return (
    <FormModal
      title={t(locale, "account.editProfile")}
      closeLabel={t(locale, "common.close")}
      triggerClassName="relative inline-flex rounded-full"
      triggerLabel={
        <>
          <Avatar name={identity.username} avatar={identity.avatar} size="xl" />
          <span className="absolute bottom-0 end-0 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-e1">
            <Icon name="settings" size={14} />
          </span>
          <span className="sr-only">{t(locale, "account.editProfile")}</span>
        </>
      }
    >
      {(close) => <IdentityForm key={`${identity.username}:${identity.avatar ?? ""}`} identity={identity} locale={locale} close={close} />}
    </FormModal>
  )
}
