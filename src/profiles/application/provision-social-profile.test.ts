import { describe, expect, test, vi } from "vitest"
import { provisionSocialProfile } from "./provision-social-profile"
import { HandleTakenError, ClientProfileExistsError, type SocialProfileRepository } from "../ports/social-profile-repository"
import type { SocialProfile } from "../domain/social-profile"
// SocialProfile actually lives in domain; re-import type properly below is not needed for runtime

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

describe("provisionSocialProfile", () => {
  test("first provision creates a profile", async () => {
    const created = baseProfile()
    const repo = {
      findByClientId: vi.fn().mockResolvedValue(null),
      findByHandle: vi.fn(),
      create: vi.fn().mockResolvedValue(created),
    } as unknown as SocialProfileRepository

    const result = await provisionSocialProfile({ repo }, { clientId: "c1", username: "alice" })

    expect(result).toBe(created)
    expect(repo.create).toHaveBeenCalledWith({ clientId: "c1", handle: "alice", displayName: "alice" })
    expect(repo.findByClientId).toHaveBeenCalledWith("c1")
  })

  test("second provision returns the existing profile", async () => {
    const existing = baseProfile()
    const repo = {
      findByClientId: vi.fn().mockResolvedValue(existing),
      findByHandle: vi.fn(),
      create: vi.fn(),
    } as unknown as SocialProfileRepository

    const result = await provisionSocialProfile({ repo }, { clientId: "c1", username: "alice" })

    expect(result).toBe(existing)
    expect(repo.create).not.toHaveBeenCalled()
  })

  test("collision on base yields -2", async () => {
    const created = baseProfile({ handle: "alice-2", displayName: "alice" })
    const repo = {
      findByClientId: vi.fn().mockResolvedValue(null),
      findByHandle: vi.fn(),
      create: vi
        .fn()
        .mockRejectedValueOnce(new HandleTakenError())
        .mockResolvedValueOnce(created),
    } as unknown as SocialProfileRepository

    const result = await provisionSocialProfile({ repo }, { clientId: "c1", username: "alice" })

    expect(result).toBe(created)
    expect(repo.create).toHaveBeenNthCalledWith(1, { clientId: "c1", handle: "alice", displayName: "alice" })
    expect(repo.create).toHaveBeenNthCalledWith(2, { clientId: "c1", handle: "alice-2", displayName: "alice" })
  })

  test("ClientProfileExistsError race returns the existing row", async () => {
    const existing = baseProfile()
    const repo = {
      findByClientId: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(existing),
      findByHandle: vi.fn(),
      create: vi.fn().mockRejectedValueOnce(new ClientProfileExistsError()),
    } as unknown as SocialProfileRepository

    const result = await provisionSocialProfile({ repo }, { clientId: "c1", username: "alice" })

    expect(result).toBe(existing)
  })

  test("ClientProfileExistsError race rethrows when no existing row", async () => {
    const repo = {
      findByClientId: vi.fn().mockResolvedValue(null),
      findByHandle: vi.fn(),
      create: vi.fn().mockRejectedValueOnce(new ClientProfileExistsError()),
    } as unknown as SocialProfileRepository

    await expect(provisionSocialProfile({ repo }, { clientId: "c1", username: "alice" })).rejects.toBeInstanceOf(
      ClientProfileExistsError,
    )
  })

  test("displayName defaults to username (trimmed)", async () => {
    const created = baseProfile({ displayName: "Bob" })
    const repo = {
      findByClientId: vi.fn().mockResolvedValue(null),
      findByHandle: vi.fn(),
      create: vi.fn().mockResolvedValue(created),
    } as unknown as SocialProfileRepository

    await provisionSocialProfile({ repo }, { clientId: "c1", username: "  Bob  " })

    expect(repo.create).toHaveBeenCalledWith({ clientId: "c1", handle: "bob", displayName: "Bob" })
  })

  test("empty username falls back to the handle for displayName", async () => {
    const repo = {
      findByClientId: vi.fn().mockResolvedValue(null),
      findByHandle: vi.fn(),
      create: vi.fn().mockImplementation(async (input: any) => ({
        ...baseProfile(),
        clientId: input.clientId,
        handle: input.handle,
        displayName: input.displayName,
      })),
    } as unknown as SocialProfileRepository

    const result = await provisionSocialProfile({ repo }, { clientId: "c1", username: "" })

    expect(result.displayName).toBe(result.handle)
  })

  test("throws after 20 failed attempts", async () => {
    const repo = {
      findByClientId: vi.fn().mockResolvedValue(null),
      findByHandle: vi.fn(),
      create: vi.fn().mockRejectedValue(new HandleTakenError()),
    } as unknown as SocialProfileRepository

    await expect(provisionSocialProfile({ repo }, { clientId: "c1", username: "alice" })).rejects.toThrow(
      "could not allocate a unique handle",
    )
    expect(repo.create).toHaveBeenCalledTimes(20)
  })
})
