import { describe, expect, it } from "vitest"
import type {
  NewNotification,
  NotificationRecord,
  NotificationRepository,
} from "@/notifications"
import { createNotificationsApi } from "./notifications"

class InMemoryNotificationRepo implements NotificationRepository {
  private seq = 0
  private readonly rows: NotificationRecord[] = []

  async create(input: NewNotification): Promise<NotificationRecord> {
    this.seq += 1
    const row: NotificationRecord = {
      id: `n-${this.seq}`,
      recipientClientId: input.recipientClientId,
      type: input.type,
      actorClientId: input.actorClientId ?? null,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      readAt: null,
      createdAt: new Date(`2026-01-01T00:00:0${this.seq}.000Z`),
    }
    this.rows.push(row)
    return row
  }

  async listForRecipient(clientId: string, options?: { limit?: number }): Promise<NotificationRecord[]> {
    const filtered = this.rows
      .filter((r) => r.recipientClientId === clientId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    return options?.limit !== undefined ? filtered.slice(0, options.limit) : filtered
  }

  async unreadCount(clientId: string): Promise<number> {
    return this.rows.filter((r) => r.recipientClientId === clientId && r.readAt === null).length
  }

  async markRead(id: string, clientId: string): Promise<NotificationRecord | null> {
    const row = this.rows.find((r) => r.id === id)
    if (!row || row.recipientClientId !== clientId) return null
    if (row.readAt === null) row.readAt = new Date("2026-01-02T00:00:00.000Z")
    return row
  }

  async markAllRead(clientId: string): Promise<number> {
    let count = 0
    for (const row of this.rows) {
      if (row.recipientClientId === clientId && row.readAt === null) {
        row.readAt = new Date("2026-01-02T00:00:00.000Z")
        count += 1
      }
    }
    return count
  }

  seed(row: NotificationRecord): void {
    this.rows.push(row)
  }
}

function sample(overrides: Partial<NotificationRecord> = {}): NotificationRecord {
  return {
    id: "n-seed",
    recipientClientId: "c1",
    type: "NEW_FOLLOWER",
    actorClientId: "c2",
    targetType: "PROFILE",
    targetId: "c2",
    readAt: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  }
}

describe("createNotificationsApi", () => {
  it("lists notifications for the client as DTOs (newest first) and respects limit", async () => {
    const repo = new InMemoryNotificationRepo()
    repo.seed(sample({ id: "n1", recipientClientId: "c1", createdAt: new Date("2026-01-01T00:00:01.000Z") }))
    repo.seed(sample({ id: "n2", recipientClientId: "c1", createdAt: new Date("2026-01-01T00:00:02.000Z") }))
    repo.seed(sample({ id: "n3", recipientClientId: "other", createdAt: new Date("2026-01-01T00:00:03.000Z") }))
    const api = createNotificationsApi({ repo })

    const all = await api.list("c1")
    const limited = await api.list("c1", 1)

    expect(all.map((n) => n.id)).toEqual(["n2", "n1"])
    expect(limited.map((n) => n.id)).toEqual(["n2"])
    expect(all[0]).toEqual({
      id: "n2",
      type: "NEW_FOLLOWER",
      actorClientId: "c2",
      targetType: "PROFILE",
      targetId: "c2",
      readAt: null,
      createdAt: "2026-01-01T00:00:02.000Z",
    })
    expect("recipientClientId" in (all[0] as object)).toBe(false)
  })

  it("returns unread count for the client", async () => {
    const repo = new InMemoryNotificationRepo()
    repo.seed(sample({ id: "n1", recipientClientId: "c1", readAt: null }))
    repo.seed(sample({ id: "n2", recipientClientId: "c1", readAt: new Date("2026-01-01T01:00:00.000Z") }))
    repo.seed(sample({ id: "n3", recipientClientId: "c1", readAt: null }))
    repo.seed(sample({ id: "n4", recipientClientId: "other", readAt: null }))
    const api = createNotificationsApi({ repo })

    await expect(api.unreadCount("c1")).resolves.toBe(2)
    await expect(api.unreadCount("other")).resolves.toBe(1)
  })

  it("marks a notification read when owned by the caller", async () => {
    const repo = new InMemoryNotificationRepo()
    repo.seed(sample({ id: "n1", recipientClientId: "c1", readAt: null }))
    const api = createNotificationsApi({ repo })

    const result = await api.markRead("n1", "c1")

    expect(result).not.toBeNull()
    expect(result?.id).toBe("n1")
    expect(result?.readAt).toBe("2026-01-02T00:00:00.000Z")
    await expect(api.unreadCount("c1")).resolves.toBe(0)
  })

  it("returns null when marking a foreign or missing notification", async () => {
    const repo = new InMemoryNotificationRepo()
    repo.seed(sample({ id: "n1", recipientClientId: "c1", readAt: null }))
    const api = createNotificationsApi({ repo })

    await expect(api.markRead("n1", "intruder")).resolves.toBeNull()
    await expect(api.markRead("missing", "c1")).resolves.toBeNull()
    // original still unread
    await expect(api.unreadCount("c1")).resolves.toBe(1)
  })

  it("marks all read and returns the count", async () => {
    const repo = new InMemoryNotificationRepo()
    repo.seed(sample({ id: "n1", recipientClientId: "c1", readAt: null }))
    repo.seed(sample({ id: "n2", recipientClientId: "c1", readAt: null }))
    repo.seed(sample({ id: "n3", recipientClientId: "c1", readAt: new Date("2026-01-01T01:00:00.000Z") }))
    repo.seed(sample({ id: "n4", recipientClientId: "other", readAt: null }))
    const api = createNotificationsApi({ repo })

    await expect(api.markAllRead("c1")).resolves.toBe(2)
    await expect(api.unreadCount("c1")).resolves.toBe(0)
    await expect(api.unreadCount("other")).resolves.toBe(1)
  })
})
