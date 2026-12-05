"use client"

import { Icon } from "@/app/icons"
import { SubmitButton } from "@/app/submit-button"
import { PlayerIdentityFields } from "../../player-identity-fields"
import { addProfile } from "./profiles/actions"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"
import { FormModal } from "@/app/form-modal"

export function NewProfileDialog({ locale }: { readonly locale: Locale }) {
  return (
    <FormModal
      size="sm"
      titleClassName="text-lg font-bold text-ink"
      title={t(locale, "account.addNewProfile")}
      closeLabel={t(locale, "account.close")}
      triggerLabel={<><Icon name="plus" size={15} /> {t(locale, "account.newProfile")}</>}
      triggerClassName="btn btn-primary"
    >
      <form action={addProfile} className="stack mt-4">
        <div className="field">
          <label htmlFor="game">{t(locale, "account.gameLabel")}</label>
          <select id="game" name="game" defaultValue="mlbb">
            <option value="mlbb">{t(locale, "account.mlbb")}</option>
          </select>
        </div>
        <PlayerIdentityFields locale={locale} variant="account" />
        <SubmitButton className="btn btn-primary">
          <Icon name="save" size={15} /> {t(locale, "account.saveProfile")}
        </SubmitButton>
      </form>
    </FormModal>
  )
}
