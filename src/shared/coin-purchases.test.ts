import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { coinPurchasesEnabled } from "./coin-purchases"

let dir: string
let previous: string | undefined

beforeEach(() => {
  previous = process.env.COIN_PURCHASES_FILE
  dir = mkdtempSync(join(tmpdir(), "coin-purchases-"))
  process.env.COIN_PURCHASES_FILE = "/nonexistent/coin-purchases-enabled"
})

afterEach(() => {
  if (previous === undefined) delete process.env.COIN_PURCHASES_FILE
  else process.env.COIN_PURCHASES_FILE = previous
  rmSync(dir, { recursive: true, force: true })
})

describe("coinPurchasesEnabled", () => {
  it("missing file + coinPurchasesEnabled: false → false (default OFF)", () => {
    expect(coinPurchasesEnabled(false)).toBe(false)
  })

  it("missing file + coinPurchasesEnabled: true → true (env fallback)", () => {
    expect(coinPurchasesEnabled(true)).toBe(true)
  })

  it('file containing "true" → true (even with env false)', () => {
    const file = join(dir, "flag")
    writeFileSync(file, "true")
    process.env.COIN_PURCHASES_FILE = file
    expect(coinPurchasesEnabled(false)).toBe(true)
  })

  it('file containing "false" → false (even with env true)', () => {
    const file = join(dir, "flag")
    writeFileSync(file, "false")
    process.env.COIN_PURCHASES_FILE = file
    expect(coinPurchasesEnabled(true)).toBe(false)
  })

  it('malformed content e.g. "on" → falls back to env value', () => {
    const file = join(dir, "flag")
    writeFileSync(file, "on")
    process.env.COIN_PURCHASES_FILE = file
    expect(coinPurchasesEnabled(true)).toBe(true)
    expect(coinPurchasesEnabled(false)).toBe(false)
  })

  it("a second file path/content after changing COIN_PURCHASES_FILE is read correctly", () => {
    const first = join(dir, "first")
    writeFileSync(first, "false")
    process.env.COIN_PURCHASES_FILE = first
    expect(coinPurchasesEnabled(true)).toBe(false)

    const second = join(dir, "second")
    writeFileSync(second, "true")
    process.env.COIN_PURCHASES_FILE = second
    expect(coinPurchasesEnabled(false)).toBe(true)
  })

  it("an mtime/content change is picked up on the same file path", () => {
    const file = join(dir, "flag")
    writeFileSync(file, "true")
    process.env.COIN_PURCHASES_FILE = file
    expect(coinPurchasesEnabled(false)).toBe(true)

    writeFileSync(file, "false")
    const future = new Date(Date.now() + 2000)
    utimesSync(file, future, future)
    expect(coinPurchasesEnabled(true)).toBe(false)
  })
})
