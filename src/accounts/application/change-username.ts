import { AccountError } from "../domain/account-error"
import { normalizeUsername } from "../domain/username"
import type { AccountRepository } from "../ports/account-repository"
import { uniqueTarget } from "./unique-target"

/** Validates and persists a new username, mapping a unique collision to `username_taken`. */
export function createChangeUsername(deps: { readonly accounts: AccountRepository }) {
  return async (input: { readonly accountId: string; readonly username: string }): Promise<{ readonly username: string }> => {
    const username = normalizeUsername(input.username)
    try {
      await deps.accounts.updateUsername(input.accountId, username)
    } catch (error) {
      const target = uniqueTarget(error)
      if (target !== null) {
        throw new AccountError("username_taken")
      }
      throw error
    }
    return { username }
  }
}
