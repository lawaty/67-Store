/**
 * Node-only instrumentation logic. Started by `src/instrumentation.ts` only
 * when `NEXT_RUNTIME === "nodejs"`, so the edge build never resolves the
 * Node-only modules pulled in here.
 */

const WORKER_LOOP_KEY = Symbol.for("moba-4fun.worker-loop")

export async function registerNode(): Promise<void> {
  if (process.env.NEXT_PHASE === "phase-production-build") return
  if (process.env.NODE_ENV === "test" || process.env.VITEST) return

  const globalStore = globalThis as unknown as Record<symbol, unknown>
  if (globalStore[WORKER_LOOP_KEY]) return

  try {
    const [{ readEnv }, { getContainer }, { createWorkerLoop }] = await Promise.all([
      import("@/env"),
      import("@/api/container"),
      import("@/workers"),
    ])
    const env = readEnv(process.env as Record<string, string | undefined>)
    if (!env.workersAutostart) return
    const loop = createWorkerLoop({
      tick: () => getContainer().tick(),
      intervalMs: env.workersTickIntervalMs,
      logger: (message, error) => console.error(message, error),
    })
    globalStore[WORKER_LOOP_KEY] = loop
  } catch (error) {
    console.error("Failed to start the in-process worker loop", error)
  }
}
