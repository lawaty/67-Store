// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"

class MockEventSource {
  static instances: MockEventSource[] = []
  url: string
  listeners: Record<string, Array<(e: any) => void>> = {}
  onmessage: ((e: any) => void) | null = null
  onerror: ((e: any) => void) | null = null
  closed = false
  constructor(url: string) {
    this.url = url
    MockEventSource.instances.push(this)
  }
  addEventListener(type: string, cb: (e: any) => void) {
    (this.listeners[type] ??= []).push(cb)
  }
  removeEventListener(type: string, cb: (e: any) => void) {
    this.listeners[type] = (this.listeners[type] ?? []).filter((x) => x !== cb)
  }
  dispatch(type: string, event?: any) {
    const ev = event ?? new Event(type)
    ;(this.listeners[type] ?? []).forEach((cb) => cb(ev))
    if (type === "message" && this.onmessage) this.onmessage(ev)
  }
  close() {
    this.closed = true
  }
}

vi.stubGlobal("EventSource", MockEventSource as any)

const fetchMock = vi.fn()
vi.stubGlobal("fetch", fetchMock)

import { UnreadBadge } from "./unread-badge"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  MockEventSource.instances = []
})

describe("UnreadBadge", () => {
  it("renders the initial count", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ count: 3 }) })
    render(<UnreadBadge initialCount={3} />)

    expect(screen.getByText("3")).toBeTruthy()
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  })

  it("renders nothing when count is 0", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ count: 0 }) })
    const { container } = render(<UnreadBadge initialCount={0} />)

    expect(container.textContent).toBe("")
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  })

  it("treats 401 as zero", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) })
    const { container } = render(<UnreadBadge initialCount={5} />)

    await waitFor(() => expect(container.textContent).toBe(""))
  })

  it("refetches on SSE message", async () => {
    let calls = 0
    fetchMock.mockImplementation(async () => {
      calls += 1
      return { ok: true, status: 200, json: async () => ({ count: calls === 1 ? 1 : 4 }) }
    })

    render(<UnreadBadge initialCount={1} />)

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    const es = MockEventSource.instances[0]
    expect(es).toBeTruthy()
    es.dispatch("message")

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), { timeout: 1000 })
    await waitFor(() => expect(screen.getByText("4")).toBeTruthy(), { timeout: 1000 })
  })

  it("caps count at 99+", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ count: 150 }) })
    render(<UnreadBadge initialCount={150} />)

    await waitFor(() => expect(screen.getByText("99+")).toBeTruthy())
  })

  it("cleans up EventSource on unmount", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ count: 1 }) })
    const { unmount } = render(<UnreadBadge initialCount={1} />)

    await waitFor(() => expect(MockEventSource.instances.length).toBe(1))
    const es = MockEventSource.instances[0]
    unmount()
    expect(es.closed).toBe(true)
  })

  it("falls back to polling when EventSource errors", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ count: 2 }) })
    render(<UnreadBadge initialCount={2} />)

    await waitFor(() => expect(MockEventSource.instances.length).toBe(1))
    const es = MockEventSource.instances[0]
    es.onerror?.(new Event("error"))
    // after error, instance closed
    expect(es.closed).toBe(true)
  })
})
