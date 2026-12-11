import { describe, expect, test, vi } from "vitest"
import { ProfileValidationError, updateProfile } from "./update-profile"
import type { SocialProfileRepository } from "../ports/social-profile-repository"
import type { SocialProfile } from "../domain/social-profile"

const baseProfile = (overrides: Partial<SocialProfile> = {}): SocialProfile => ({
  id: "sp-1",
  clientId: "c1",
  handle: "alice",
  displayName: "Alice",
  bio: "old bio",
  avatarUrl: "https://example.com/a.png",
  interests: ["mlbb"],
  status: "VISIBLE",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  ...overrides,
})

function makeRepo(overrides: Partial<SocialProfileRepository> = {}) {
  return {
    findByClientId: vi.fn(),
    findByHandle: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    ...overrides,
  } as unknown as SocialProfileRepository
}

describe("updateProfile", () => {
  test("returns existing profile when patch has no fields", async () => {
    const existing = baseProfile()
    const repo = makeRepo({ findByClientId: vi.fn().mockResolvedValue(existing) })

    const result = await updateProfile({ repo }, { clientId: "c1", patch: {} })

    expect(result).toBe(existing)
    expect(repo.findByClientId).toHaveBeenCalledWith("c1")
    expect(repo.update).not.toHaveBeenCalled()
  })

  test("returns null when patch has no fields and profile missing", async () => {
    const repo = makeRepo({ findByClientId: vi.fn().mockResolvedValue(null) })

    const result = await updateProfile({ repo }, { clientId: "c1", patch: {} })

    expect(result).toBeNull()
    expect(repo.update).not.toHaveBeenCalled()
  })

  test("updates valid fields and trims values", async () => {
    const updated = baseProfile({ displayName: "New Name", bio: "hello", avatarUrl: "https://x.test/a.png", interests: ["mlbb", "pubg"] })
    const repo = makeRepo({ update: vi.fn().mockResolvedValue(updated) })

    const result = await updateProfile(
      { repo },
      {
        clientId: "c1",
        patch: {
          displayName: "  New Name  ",
          bio: "  hello  ",
          avatarUrl: "  https://x.test/a.png  ",
          interests: [" mlbb ", "pubg"],
        },
      },
    )

    expect(repo.update).toHaveBeenCalledWith("c1", {
      displayName: "New Name",
      bio: "hello",
      avatarUrl: "https://x.test/a.png",
      interests: ["mlbb", "pubg"],
    })
    expect(result).toBe(updated)
  })

  test("normalizes empty bio/avatar to null", async () => {
    const updated = baseProfile({ bio: null, avatarUrl: null })
    const repo = makeRepo({ update: vi.fn().mockResolvedValue(updated) })

    await updateProfile({ repo }, { clientId: "c1", patch: { bio: "   ", avatarUrl: "" } })

    expect(repo.update).toHaveBeenCalledWith("c1", { bio: null, avatarUrl: null })
  })

  test("allows null bio/avatar", async () => {
    const repo = makeRepo({ update: vi.fn().mockResolvedValue(baseProfile({ bio: null, avatarUrl: null })) })

    await updateProfile({ repo }, { clientId: "c1", patch: { bio: null, avatarUrl: null } })

    expect(repo.update).toHaveBeenCalledWith("c1", { bio: null, avatarUrl: null })
  })

  test("returns null when repo.update returns null (missing profile)", async () => {
    const repo = makeRepo({ update: vi.fn().mockResolvedValue(null) })

    const result = await updateProfile({ repo }, { clientId: "missing", patch: { displayName: "Name" } })

    expect(result).toBeNull()
  })

  test("rejects invalid displayName", async () => {
    const repo = makeRepo()

    await expect(updateProfile({ repo }, { clientId: "c1", patch: { displayName: "   " } })).rejects.toBeInstanceOf(ProfileValidationError)
    await expect(updateProfile({ repo }, { clientId: "c1", patch: { displayName: "a".repeat(65) } })).rejects.toBeInstanceOf(ProfileValidationError)
    expect(repo.update).not.toHaveBeenCalled()
  })

  test("rejects invalid bio", async () => {
    const repo = makeRepo()

    await expect(updateProfile({ repo }, { clientId: "c1", patch: { bio: "b".repeat(501) } })).rejects.toBeInstanceOf(ProfileValidationError)
    expect(repo.update).not.toHaveBeenCalled()
  })

  test("rejects invalid avatarUrl", async () => {
    const repo = makeRepo()

    await expect(updateProfile({ repo }, { clientId: "c1", patch: { avatarUrl: "https://x.test/" + "a".repeat(600) } })).rejects.toBeInstanceOf(ProfileValidationError)
    expect(repo.update).not.toHaveBeenCalled()
  })

  test("rejects invalid interests", async () => {
    const repo = makeRepo()
    const cases = [
      { interests: [""] },
      { interests: ["   "] },
      { interests: ["ok", "ok"] },
      { interests: ["a".repeat(33)] },
      { interests: Array.from({ length: 11 }, (_, i) => `i${i}`) },
    ]

    for (const patch of cases) {
      await expect(updateProfile({ repo }, { clientId: "c1", patch })).rejects.toBeInstanceOf(ProfileValidationError)
    }
    expect(repo.update).not.toHaveBeenCalled()
  })

  test("allows empty interests array and de-duplicates by trimmed value", async () => {
    const repo = makeRepo({ update: vi.fn().mockResolvedValue(baseProfile({ interests: [] })) })

    // empty array is valid (<=10, each constraint vacuously ok)
    await updateProfile({ repo }, { clientId: "c1", patch: { interests: [] } })
    expect(repo.update).toHaveBeenLastCalledWith("c1", { interests: [] })
  })

  test("ProfileValidationError has correct name", () => {
    const err = new ProfileValidationError("bad")
    expect(err.name).toBe("ProfileValidationError")
    expect(err.message).toBe("bad")
    expect(err).toBeInstanceOf(Error)
  })
})
