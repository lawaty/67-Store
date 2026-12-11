import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaGraphRepository } from "./graph-repository"

type Tx = {
  follow: {
    deleteMany: ReturnType<typeof vi.fn>
  }
  block: {
    upsert: ReturnType<typeof vi.fn>
  }
}

function makeTx(overrides: Partial<Tx> = {}): Tx {
  return {
    follow: {
      deleteMany: vi.fn(),
      ...overrides.follow,
    },
    block: {
      upsert: vi.fn(),
      ...overrides.block,
    },
  }
}

function makeDb(tx?: Tx) {
  const transactionTx = tx ?? makeTx()
  return {
    follow: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    block: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    mute: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      findMany: vi.fn(),
    },
    $transaction: vi.fn(async (fn: (t: Tx) => Promise<unknown>) => fn(transactionTx)),
  } as unknown as PrismaClient
}

describe("createPrismaGraphRepository.follow", () => {
  it("upserts the follow pair (idempotent)", async () => {
    const db = makeDb()
    const repo = createPrismaGraphRepository(db)

    await repo.follow("client-a", "client-b")

    expect(db.follow.upsert).toHaveBeenCalledWith({
      where: {
        followerClientId_followeeClientId: {
          followerClientId: "client-a",
          followeeClientId: "client-b",
        },
      },
      create: { followerClientId: "client-a", followeeClientId: "client-b" },
      update: {},
    })
  })
})

describe("createPrismaGraphRepository.unfollow", () => {
  it("deletes the follow pair by composite key", async () => {
    const db = makeDb()
    const repo = createPrismaGraphRepository(db)

    await repo.unfollow("client-a", "client-b")

    expect(db.follow.deleteMany).toHaveBeenCalledWith({
      where: { followerClientId: "client-a", followeeClientId: "client-b" },
    })
  })
})

describe("createPrismaGraphRepository.mute", () => {
  it("upserts the mute pair (idempotent)", async () => {
    const db = makeDb()
    const repo = createPrismaGraphRepository(db)

    await repo.mute("client-a", "client-b")

    expect(db.mute.upsert).toHaveBeenCalledWith({
      where: {
        muterClientId_mutedClientId: {
          muterClientId: "client-a",
          mutedClientId: "client-b",
        },
      },
      create: { muterClientId: "client-a", mutedClientId: "client-b" },
      update: {},
    })
  })
})

describe("createPrismaGraphRepository.unmute", () => {
  it("deletes the mute pair by composite key", async () => {
    const db = makeDb()
    const repo = createPrismaGraphRepository(db)

    await repo.unmute("client-a", "client-b")

    expect(db.mute.deleteMany).toHaveBeenCalledWith({
      where: { muterClientId: "client-a", mutedClientId: "client-b" },
    })
  })
})

describe("createPrismaGraphRepository.block", () => {
  it("upserts the block and deletes follows in both directions in a transaction", async () => {
    const tx = makeTx()
    const db = makeDb(tx)
    const repo = createPrismaGraphRepository(db)

    await repo.block("client-a", "client-b")

    expect(db.$transaction).toHaveBeenCalledTimes(1)
    expect(tx.block.upsert).toHaveBeenCalledWith({
      where: {
        blockerClientId_blockedClientId: {
          blockerClientId: "client-a",
          blockedClientId: "client-b",
        },
      },
      create: { blockerClientId: "client-a", blockedClientId: "client-b" },
      update: {},
    })
    expect(tx.follow.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { followerClientId: "client-a", followeeClientId: "client-b" },
          { followerClientId: "client-b", followeeClientId: "client-a" },
        ],
      },
    })
  })
})

describe("createPrismaGraphRepository.unblock", () => {
  it("deletes the block pair by composite key", async () => {
    const db = makeDb()
    const repo = createPrismaGraphRepository(db)

    await repo.unblock("client-a", "client-b")

    expect(db.block.deleteMany).toHaveBeenCalledWith({
      where: { blockerClientId: "client-a", blockedClientId: "client-b" },
    })
  })
})

