import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { isCostLedgerEnabled, isIngestEnabled, isSocialEnabled } from "./flags"

const CASES = [
  { name: "isSocialEnabled", fn: isSocialEnabled, fileEnvKey: "SOCIAL_ENABLED" },
  { name: "isIngestEnabled", fn: isIngestEnabled, fileEnvKey: "INGEST_ENABLED" },
  { name: "isCostLedgerEnabled", fn: isCostLedgerEnabled, fileEnvKey: "COST_LEDGER_ENABLED" },
] as const

let dir: string
const previous: Record<string, string | undefined> = {}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "flags-"))
  for (const c of CASES) {
    previous[c.fileEnvKey] = process.env[c.fileEnvKey]
    process.env[c.fileEnvKey] = "/nonexistent/" + c.fileEnvKey.toLowerCase()
  }
})

afterEach(() => {
  for (const c of CASES) {
    const prev = previous[c.fileEnvKey]
    if (prev === undefined) delete process.env[c.fileEnvKey]
    else process.env[c.fileEnvKey] = prev
  }
  rmSync(dir, { recursive: true, force: true })
})

describe("product flags", () => {
  for (const c of CASES) {
    describe(c.name, () => {
      it("defaults to false when neither file nor env value is set", () => {
        expect(c.fn(false)).toBe(false)
      })

      it("falls back to env value when file is absent", () => {
        expect(c.fn(true)).toBe(true)
      })

      it('returns true when flag file contains "true"', () => {
        const file = join(dir, c.fileEnvKey)
        writeFileSync(file, "true")
        process.env[c.fileEnvKey] = file
        expect(c.fn(false)).toBe(true)
      })

      it("normalises file content (TRUE / padded)", () => {
        const file = join(dir, c.fileEnvKey)
        writeFileSync(file, "TRUE")
        process.env[c.fileEnvKey] = file
        expect(c.fn(false)).toBe(true)

        writeFileSync(file, " true \n")
        process.env[c.fileEnvKey] = file
        expect(c.fn(false)).toBe(true)
      })
    })
  }
})
