// @vitest-environment jsdom
/**
 * Verifies the community post card: author info, body, media, and the
 * client action row (gem/open links, copy-to-clipboard, kebab/report menu).
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { PostCard } from "./post-card"

const post = {
  id: "p1",
  author: { handle: "alice", displayName: "Alice" },
  body: "Hello world",
  mediaUrl: "https://example.com/pic.png",
  createdAt: "2026-12-01T10:00:00.000Z",
  editedAt: null,
}

const clipboardWrite = vi.fn()

beforeEach(() => {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: clipboardWrite },
    configurable: true,
    writable: true,
  })
  clipboardWrite.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("PostCard", () => {
  it("renders author, handle (ltr .num), relative time, body, and lazy media", () => {
    render(<PostCard post={post} locale="en" />)

    expect(screen.getByText("Alice")).toBeTruthy()
    const handle = screen.getByText("@alice")
    expect(handle).toBeTruthy()
    expect(handle.closest("p")?.getAttribute("dir")).toBe("ltr")
    expect(handle.closest("p")?.className).toContain("num")

    expect(screen.getByText("2026-12-01")).toBeTruthy()
    expect(screen.getByText("Hello world")).toBeTruthy()

    const img = screen.getByRole("img", { name: "Post media" })
    expect(img.getAttribute("src")).toBe("https://example.com/pic.png")
    expect(img.getAttribute("loading")).toBe("lazy")
  })

  it("omits the media image when there is no mediaUrl", () => {
    render(<PostCard post={{ ...post, mediaUrl: null }} locale="en" />)
    expect(screen.queryByRole("img")).toBeNull()
  })

  it("renders gem and open links to /post/:id", () => {
    render(<PostCard post={post} locale="en" />)

    const gem = screen.getByRole("link", { name: /Gem/i })
    expect(gem.getAttribute("href")).toBe("/post/p1")

    const open = screen.getByRole("link", { name: /Open/i })
    expect(open.getAttribute("href")).toBe("/post/p1")
  })

  it("copies the post URL to the clipboard and announces the copied status", async () => {
    render(<PostCard post={post} locale="en" />)

    const copy = screen.getByRole("button", { name: /Copy link/i })
    fireEvent.click(copy)

    await waitFor(() => {
      expect(clipboardWrite).toHaveBeenCalledWith(expect.stringContaining("/post/p1"))
    })
    await waitFor(() => {
      expect(screen.getByText("Copied")).toBeTruthy()
    })
    expect(copy.getAttribute("aria-pressed")).toBe("true")
  })

  it("opens the kebab menu and reveals the Report action", () => {
    render(<PostCard post={post} locale="en" />)

    const kebab = screen.getByRole("button", { name: /More/i })
    expect(kebab.getAttribute("aria-haspopup")).toBe("menu")
    expect(kebab.getAttribute("aria-expanded")).toBe("false")

    fireEvent.click(kebab)

    expect(kebab.getAttribute("aria-expanded")).toBe("true")
    expect(screen.getByRole("menuitem", { name: /Report/i })).toBeTruthy()
  })

  it("opens the report dialog from the kebab Report action", async () => {
    render(<PostCard post={post} locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: /More/i }))
    fireEvent.click(screen.getByRole("menuitem", { name: /Report/i }))

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeTruthy()
    })
    const dialog = screen.getByRole("dialog")
    expect(dialog.getAttribute("aria-modal")).toBe("true")
    expect(screen.getByText("Report content")).toBeTruthy()
  })
})
