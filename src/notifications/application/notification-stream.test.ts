import { describe, expect, it, vi } from "vitest"
import { createNotificationStreamRegistry } from "./notification-stream"
import type { NotificationRecord } from "../ports/notification-repository"

function sample(overrides: Partial<NotificationRecord> = {}): NotificationRecord {
  return {
    id: "n1",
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

describe("createNotificationStreamRegistry", () => {
  it("delivers a published notification only to subscribers of that client", () => {
    const registry = createNotificationStreamRegistry()
    const c1a = vi.fn()
    const c1b = vi.fn()
    const c2 = vi.fn()

    registry.subscribe("c1", c1a)
    registry.subscribe("c1", c1b)
    registry.subscribe("c2", c2)

    const notification = sample({ recipientClientId: "c1" })
    registry.publish("c1", notification)

    expect(c1a).toHaveBeenCalledTimes(1)
    expect(c1a).toHaveBeenCalledWith(notification)
    expect(c1b).toHaveBeenCalledTimes(1)
    expect(c1b).toHaveBeenCalledWith(notification)
    expect(c2).not.toHaveBeenCalled()
  })

  it("stops delivery after unsubscribe", () => {
    const registry = createNotificationStreamRegistry()
    const handler = vi.fn()

    const unsubscribe = registry.subscribe("c1", handler)
    registry.publish("c1", sample({ id: "n1", recipientClientId: "c1" }))
    unsubscribe()
    registry.publish("c1", sample({ id: "n2", recipientClientId: "c1" }))

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }))
  })

  it("is safe to unsubscribe more than once", () => {
    const registry = createNotificationStreamRegistry()
    const handler = vi.fn()
    const unsubscribe = registry.subscribe("c1", handler)

    unsubscribe()
    unsubscribe()

    registry.publish("c1", sample())
    expect(handler).not.toHaveBeenCalled()
  })
})
