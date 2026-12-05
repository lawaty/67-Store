// @vitest-environment jsdom
import React from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render } from "@testing-library/react"
import { LiveRefreshProvider, useLiveChanges } from "./live-refresh"

const nav = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: nav.refresh, push: vi.fn(), replace: vi.fn() }),
}))

class FakeEventSource {
  static instances: FakeEventSource[] = []
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 2

  url: string
  readyState = FakeEventSource.OPEN
  onerror: ((ev: Event) => void) | null = null
  onopen: ((ev: Event) => void) | null = null
  private listeners = new Map<string, Set<(ev: MessageEvent) => void>>()
  closed = false

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  addEventListener(type: string, listener: (ev: MessageEvent) => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(listener)
  }

  removeEventListener(type: string, listener: (ev: MessageEvent) => void) {
    this.listeners.get(type)?.delete(listener)
  }

  dispatch(type: string, data = "{}") {
    const ev = { data } as MessageEvent
    for (const l of this.listeners.get(type) ?? []) l(ev)
  }

  close() {
    this.closed = true
    this.readyState = FakeEventSource.CLOSED
  }
}

function Probe() {
  useLiveChanges()
  return null
}

describe("LiveRefreshProvider", () => {
  let originalVisibilityDescriptor: PropertyDescriptor | undefined

  beforeEach(() => {
    FakeEventSource.instances = []
    nav.refresh.mockReset()
    vi.stubGlobal("EventSource", FakeEventSource as unknown as typeof EventSource)
    originalVisibilityDescriptor = Object.getOwnPropertyDescriptor(document, "visibilityState")
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.useRealTimers()
    if (originalVisibilityDescriptor) {
      Object.defineProperty(document, "visibilityState", originalVisibilityDescriptor)
    } else {
      // reset to default visible behavior by deleting override if any
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (document as any).visibilityState
    }
  })

  function setVisibility(state: "visible" | "hidden") {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state })
  }

  it("a change event triggers router.refresh() after debounce", async () => {
    vi.useFakeTimers()
    setVisibility("visible")
    render(
      <LiveRefreshProvider>
        <Probe />
      </LiveRefreshProvider>,
    )
    expect(FakeEventSource.instances).toHaveLength(1)
    const es = FakeEventSource.instances[0]

    await act(async () => {
      es.dispatch("change", JSON.stringify({ topic: "orders", revision: 1, at: "x" }))
    })
    expect(nav.refresh).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(400)
    })
    expect(nav.refresh).toHaveBeenCalledTimes(1)
  })

  it("does not refresh while hidden, then refreshes once on visibility", async () => {
    vi.useFakeTimers()
    setVisibility("hidden")
    render(
      <LiveRefreshProvider>
        <Probe />
      </LiveRefreshProvider>,
    )
    const es = FakeEventSource.instances[0]

    await act(async () => {
      es.dispatch("change", JSON.stringify({ topic: "orders", revision: 1, at: "x" }))
      vi.advanceTimersByTime(400)
    })
    expect(nav.refresh).not.toHaveBeenCalled()

    setVisibility("visible")
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(nav.refresh).toHaveBeenCalledTimes(1)
  })
})
