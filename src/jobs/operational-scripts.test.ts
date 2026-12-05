import { execFile } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { afterEach, describe, expect, it } from "vitest"

const execFileAsync = promisify(execFile)
const repoRoot = process.cwd()

function createAppDir(env: string): string {
  const dir = mkdtempSync(join(tmpdir(), "67-scripts-"))
  writeFileSync(join(dir, ".env"), env)
  return dir
}

async function runScript(
  script: string,
  env: Record<string, string>,
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync("bash", [join(repoRoot, "scripts", script)], {
    cwd: repoRoot,
    env: { ...process.env, ...env },
    timeout: 15_000,
  })
}

describe("operational scripts", () => {
  const dirs: string[] = []

  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("scheduler dry-run lists the single tick target", async () => {
    const dir = createAppDir("JOBS_SECRET=test\nPORT=3000\n")
    dirs.push(dir)

    const { stdout } = await runScript("scheduler.sh", {
      APP_DIR: dir,
      ENV_FILE: join(dir, ".env"),
      DRY_RUN: "1",
    })

    expect(stdout).toContain("run tick")
    expect(stdout).toContain("/api/jobs/tick")
    expect(stdout).not.toContain("poll")
    expect(stdout).not.toContain("sync")
    expect(stdout).not.toContain("p2p")
    expect(stdout).not.toContain("expire-payments")
  })

  it("scheduler posts once to /api/jobs/tick with the jobs secret", async () => {
    const requests: Array<{ method: string; url: string; secret: string | null }> = []
    const server = createServer((req, res) => {
      requests.push({
        method: req.method ?? "",
        url: req.url ?? "",
        secret: req.headers["x-jobs-secret"] as string | null,
      })
      res.writeHead(200, { "content-type": "application/json" })
      res.end("{}")
    })
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve)
    })

    const address = server.address()
    if (!address || typeof address === "string") {
      throw new Error("test server did not bind to a TCP port")
    }

    const dir = createAppDir(`JOBS_SECRET=secret123\nPORT=${address.port}\n`)
    dirs.push(dir)

    const env = {
      BASE_URL: "/",
      APP_DIR: dir,
      ENV_FILE: join(dir, ".env"),
    }

    try {
      await runScript("scheduler.sh", env)

      const posts = requests.filter((request) => request.method === "POST")
      expect(posts).toHaveLength(1)
      expect(posts[0].url).toBe("/api/jobs/tick")
      expect(posts[0].secret).toBe("secret123")

      expect(
        requests.some((request) => request.url === "/api/jobs/poll"),
      ).toBe(false)
      expect(
        requests.some((request) => request.url === "/api/jobs/sync"),
      ).toBe(false)
      expect(
        requests.some((request) => request.url === "/api/jobs/p2p"),
      ).toBe(false)
      expect(
        requests.some((request) => request.url === "/api/jobs/expire-payments"),
      ).toBe(false)
      expect(
        requests.some((request) => request.url === "/api/jobs/catalogue-sample"),
      ).toBe(false)
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
    }
  })

  it("product migration dry-run shows the migration and sync steps", async () => {
    const dir = createAppDir("JOBS_SECRET=test\nPORT=3000\n")
    dirs.push(dir)

    const { stdout } = await runScript("migrate-products.sh", {
      BASE_URL: "/",
      APP_DIR: dir,
      ENV_FILE: join(dir, ".env"),
      DRY_RUN: "1",
    })

    expect(stdout).toContain("would run: npm run db:deploy")
    expect(stdout).toContain(
      "would POST http://127.0.0.1:3000/api/jobs/sync",
    )
  })
})
