import { describe, expect, test } from "vitest"
import type { AccountRepository } from "../ports/account-repository"
import { createSetAvatar } from "./set-avatar"

describe("set-avatar", () => {
  test("valid avatar id is persisted", async () => {
    const calls: { id: string; avatar: string | null }[] = []
    const accounts = {
      updateAvatar: async (id: string, avatar: string | null) => {
        calls.push({ id, avatar })
      },
    } as unknown as AccountRepository

    const setAvatar = createSetAvatar({ accounts })
    const result = await setAvatar({ accountId: "acc1", avatar: "spark" })

    expect(result).toEqual({ avatar: "spark" })
    expect(calls).toEqual([{ id: "acc1", avatar: "spark" }])
  })

  test("null avatar is persisted", async () => {
    const calls: { id: string; avatar: string | null }[] = []
    const accounts = {
      updateAvatar: async (id: string, avatar: string | null) => {
        calls.push({ id, avatar })
      },
    } as unknown as AccountRepository

    const setAvatar = createSetAvatar({ accounts })
    const result = await setAvatar({ accountId: "acc1", avatar: null })

    expect(result).toEqual({ avatar: null })
    expect(calls).toEqual([{ id: "acc1", avatar: null }])
  })

  test("unknown avatar id throws invalid_avatar and does not write", async () => {
    let writes = 0
    const accounts = {
      updateAvatar: async () => {
        writes++
      },
    } as unknown as AccountRepository

    const setAvatar = createSetAvatar({ accounts })

    await expect(setAvatar({ accountId: "acc1", avatar: "unknown" })).rejects.toMatchObject({
      name: "AccountError",
      message: "invalid_avatar",
    })
    expect(writes).toBe(0)
  })
})
