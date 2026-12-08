import { describe, expect, test, vi } from "vitest"
import { getProfileByHandle } from "./get-profile-by-handle"
import type { SocialProfileRepository } from "../ports/social-profile-repository"
import type { SocialProfile } from "../domain/social-profile"

const baseProfile = (overrides: Partial<SocialProfile> = {}): SocialProfile => ({
  id: "sp-1",
  clientId: "c1",
  handle: "alice",
  displayName: "alice",
  bio: null,
  avatarUrl: null,
  interests: [],
  status: "VISIBLE",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  ...overrides,
})

describe("getProfileByHandle", () => {
  test("visible read returns the profile", async () => {
    const profile = baseProfile()
    const repo = {
      findByClientId: vi.fn(),
      findByHandle: vi.fn().mockResolvedValue(profile),
      create: vi.fn(),
    } as unknown as SocialProfileRepository

    const result = await getProfileByHandle({ repo }, "alice")

    expect(result).toBe(profile)
    expect(repo.findByHandle).toHaveBeenCalledWith("alice")
  })

  test("hidden read returns null", async () => {
    const profile = baseProfile({ status: "HIDDEN" })
    const repo = {
      findByClientId: vi.fn(),
      findByHandle: vi.fn().mockResolvedValue(profile),
      create: vi.fn(),
    } as unknown as SocialProfileRepository

    const result = await getProfileByHandle({ repo }, "alice")

    expect(result).toBeNull()
  })

  test("missing returns null", async () => {
    const repo = {
      findByClientId: vi.fn(),
      findByHandle: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
    } as unknown as SocialProfileRepository

    const result = await getProfileByHandle({ repo }, "alice")

    expect(result).toBeNull()
  })

  test("uppercase handle is normalized", async () => {
    const profile = baseProfile()
    const repo = {
      findByClientId: vi.fn(),
      findByHandle: vi.fn().mockResolvedValue(profile),
      create: vi.fn(),
    } as unknown as SocialProfileRepository

    await getProfileByHandle({ repo }, "ALICE")

    expect(repo.findByHandle).toHaveBeenCalledWith("alice")
  })

  test("empty handle returns null without calling the repo", async () => {
    const repo = {
      findByClientId: vi.fn(),
      findByHandle: vi.fn(),
      create: vi.fn(),
    } as unknown as SocialProfileRepository

    const result = await getProfileByHandle({ repo }, "!!!")

    expect(result).toBeNull()
    expect(repo.findByHandle).not.toHaveBeenCalled()
  })
})
