import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaNotificationRepository } from "./notification-repository"

function makeDb() {
  return {
    notification: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
      findUnique: vi.fn(),
    },
  } as unknown as PrismaClient
}

const row = {
  id: "notif-1",
  recipientClientId: "client-1",
  type: "NEW_FOLLOWER" as const,
  actorClientId: "client-2",
  targetType: "PROFILE" as const,
  targetId: "client-2",
  readAt: null as Date | null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
}

const mapped = {
  id: "notif-1",
  recipientClientId: "client-1",
  type: "NEW_FOLLOWER" as const,
  actorClientId: "client-2",
  targetType: "PROFILE" as const,
  targetId: "client-2",
  readAt: null as Date | null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
}

describe("createPrismaNotificationRepository.create", () => {
  it("passes the right data and returns the mapped row", async () => {
    const db = makeDb()
    ;(db.notification.create as ReturnType<typeof vi.fn>).mockResolvedValue(row)
    const repo = createPrismaNotificationRepository(db)

    const result = await repo.create({
      recipientClientId: "client-1",
      type: "NEW_FOLLOWER",
      actorClientId: "client-2",
      targetType: "PROFILE",
      targetId: "client-2",
    })

    expect(db.notification.create).toHaveBeenCalledWith({
      data: {
        recipientClientId: "client-1",
        type: "NEW_FOLLOWER",
        actorClientId: "client-2",
        targetType: "PROFILE",
        targetId: "client-2",
      },
    })
    expect(result).toEqual(mapped)
  })

  it("defaults optional fields to null", async () => {
    const db = makeDb()
    ;(db.notification.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...row,
      actorClientId: null,
      targetType: null,
      targetId: null,
    })
    const repo = createPrismaNotificationRepository(db)

    await repo.create({ recipientClientId: "client-1", type: "COMMENT" })

    expect(db.notification.create).toHaveBeenCalledWith({
      data: {
        recipientClientId: "client-1",
        type: "COMMENT",
        actorClientId: null,
        targetType: null,
        targetId: null,
      },
    })
  })
})

describe("createPrismaNotificationRepository.listForRecipient", () => {
  it("lists ordered by createdAt desc with the given limit", async () => {
    const db = makeDb()
    ;(db.notification.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([row])
    const repo = createPrismaNotificationRepository(db)

    const result = await repo.listForRecipient("client-1", { limit: 10 })

    expect(db.notification.findMany).toHaveBeenCalledWith({
      where: { recipientClientId: "client-1" },
      orderBy: { createdAt: "desc" },
      take: 10,
    })
    expect(result).toEqual([mapped])
  })

  it("omits take when no limit is provided", async () => {
    const db = makeDb()
    ;(db.notification.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([])
    const repo = createPrismaNotificationRepository(db)

    await repo.listForRecipient("client-1")

    expect(db.notification.findMany).toHaveBeenCalledWith({
      where: { recipientClientId: "client-1" },
      orderBy: { createdAt: "desc" },
    })
  })
})

describe("createPrismaNotificationRepository.unreadCount", () => {
  it("counts only unread rows for the recipient", async () => {
    const db = makeDb()
    ;(db.notification.count as ReturnType<typeof vi.fn>).mockResolvedValue(3)
    const repo = createPrismaNotificationRepository(db)

    const result = await repo.unreadCount("client-1")

    expect(db.notification.count).toHaveBeenCalledWith({
      where: { recipientClientId: "client-1", readAt: null },
    })
    expect(result).toBe(3)
  })
})

describe("createPrismaNotificationRepository.markRead", () => {
  it("updates only the recipient's row and returns the mapped notification", async () => {
    const db = makeDb()
    ;(db.notification.updateMany as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 1 })
    ;(db.notification.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...row,
      readAt: new Date("2026-01-02T00:00:00.000Z"),
    })
    const repo = createPrismaNotificationRepository(db)

    const result = await repo.markRead("notif-1", "client-1")

    expect(db.notification.updateMany).toHaveBeenCalledWith({
      where: { id: "notif-1", recipientClientId: "client-1", readAt: null },
      data: { readAt: expect.any(Date) },
    })
    expect(db.notification.findUnique).toHaveBeenCalledWith({ where: { id: "notif-1" } })
    expect(result).toEqual({
      ...mapped,
      readAt: new Date("2026-01-02T00:00:00.000Z"),
    })
  })

  it("returns null when the row is not the recipient's (or does not exist)", async () => {
    const db = makeDb()
    ;(db.notification.updateMany as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 0 })
    ;(db.notification.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null)
    const repo = createPrismaNotificationRepository(db)

    const result = await repo.markRead("notif-1", "other-client")

    expect(result).toBeNull()
  })

  it("returns null when the notification belongs to another recipient", async () => {
    const db = makeDb()
    ;(db.notification.updateMany as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 0 })
    ;(db.notification.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...row,
      recipientClientId: "someone-else",
    })
    const repo = createPrismaNotificationRepository(db)

    const result = await repo.markRead("notif-1", "client-1")

    expect(result).toBeNull()
  })
})

describe("createPrismaNotificationRepository.markAllRead", () => {
  it("updates only unread rows for the recipient and returns the count", async () => {
    const db = makeDb()
    ;(db.notification.updateMany as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 2 })
    const repo = createPrismaNotificationRepository(db)

    const result = await repo.markAllRead("client-1")

    expect(db.notification.updateMany).toHaveBeenCalledWith({
      where: { recipientClientId: "client-1", readAt: null },
      data: { readAt: expect.any(Date) },
    })
    expect(result).toBe(2)
  })
})
