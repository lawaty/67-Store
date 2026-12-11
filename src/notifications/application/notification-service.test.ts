import { describe, expect, it, vi } from "vitest"
import { SelfNotificationError } from "../domain/notification"
import type {
  NewNotification,
  NotificationRecord,
  NotificationRepository,
} from "../ports/notification-repository"
import {
  createNotification,
  listNotifications,
  markAllRead,
  markRead,
  unreadCount,
} from "./notification-service"

class InMemoryNotificationRepository implements NotificationRepository {
  readonly records: NotificationRecord[] = []
  private seq = 0

  async create(input: NewNotification): Promise<NotificationRecord> {
    this.seq += 1
    const record: NotificationRecord = {
      id: `n-${this.seq}`,
      recipientClientId: input.recipientClientId,
      type: input.type,
      actorClientId: input.actorClientId ?? null,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      readAt: null,
      createdAt: new Date(`2026-01-0${this.seq}T00:00:00.000Z`),
    }
    this.records.push(record)
    return record
  }

  async listForRecipient(
    clientId: string,
    options?: { limit?: number },
  ): Promise<NotificationRecord[]> {
    const items = this.records
      .filter((r) => r.recipientClientId === clientId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    return typeof options?.limit === "number" ? items.slice(0, options.limit) : items
  }

  async unreadCount(clientId: string): Promise<number> {
    return this.records.filter(
      (r) => r.recipientClientId === clientId && r.readAt === null,
    ).length
  }

  async markRead(id: string, clientId: string): Promise<NotificationRecord | null> {
    const record = this.records.find(
      (r) => r.id === id && r.recipientClientId === clientId,
    )
    if (!record) return null
    if (record.readAt === null) {
      record.readAt = new Date("2026-02-01T00:00:00.000Z")
    }
    return record
  }

  async markAllRead(clientId: string): Promise<number> {
    let count = 0
    for (const record of this.records) {
      if (record.recipientClientId === clientId && record.readAt === null) {
        record.readAt = new Date("2026-02-01T00:00:00.000Z")
        count += 1
      }
    }
    return count
  }
}

describe("createNotification", () => {
  it("rejects a self-notification", async () => {
    const repo = new InMemoryNotificationRepository()
    const blockedBetween = vi.fn().mockResolvedValue(false)

    await expect(
      createNotification(
        { repo, blockedBetween },
        {
          recipientClientId: "c1",
          actorClientId: "c1",
          type: "NEW_FOLLOWER",
        },
      ),
    ).rejects.toThrow(SelfNotificationError)

    expect(repo.records).toHaveLength(0)
    expect(blockedBetween).not.toHaveBeenCalled()
  })

  it("returns null and does not create when actor is blocked", async () => {
    const repo = new InMemoryNotificationRepository()
    const blockedBetween = vi.fn().mockResolvedValue(true)

    const result = await createNotification(
      { repo, blockedBetween },
      {
        recipientClientId: "recipient",
        actorClientId: "actor",
        type: "COMMENT",
        targetType: "POST",
        targetId: "post-1",
      },
    )

    expect(result).toBeNull()
    expect(repo.records).toHaveLength(0)
    expect(blockedBetween).toHaveBeenCalledTimes(1)
    expect(blockedBetween).toHaveBeenCalledWith("actor", "recipient")
  })

  it("creates a notification when actor is not blocked", async () => {
    const repo = new InMemoryNotificationRepository()
    const blockedBetween = vi.fn().mockResolvedValue(false)

    const result = await createNotification(
      { repo, blockedBetween },
      {
        recipientClientId: "recipient",
        actorClientId: "actor",
        type: "REPLY",
        targetType: "COMMENT",
        targetId: "comment-1",
      },
    )

    expect(result).not.toBeNull()
    expect(result).toMatchObject({
      id: "n-1",
      recipientClientId: "recipient",
      actorClientId: "actor",
      type: "REPLY",
      targetType: "COMMENT",
      targetId: "comment-1",
      readAt: null,
    })
    expect(repo.records).toHaveLength(1)
    expect(blockedBetween).toHaveBeenCalledWith("actor", "recipient")
  })

  it("creates a system notification without an actor and does not check blocks", async () => {
    const repo = new InMemoryNotificationRepository()
    const blockedBetween = vi.fn().mockResolvedValue(true)

    const result = await createNotification(
      { repo, blockedBetween },
      {
        recipientClientId: "recipient",
        type: "ENQUIRY_ANSWERED",
        targetType: "ENQUIRY",
        targetId: "enquiry-1",
      },
    )

    expect(result).toMatchObject({
      recipientClientId: "recipient",
      actorClientId: null,
      type: "ENQUIRY_ANSWERED",
      targetType: "ENQUIRY",
      targetId: "enquiry-1",
    })
    expect(blockedBetween).not.toHaveBeenCalled()
  })

  it("creates a notification when no blockedBetween dependency is provided", async () => {
    const repo = new InMemoryNotificationRepository()

    const result = await createNotification(
      { repo },
      {
        recipientClientId: "recipient",
        actorClientId: "actor",
        type: "NEW_FOLLOWER",
        targetType: "PROFILE",
        targetId: "actor",
      },
    )

    expect(result?.id).toBe("n-1")
    expect(repo.records).toHaveLength(1)
  })

  it("publishes the created notification after a successful create", async () => {
    const repo = new InMemoryNotificationRepository()
    const publish = vi.fn()

    const result = await createNotification(
      { repo, publish },
      {
        recipientClientId: "recipient",
        actorClientId: "actor",
        type: "COMMENT",
        targetType: "POST",
        targetId: "post-1",
      },
    )

    expect(result).not.toBeNull()
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish).toHaveBeenCalledWith("recipient", result)
  })

  it("does not publish when the notification is blocked or self", async () => {
    const repo = new InMemoryNotificationRepository()
    const publish = vi.fn()
    const blockedBetween = vi.fn().mockResolvedValue(true)

    const blocked = await createNotification(
      { repo, blockedBetween, publish },
      {
        recipientClientId: "recipient",
        actorClientId: "actor",
        type: "COMMENT",
      },
    )

    await expect(
      createNotification(
        { repo, publish },
        { recipientClientId: "c1", actorClientId: "c1", type: "NEW_FOLLOWER" },
      ),
    ).rejects.toThrow(SelfNotificationError)

    expect(blocked).toBeNull()
    expect(publish).not.toHaveBeenCalled()
  })
})

