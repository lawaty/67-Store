import type { WorkerRegistry } from "./tick"

export function createWorkerRegistry(deps: {
  poll: () => Promise<unknown>
  sync: () => Promise<unknown>
  p2p: () => Promise<unknown>
  expirePayments: () => Promise<unknown>
  sampleCatalogue: () => Promise<unknown>
}): WorkerRegistry {
  return {
    poll: deps.poll,
    sync: deps.sync,
    p2p: deps.p2p,
    "expire-payments": deps.expirePayments,
    "catalogue-sample": deps.sampleCatalogue,
  }
}
