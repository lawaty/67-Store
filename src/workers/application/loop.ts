/**
 * In-process worker loop. Runs the tick immediately (unless disabled), waits
 * for it, then schedules the next run after `intervalMs`. Recursive
 * `setTimeout` is used instead of `setInterval` so a slow tick cannot overlap
 * itself. A rejected tick is logged and never becomes an unhandled rejection.
 */

export type WorkerLoop = { stop(): void }

export type WorkerLoopOptions = {
  tick: () => Promise<unknown>
  intervalMs?: number
  logger?: (message: string, error: unknown) => void
  setTimeoutFn?: (fn: () => void, ms: number) => unknown
  clearTimeoutFn?: (handle: unknown) => void
  immediate?: boolean
}

export function createWorkerLoop(options: WorkerLoopOptions): WorkerLoop {
  const {
    tick,
    intervalMs = 60_000,
    logger = console.error,
    setTimeoutFn = (fn: () => void, ms: number): unknown => globalThis.setTimeout(fn, ms),
    clearTimeoutFn = (handle: unknown): void => {
      globalThis.clearTimeout(handle as Parameters<typeof globalThis.clearTimeout>[0])
    },
    immediate = true,
  } = options

  if (!Number.isInteger(intervalMs) || !Number.isFinite(intervalMs) || intervalMs <= 0) {
    throw new RangeError(`intervalMs must be a positive finite integer, got ${String(intervalMs)}`)
  }

  let stopped = false
  let timer: unknown

  function scheduleNext(): void {
    if (stopped) return
    timer = setTimeoutFn(() => {
      timer = undefined
      void runOnce()
    }, intervalMs)
  }

  async function runOnce(): Promise<void> {
    if (stopped) return
    try {
      await tick()
    } catch (error) {
      logger("worker tick failed", error)
    } finally {
      scheduleNext()
    }
  }

  if (immediate) {
    void runOnce()
  } else {
    scheduleNext()
  }

  return {
    stop(): void {
      stopped = true
      if (timer !== undefined) {
        clearTimeoutFn(timer)
        timer = undefined
      }
    },
  }
}
