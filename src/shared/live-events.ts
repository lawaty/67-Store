export type LiveTopic =
  | "products"
  | "orders"
  | "treasury"
  | "p2p"
  | "workers"
  | "coins"
  | "users"
  | "settings"
  | "promos"
  | "achievements"

export type LiveChange = {
  readonly topic: LiveTopic
  readonly revision: number
  readonly at: number
}

export type LiveEventBus = {
  publish(topic: LiveTopic): LiveChange
  subscribe(listener: (change: LiveChange) => void): () => void
  revision(): number
}

export function createLiveEventBus(): LiveEventBus {
  let revision = 0
  const listeners = new Set<(change: LiveChange) => void>()

  return {
    publish(topic) {
      revision += 1
      const change: LiveChange = { topic, revision, at: Date.now() }
      for (const listener of [...listeners]) {
        try {
          listener(change)
        } catch {
          // A throwing listener must not prevent others from running.
        }
      }
      return change
    },
    subscribe(listener) {
      listeners.add(listener)
      let active = true
      return () => {
        if (!active) return
        active = false
        listeners.delete(listener)
      }
    },
    revision() {
      return revision
    },
  }
}

const LIVE_EVENTS_KEY = Symbol.for("moba-4fun.live-events")

function isLiveEventBus(value: unknown): value is LiveEventBus {
  if (typeof value !== "object" || value === null) return false
  const candidate = value as Partial<LiveEventBus>
  return (
    typeof candidate.publish === "function" &&
    typeof candidate.subscribe === "function" &&
    typeof candidate.revision === "function"
  )
}

export function liveEvents(): LiveEventBus {
  const globalStore = globalThis as unknown as Record<symbol, unknown>
  const existing = globalStore[LIVE_EVENTS_KEY]
  if (isLiveEventBus(existing)) return existing

  const bus = createLiveEventBus()
  globalStore[LIVE_EVENTS_KEY] = bus
  return bus
}

export function publishLiveChange(topic: LiveTopic): void {
  liveEvents().publish(topic)
}