describe("createPrismaGraphRepository.isFollowing", () => {
  it("returns true when the follow pair exists and false otherwise", async () => {
    const db = makeDb()
    ;(db.follow.findUnique as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ id: "f1" })
      .mockResolvedValueOnce(null)
    const repo = createPrismaGraphRepository(db)

    await expect(repo.isFollowing("client-a", "client-b")).resolves.toBe(true)
    await expect(repo.isFollowing("client-a", "client-c")).resolves.toBe(false)

    expect(db.follow.findUnique).toHaveBeenNthCalledWith(1, {
      where: {
        followerClientId_followeeClientId: {
          followerClientId: "client-a",
          followeeClientId: "client-b",
        },
      },
    })
    expect(db.follow.findUnique).toHaveBeenNthCalledWith(2, {
      where: {
        followerClientId_followeeClientId: {
          followerClientId: "client-a",
          followeeClientId: "client-c",
        },
      },
    })
  })
})

describe("createPrismaGraphRepository.isBlockedEitherWay", () => {
  it("checks both directions with a single OR query", async () => {
    const db = makeDb()
    ;(db.block.findFirst as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ id: "b1" })
      .mockResolvedValueOnce(null)
    const repo = createPrismaGraphRepository(db)

    await expect(repo.isBlockedEitherWay("client-a", "client-b")).resolves.toBe(true)
    await expect(repo.isBlockedEitherWay("client-a", "client-c")).resolves.toBe(false)

    expect(db.block.findFirst).toHaveBeenNthCalledWith(1, {
      where: {
        OR: [
          { blockerClientId: "client-a", blockedClientId: "client-b" },
          { blockerClientId: "client-b", blockedClientId: "client-a" },
        ],
      },
    })
  })
})

describe("createPrismaGraphRepository.followersOf", () => {
  it("returns follower client ids for the followee", async () => {
    const db = makeDb()
    ;(db.follow.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      { followerClientId: "c1" },
      { followerClientId: "c2" },
    ])
    const repo = createPrismaGraphRepository(db)

    await expect(repo.followersOf("client-x")).resolves.toEqual(["c1", "c2"])
    expect(db.follow.findMany).toHaveBeenCalledWith({
      where: { followeeClientId: "client-x" },
      select: { followerClientId: true },
    })
  })
})

describe("createPrismaGraphRepository.followingOf", () => {
  it("returns followee client ids for the follower", async () => {
    const db = makeDb()
    ;(db.follow.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      { followeeClientId: "c1" },
      { followeeClientId: "c2" },
    ])
    const repo = createPrismaGraphRepository(db)

    await expect(repo.followingOf("client-x")).resolves.toEqual(["c1", "c2"])
    expect(db.follow.findMany).toHaveBeenCalledWith({
      where: { followerClientId: "client-x" },
      select: { followeeClientId: true },
    })
  })
})

describe("createPrismaGraphRepository.blocksInvolving", () => {
  it("returns mapped block edges where client is blocker or blocked", async () => {
    const db = makeDb()
    ;(db.block.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      { blockerClientId: "client-x", blockedClientId: "c1" },
      { blockerClientId: "c2", blockedClientId: "client-x" },
    ])
    const repo = createPrismaGraphRepository(db)

    await expect(repo.blocksInvolving("client-x")).resolves.toEqual([
      { blockerId: "client-x", blockedId: "c1" },
      { blockerId: "c2", blockedId: "client-x" },
    ])
    expect(db.block.findMany).toHaveBeenCalledWith({
      where: {
        OR: [{ blockerClientId: "client-x" }, { blockedClientId: "client-x" }],
      },
      select: { blockerClientId: true, blockedClientId: true },
    })
  })
})

describe("createPrismaGraphRepository.mutesBy", () => {
  it("returns mapped mute edges for the muter", async () => {
    const db = makeDb()
    ;(db.mute.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      { muterClientId: "client-x", mutedClientId: "c1" },
      { muterClientId: "client-x", mutedClientId: "c2" },
    ])
    const repo = createPrismaGraphRepository(db)

    await expect(repo.mutesBy("client-x")).resolves.toEqual([
      { muterId: "client-x", mutedId: "c1" },
      { muterId: "client-x", mutedId: "c2" },
    ])
    expect(db.mute.findMany).toHaveBeenCalledWith({
      where: { muterClientId: "client-x" },
      select: { muterClientId: true, mutedClientId: true },
    })
  })
})
