import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const tick = vi.fn().mockResolvedValue({})

vi.mock("@/api/container", () => ({
  getContainer: vi.fn(() => ({ tick })),
}))

vi.mock("@/workers", () => ({
  createWorkerLoop: vi.fn(() => ({ stop: vi.fn() })),
}))

import { registerNode } from "./instrumentation-node"
import { getContainer } from "@/api/container"
import { createWorkerLoop } from "@/workers"

const WORKER_LOOP_KEY = Symbol.for("moba-4fun.worker-loop")

function stubBootableEnv(overrides: Record<string, string> = {}): void {
  vi.stubEnv("G2BULK_API_KEY", "test-key")
  vi.stubEnv("NEXT_PHASE", "")
  vi.stubEnv("NODE_ENV", "production")
  vi.stubEnv("VITEST", "")
  vi.stubEnv("WORKERS_AUTOSTART", "")
  vi.stubEnv("WORKERS_TICK_INTERVAL_MS", "60000")
  for (const [key, value] of Object.entries(overrides)) {
    vi.stubEnv(key, value)
  }
}

describe("instrumentation-node registerNode", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    delete (globalThis as Record<symbol, unknown>)[WORKER_LOOP_KEY]
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    delete (globalThis as Record<symbol, unknown>)[WORKER_LOOP_KEY]
  })

  it("starts the loop once with correct tick wiring on happy path", async () => {
    stubBootableEnv()

    await registerNode()

    expect(createWorkerLoop).toHaveBeenCalledTimes(1)
    const arg = vi.mocked(createWorkerLoop).mock.calls[0][0]
    expect(arg.intervalMs).toBe(60_000)

    await arg.tick()
    expect(getContainer).toHaveBeenCalled()
    expect(tick).toHaveBeenCalledTimes(1)
  })

  it("is a no-op on second registerNode while the global loop exists", async () => {
    stubBootableEnv()

    await registerNode()
    await registerNode()

    expect(createWorkerLoop).toHaveBeenCalledTimes(1)
  })

  it("does not start loop when WORKERS_AUTOSTART is false", async () => {
    stubBootableEnv({ WORKERS_AUTOSTART: "false" })

    await registerNode()

    expect(createWorkerLoop).not.toHaveBeenCalled()
  })

  it("does not start loop during the production build phase", async () => {
    stubBootableEnv({ NEXT_PHASE: "phase-production-build" })

    await registerNode()

    expect(createWorkerLoop).not.toHaveBeenCalled()
  })

  it("uses a configured tick interval", async () => {
    stubBootableEnv({ WORKERS_TICK_INTERVAL_MS: "120000" })

    await registerNode()

    expect(vi.mocked(createWorkerLoop).mock.calls[0][0].intervalMs).toBe(120_000)
  })

  it("does not start loop when NODE_ENV is test", async () => {
    stubBootableEnv({ NODE_ENV: "test", VITEST: "" })

    await registerNode()

    expect(createWorkerLoop).not.toHaveBeenCalled()
  })

  it("falls back to 60_000 for invalid WORKERS_TICK_INTERVAL_MS values", async () => {
    stubBootableEnv({ WORKERS_TICK_INTERVAL_MS: "abc" })
    await registerNode()

    expect(vi.mocked(createWorkerLoop).mock.calls[0][0].intervalMs).toBe(60_000)

    vi.clearAllMocks()
    delete (globalThis as Record<symbol, unknown>)[WORKER_LOOP_KEY]

    stubBootableEnv({ WORKERS_TICK_INTERVAL_MS: "0" })
    await registerNode()

    expect(vi.mocked(createWorkerLoop).mock.calls[0][0].intervalMs).toBe(60_000)
  })
})