describe("listNotifications", () => {
  it("passes through to the repository", async () => {
    const repo = new InMemoryNotificationRepository()
    await repo.create({ recipientClientId: "c1", type: "NEW_FOLLOWER", actorClientId: "a1" })
    await repo.create({ recipientClientId: "c1", type: "COMMENT", actorClientId: "a2" })
    await repo.create({ recipientClientId: "c2", type: "COMMENT", actorClientId: "a3" })

    const result = await listNotifications({ repo }, "c1", { limit: 1 })

    expect(result).toHaveLength(1)
    expect(result[0].actorClientId).toBe("a2")
  })
})

describe("unreadCount", () => {
  it("passes through to the repository", async () => {
    const repo = new InMemoryNotificationRepository()
    await repo.create({ recipientClientId: "c1", type: "NEW_FOLLOWER", actorClientId: "a1" })
    await repo.create({ recipientClientId: "c1", type: "COMMENT", actorClientId: "a2" })
    await repo.markRead("n-1", "c1")

    await expect(unreadCount({ repo }, "c1")).resolves.toBe(1)
    await expect(unreadCount({ repo }, "c2")).resolves.toBe(0)
  })
})

describe("markRead", () => {
  it("marks own notification as read via the repository", async () => {
    const repo = new InMemoryNotificationRepository()
    await repo.create({ recipientClientId: "c1", type: "NEW_FOLLOWER", actorClientId: "a1" })

    const result = await markRead({ repo }, "n-1", "c1")

    expect(result?.readAt).toBeInstanceOf(Date)
  })

  it("returns null when the notification does not belong to the client", async () => {
    const repo = new InMemoryNotificationRepository()
    await repo.create({ recipientClientId: "c1", type: "NEW_FOLLOWER", actorClientId: "a1" })

    const result = await markRead({ repo }, "n-1", "someone-else")

    expect(result).toBeNull()
  })
})

describe("markAllRead", () => {
  it("passes through to the repository", async () => {
    const repo = new InMemoryNotificationRepository()
    await repo.create({ recipientClientId: "c1", type: "NEW_FOLLOWER", actorClientId: "a1" })
    await repo.create({ recipientClientId: "c1", type: "COMMENT", actorClientId: "a2" })
    await repo.create({ recipientClientId: "c2", type: "COMMENT", actorClientId: "a3" })

    const count = await markAllRead({ repo }, "c1")

    expect(count).toBe(2)
    await expect(unreadCount({ repo }, "c1")).resolves.toBe(0)
    await expect(unreadCount({ repo }, "c2")).resolves.toBe(1)
  })
})
