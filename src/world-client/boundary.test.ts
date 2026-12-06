import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const ALLOWED = [
  "@/api/contracts",
  "@/app/icons",
  "@/frontend/format",
  "@/frontend/player-check",
  "@/i18n/dictionary",
  "@/i18n/locale",
  "@/shared/brand",
]

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

describe("world client boundary", () => {
  it("imports only API contracts and declared shared leaves from the main app", () => {
    const root = join(process.cwd(), "src/world-client")
    const offenders: string[] = []
    for (const file of files(root)) {
      if (file.endsWith("boundary.test.ts")) continue
      const source = readFileSync(file, "utf8")
      for (const match of source.matchAll(/from\s+"(@\/[^"]+)"/g)) {
        const specifier = match[1]
        if (!ALLOWED.some((allowed) => specifier === allowed || specifier.startsWith(`${allowed}/`))) {
          offenders.push(`${file}: ${specifier}`)
        }
      }
      if (source.includes("@/frontend/server") || source.includes("@/i18n/server") || source.includes("next/headers")) {
        offenders.push(`${file}: server-only import`)
      }
    }
    expect(offenders).toEqual([])
  })
})
