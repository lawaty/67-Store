import { findAvatar } from "@/shared/avatar"
import { AccountError } from "../domain/account-error"
import type { AccountRepository } from "../ports/account-repository"

/** Persists the selected built-in avatar id, rejecting ids outside the registry. */
export function createSetAvatar(deps: { readonly accounts: AccountRepository }) {
  return async (input: { readonly accountId: string; readonly avatar: string | null }): Promise<{ readonly avatar: string | null }> => {
    if (input.avatar !== null && findAvatar(input.avatar) === null) {
      throw new AccountError("invalid_avatar")
    }
    await deps.accounts.updateAvatar(input.accountId, input.avatar)
    return { avatar: input.avatar }
  }
}
