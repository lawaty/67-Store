import { describe, expect, it, vi } from "vitest"
import { Prisma, type PrismaClient } from "@prisma/client"
import { createPrismaSocialProfileRepository } from "./social-profile-repository"
import { ClientProfileExistsError, HandleTakenError } from "@/profiles"

function makeDb() {
  return {
    socialProfile: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  } as unknown as PrismaClient
}

const row = {
  id: "sp-1",
  clientId: "client-1",
  handle: "player_one",
  displayName: "Player One",
  bio: "bio",
  avatarUrl: "https://example.com/a.png",
  interests: ["mlbb", "pubg"],
  status: "VISIBLE" as const,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
}

const mapped = {
  id: "sp-1",
  clientId: "client-1",
  handle: "player_one",
  displayName: "Player One",
  bio: "bio",
  avatarUrl: "https://example.com/a.png",
  interests: ["mlbb", "pubg"],
  status: "VISIBLE" as const,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
}

describe("createPrismaSocialProfileRepository.findByClientId", () => {
  it("returns a mapped profile and null when absent", async () => {
    const db = makeDb()
    ;(db.socialProfile.findUnique as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(null)
    const repo = createPrismaSocialProfileRepository(db)

    await expect(repo.findByClientId("client-1")).resolves.toEqual(mapped)
    await expect(repo.findByClientId("missing")).resolves.toBeNull()

    expect(db.socialProfile.findUnique).toHaveBeenNthCalledWith(1, { where: { clientId: "client-1" } })
    expect(db.socialProfile.findUnique).toHaveBeenNthCalledWith(2, { where: { clientId: "missing" } })
  })
})

describe("createPrismaSocialProfileRepository.findByHandle", () => {
  it("returns a mapped profile and null when absent", async () => {
    const db = makeDb()
    ;(db.socialProfile.findUnique as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(null)
    const repo = createPrismaSocialProfileRepository(db)

    await expect(repo.findByHandle("player_one")).resolves.toEqual(mapped)
    await expect(repo.findByHandle("missing")).resolves.toBeNull()

    expect(db.socialProfile.findUnique).toHaveBeenNthCalledWith(1, { where: { handle: "player_one" } })
    expect(db.socialProfile.findUnique).toHaveBeenNthCalledWith(2, { where: { handle: "missing" } })
  })
})

describe("createPrismaSocialProfileRepository.create", () => {
  it("passes the right data and returns the mapped row", async () => {
    const db = makeDb()
    ;(db.socialProfile.create as ReturnType<typeof vi.fn>).mockResolvedValue(row)
    const repo = createPrismaSocialProfileRepository(db)

    const result = await repo.create({
      clientId: "client-1",
      handle: "player_one",
      displayName: "Player One",
      bio: "bio",
      avatarUrl: "https://example.com/a.png",
      interests: ["mlbb", "pubg"],
      status: "VISIBLE",
    })

    expect(db.socialProfile.create).toHaveBeenCalledWith({
      data: {
        clientId: "client-1",
        handle: "player_one",
        displayName: "Player One",
        bio: "bio",
        avatarUrl: "https://example.com/a.png",
        interests: ["mlbb", "pubg"],
        status: "VISIBLE",
      },
    })
    expect(result).toEqual(mapped)
  })

  it("maps interests null to []", async () => {
    const db = makeDb()
    ;(db.socialProfile.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...row,
      interests: null,
    })
    const repo = createPrismaSocialProfileRepository(db)

    const result = await repo.create({
      clientId: "client-1",
      handle: "player_one",
      displayName: "Player One",
    })

    expect(result.interests).toEqual([])
  })

  it("maps P2002 handle target to HandleTakenError", async () => {
    const db = makeDb()
    ;(db.socialProfile.create as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["handle"] },
      }),
    )
    const repo = createPrismaSocialProfileRepository(db)

    await expect(
      repo.create({ clientId: "client-1", handle: "player_one", displayName: "Player One" }),
    ).rejects.toBeInstanceOf(HandleTakenError)
  })

  it("maps P2002 clientId target to ClientProfileExistsError", async () => {
    const db = makeDb()
    ;(db.socialProfile.create as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["clientId"] },
      }),
    )
    const repo = createPrismaSocialProfileRepository(db)

    await expect(
      repo.create({ clientId: "client-1", handle: "player_one", displayName: "Player One" }),
    ).rejects.toBeInstanceOf(ClientProfileExistsError)
  })

  it("rethrows other errors", async () => {
    const db = makeDb()
    const error = new Error("db down")
    ;(db.socialProfile.create as ReturnType<typeof vi.fn>).mockRejectedValue(error)
    const repo = createPrismaSocialProfileRepository(db)

    await expect(
      repo.create({ clientId: "client-1", handle: "player_one", displayName: "Player One" }),
    ).rejects.toBe(error)
  })
})

describe("createPrismaSocialProfileRepository.update", () => {
  it("updates only provided fields and returns mapped row", async () => {
    const db = makeDb()
    const updated = { ...row, displayName: "New Name", bio: null }
    ;(db.socialProfile.update as ReturnType<typeof vi.fn>).mockResolvedValue(updated)
    const repo = createPrismaSocialProfileRepository(db)

    const result = await repo.update("client-1", { displayName: "New Name", bio: null })

    expect(db.socialProfile.update).toHaveBeenCalledWith({
      where: { clientId: "client-1" },
      data: { displayName: "New Name", bio: null },
    })
    expect(result).toEqual({
      ...mapped,
      displayName: "New Name",
      bio: null,
    })
  })

  it("updates interests as a copied array", async () => {
    const db = makeDb()
    const interests = ["a", "b"]
    ;(db.socialProfile.update as ReturnType<typeof vi.fn>).mockResolvedValue({ ...row, interests })
    const repo = createPrismaSocialProfileRepository(db)

    await repo.update("client-1", { interests })

    expect(db.socialProfile.update).toHaveBeenCalledWith({
      where: { clientId: "client-1" },
      data: { interests: ["a", "b"] },
    })
  })

  it("maps P2025 to null", async () => {
    const db = makeDb()
    ;(db.socialProfile.update as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Record not found", {
        code: "P2025",
        clientVersion: "test",
      }),
    )
    const repo = createPrismaSocialProfileRepository(db)

    await expect(repo.update("missing", { displayName: "X" })).resolves.toBeNull()
  })

  it("rethrows other errors", async () => {
    const db = makeDb()
    const error = new Error("db down")
    ;(db.socialProfile.update as ReturnType<typeof vi.fn>).mockRejectedValue(error)
    const repo = createPrismaSocialProfileRepository(db)

    await expect(repo.update("client-1", { displayName: "X" })).rejects.toBe(error)
  })
})
