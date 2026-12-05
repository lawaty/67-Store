import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("./instrumentation-node", () => ({
  registerNode: vi.fn(),
}))

import { register } from "./instrumentation"
import { registerNode } from "./instrumentation-node"

describe("instrumentation register", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("calls registerNode when NEXT_RUNTIME is nodejs", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs")

    await register()

    expect(registerNode).toHaveBeenCalledTimes(1)
  })

  it("does nothing when NEXT_RUNTIME is edge", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge")

    await register()

    expect(registerNode).not.toHaveBeenCalled()
  })
})
