import { describe, expect, it } from "vitest"
import type { SocialProfile, SocialProfileRepository, SocialProfilePatch } from "@/profiles"
import { createProfilesApi } from "./profiles"

type NewSocialProfileInput = {
  clientId: string
  handle: string
  displayName: string
  bio?: string | null
  avatarUrl?: string | null
  interests?: readonly string[]
  status?: "VISIBLE" | "HIDDEN"
}

class InMemorySocialProfileRepo implements SocialProfileRepository {
  private seq = 0
  private readonly byClientId = new Map<string, SocialProfile>()
  private readonly byHandle = new Map<string, SocialProfile>()

  async findByClientId(clientId: string): Promise<SocialProfile | null> {
    return this.byClientId.get(clientId) ?? null
  }

  async findByHandle(handle: string): Promise<SocialProfile | null> {
    return this.byHandle.get(handle) ?? null
  }

  async create(profile: NewSocialProfileInput): Promise<SocialProfile> {
    this.seq += 1
    const now = new Date("2026-01-01T00:00:00.000Z")
    const created: SocialProfile = {
      id: `sp-${this.seq}`,
      clientId: profile.clientId,
      handle: profile.handle,
      displayName: profile.displayName,
      bio: profile.bio ?? null,
      avatarUrl: profile.avatarUrl ?? null,
      interests: profile.interests ?? [],
      status: profile.status ?? "VISIBLE",
      createdAt: now,
      updatedAt: now,
    }
    this.byClientId.set(created.clientId, created)
    this.byHandle.set(created.handle, created)
    return created
  }

  async update(clientId: string, patch: SocialProfilePatch): Promise<SocialProfile | null> {
    const existing = this.byClientId.get(clientId)
    if (!existing) return null
    const updated: SocialProfile = {
      ...existing,
      ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
      ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
      ...(patch.interests !== undefined ? { interests: [...patch.interests] } : {}),
      updatedAt: new Date("2026-01-03T00:00:00.000Z"),
    }
    this.byClientId.set(clientId, updated)
    this.byHandle.set(updated.handle, updated)
    return updated
  }

  seed(profile: SocialProfile): void {
    this.byClientId.set(profile.clientId, profile)
    this.byHandle.set(profile.handle, profile)
  }
}

function sampleProfile(overrides: Partial<SocialProfile> = {}): SocialProfile {
  return {
    id: "sp-seed",
    clientId: "c-seed",
    handle: "seeded",
    displayName: "Seeded",
    bio: "hello",
    avatarUrl: "https://example.com/a.png",
    interests: ["mlbb", "pubg"],
    status: "VISIBLE",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-02T00:00:00.000Z"),
    ...overrides,
  }
}

describe("createProfilesApi", () => {
  it("getMyProfile provisions and maps to DTO", async () => {
    const repo = new InMemorySocialProfileRepo()
    const api = createProfilesApi({ repo })

    const dto = await api.getMyProfile({ clientId: "c1", username: "Alice" })

    expect(dto).toEqual({
      handle: "alice",
      displayName: "Alice",
      bio: null,
      avatarUrl: null,
      interests: [],
      status: "VISIBLE",
    })
    expect("clientId" in dto).toBe(false)
    expect("id" in dto).toBe(false)
  })

  it("getMyProfile second call returns the same profile", async () => {
    const repo = new InMemorySocialProfileRepo()
    const api = createProfilesApi({ repo })

    const first = await api.getMyProfile({ clientId: "c1", username: "Alice" })
    const second = await api.getMyProfile({ clientId: "c1", username: "Alice Changed" })

    expect(second).toEqual(first)
  })

  it("getPublicProfile returns a visible profile DTO", async () => {
    const repo = new InMemorySocialProfileRepo()
    repo.seed(sampleProfile({ handle: "public-handle", status: "VISIBLE" }))
    const api = createProfilesApi({ repo })

    const dto = await api.getPublicProfile("public-handle")

    expect(dto).toEqual({
      handle: "public-handle",
      displayName: "Seeded",
      bio: "hello",
      avatarUrl: "https://example.com/a.png",
      interests: ["mlbb", "pubg"],
      status: "VISIBLE",
    })
    expect(dto && "clientId" in dto).toBe(false)
    expect(dto && "id" in dto).toBe(false)
  })

  it("getPublicProfile returns null for hidden profile", async () => {
    const repo = new InMemorySocialProfileRepo()
    repo.seed(sampleProfile({ handle: "hidden-one", status: "HIDDEN" }))
    const api = createProfilesApi({ repo })

    await expect(api.getPublicProfile("hidden-one")).resolves.toBeNull()
  })

  it("getPublicProfile returns null for unknown handle", async () => {
    const repo = new InMemorySocialProfileRepo()
    const api = createProfilesApi({ repo })

    await expect(api.getPublicProfile("missing")).resolves.toBeNull()
  })

  it("DTO never contains clientId or id", async () => {
    const repo = new InMemorySocialProfileRepo()
    repo.seed(sampleProfile({ clientId: "secret-client", id: "secret-id", handle: "leaky" }))
    const api = createProfilesApi({ repo })

    const mine = await api.getMyProfile({ clientId: "c2", username: "Bob" })
    const pub = await api.getPublicProfile("leaky")

    expect(Object.keys(mine).sort()).toEqual([
      "avatarUrl",
      "bio",
      "displayName",
      "handle",
      "interests",
      "status",
    ])
    expect(pub).not.toBeNull()
    expect(Object.keys(pub as object).sort()).toEqual([
      "avatarUrl",
      "bio",
      "displayName",
      "handle",
      "interests",
      "status",
    ])
  })

  it("updateProfile updates and returns DTO, without leaking ids", async () => {
    const repo = new InMemorySocialProfileRepo()
    repo.seed(sampleProfile({ clientId: "c1", handle: "alice", displayName: "Old" }))
    const api = createProfilesApi({ repo })

    const dto = await api.updateProfile({
      clientId: "c1",
      patch: { displayName: "New Name", bio: "  hi  ", interests: [" mlbb "] },
    })

    expect(dto).toEqual({
      handle: "alice",
      displayName: "New Name",
      bio: "hi",
      avatarUrl: "https://example.com/a.png",
      interests: ["mlbb"],
      status: "VISIBLE",
    })
    expect(dto && "clientId" in dto).toBe(false)
  })

  it("updateProfile returns null when profile missing", async () => {
    const repo = new InMemorySocialProfileRepo()
    const api = createProfilesApi({ repo })

    await expect(api.updateProfile({ clientId: "missing", patch: { displayName: "X" } })).resolves.toBeNull()
  })
})
