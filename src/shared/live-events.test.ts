import { afterEach, describe, expect, it, vi } from "vitest"

import {
  createLiveEventBus,
  liveEvents,
  publishLiveChange,
  type LiveChange,
} from "./live-events"

const LIVE_EVENTS_KEY = Symbol.for("moba-4fun.live-events")

afterEach(() => {
  const globalStore = globalThis as unknown as Record<symbol, unknown>
  delete globalStore[LIVE_EVENTS_KEY]
  vi.restoreAllMocks()
})

describe("createLiveEventBus", () => {
  it("notifies subscribers with the right topic and increasing revision", () => {
    const bus = createLiveEventBus()
    const received: LiveChange[] = []
    bus.subscribe((change) => received.push(change))

    const first = bus.publish("products")
    const second = bus.publish("orders")

    expect(first.topic).toBe("products")
    expect(second.topic).toBe("orders")
    expect(first.revision).toBe(1)
    expect(second.revision).toBe(2)
    expect(first.revision).toBeLessThan(second.revision)
    expect(typeof first.at).toBe("number")
    expect(received).toEqual([first, second])
    expect(bus.revision()).toBe(2)
  })

  it("stops delivery after unsubscribe and unsubscribe is idempotent", () => {
    const bus = createLiveEventBus()
    const received: LiveChange[] = []
    const unsubscribe = bus.subscribe((change) => received.push(change))

    bus.publish("treasury")
    unsubscribe()
    unsubscribe()
    bus.publish("p2p")

    expect(received).toHaveLength(1)
    expect(received[0]?.topic).toBe("treasury")
  })

  it("keeps notifying later listeners when one throws", () => {
    const bus = createLiveEventBus()
    const received: LiveChange[] = []

    bus.subscribe(() => {
      throw new Error("boom")
    })
    bus.subscribe((change) => received.push(change))

    expect(() => bus.publish("workers")).not.toThrow()
    expect(received).toHaveLength(1)
    expect(received[0]?.topic).toBe("workers")
  })
})

describe("liveEvents", () => {
  it("returns the same instance across calls", () => {
    const first = liveEvents()
    const second = liveEvents()

    expect(second).toBe(first)
  })

  it("replaces a non-bus global value", () => {
    const globalStore = globalThis as unknown as Record<symbol, unknown>
    globalStore[LIVE_EVENTS_KEY] = { nope: true }

    const bus = liveEvents()

    expect(typeof bus.publish).toBe("function")
    expect(globalStore[LIVE_EVENTS_KEY]).toBe(bus)
  })
})

describe("publishLiveChange", () => {
  it("reaches a liveEvents subscriber", () => {
    const received: LiveChange[] = []
    liveEvents().subscribe((change) => received.push(change))

    publishLiveChange("coins")

    expect(received).toHaveLength(1)
    expect(received[0]?.topic).toBe("coins")
  })
})
