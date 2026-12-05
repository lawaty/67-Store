import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createWorkerLoop } from "./loop"

describe("createWorkerLoop", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("runs the tick immediately on creation", async () => {
    const tick = vi.fn().mockResolvedValue(undefined)
    createWorkerLoop({ tick, intervalMs: 60_000 })

    expect(tick).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(1)
  })

  it("runs the next tick after intervalMs, not before", async () => {
    const tick = vi.fn().mockResolvedValue(undefined)
    createWorkerLoop({ tick, intervalMs: 1_000 })

    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(999)
    expect(tick).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    expect(tick).toHaveBeenCalledTimes(2)
  })

  it("catches and logs a rejected tick, then continues on the next interval", async () => {
    const failure = new Error("boom")
    const tick = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(failure)
      .mockResolvedValue(undefined)
    const logger = vi.fn()
    createWorkerLoop({ tick, intervalMs: 1_000, logger })

    await vi.advanceTimersByTimeAsync(0)
    expect(logger).toHaveBeenCalledTimes(1)
    expect(logger).toHaveBeenCalledWith("worker tick failed", failure)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(tick).toHaveBeenCalledTimes(2)
    expect(logger).toHaveBeenCalledTimes(1)
  })

  it("stop() clears the pending timer and prevents further runs", async () => {
    const tick = vi.fn().mockResolvedValue(undefined)
    const loop = createWorkerLoop({ tick, intervalMs: 1_000 })

    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(1)

    loop.stop()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(tick).toHaveBeenCalledTimes(1)
  })

  it("stop() during an in-flight tick prevents the next run from being scheduled", async () => {
    let resolveTick: (() => void) | undefined
    const tick = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveTick = resolve
        }),
    )
    const loop = createWorkerLoop({ tick, intervalMs: 1_000 })

    loop.stop()
    resolveTick?.()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(tick).toHaveBeenCalledTimes(1)
  })

  it("throws a RangeError for an invalid intervalMs", () => {
    const tick = vi.fn().mockResolvedValue(undefined)
    for (const intervalMs of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => createWorkerLoop({ tick, intervalMs })).toThrow(RangeError)
    }
    expect(tick).not.toHaveBeenCalled()
  })

  it("schedules the first run after the interval when immediate is false", async () => {
    const tick = vi.fn().mockResolvedValue(undefined)
    createWorkerLoop({ tick, intervalMs: 1_000, immediate: false })

    expect(tick).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(999)
    expect(tick).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(tick).toHaveBeenCalledTimes(1)
  })
})
