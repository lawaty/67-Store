import { describe, expect, test } from "vitest"
import type { AccountRepository } from "../ports/account-repository"
import { createChangeUsername } from "./change-username"

describe("change-username", () => {
  test("valid username is normalized and passed to updateUsername", async () => {
    const calls: { id: string; username: string }[] = []
    const accounts = {
      updateUsername: async (id: string, username: string) => {
        calls.push({ id, username })
      },
    } as unknown as AccountRepository

    const changeUsername = createChangeUsername({ accounts })
    const result = await changeUsername({ accountId: "acc1", username: "  New_User  " })

    expect(result).toEqual({ username: "New_User" })
    expect(calls).toEqual([{ id: "acc1", username: "New_User" }])
  })

  test("invalid username throws AccountError invalid_username and does not write", async () => {
    let writes = 0
    const accounts = {
      updateUsername: async () => {
        writes++
      },
    } as unknown as AccountRepository

    const changeUsername = createChangeUsername({ accounts })

    await expect(changeUsername({ accountId: "acc1", username: "ab" })).rejects.toMatchObject({
      name: "AccountError",
      message: "invalid_username",
    })
    expect(writes).toBe(0)
  })

  test("unique collision on username maps to username_taken", async () => {
    const accounts = {
      updateUsername: async () => {
        throw { code: "P2002", meta: { target: ["username"] } }
      },
    } as unknown as AccountRepository

    const changeUsername = createChangeUsername({ accounts })

    await expect(changeUsername({ accountId: "acc1", username: "valid_user" })).rejects.toMatchObject({
      name: "AccountError",
      message: "username_taken",
    })
  })

  test("unique collision without a readable target maps to username_taken", async () => {
    const accounts = {
      updateUsername: async () => {
        throw { code: "P2002" }
      },
    } as unknown as AccountRepository

    const changeUsername = createChangeUsername({ accounts })

    await expect(changeUsername({ accountId: "acc1", username: "valid_user" })).rejects.toMatchObject({
      name: "AccountError",
      message: "username_taken",
    })
  })

  test("non-P2002 error is rethrown", async () => {
    const failure = new Error("db down")
    const accounts = {
      updateUsername: async () => {
        throw failure
      },
    } as unknown as AccountRepository

    const changeUsername = createChangeUsername({ accounts })

    await expect(changeUsername({ accountId: "acc1", username: "valid_user" })).rejects.toBe(failure)
  })
})
