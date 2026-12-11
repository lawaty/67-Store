// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

vi.mock("./post-composer", () => ({
  PostComposer: ({ onPosted }: { onPosted?: () => void }) => (
    <button type="button" onClick={() => onPosted?.()}>
      Post
    </button>
  ),
}))

import { MobileCompose } from "./mobile-compose"

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
}

describe("MobileCompose", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn())
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    document.body.style.overflow = ""
  })

  it("opens sheet on FAB click and closes on Escape", () => {
    render(<MobileCompose locale="en" />)
    const fab = document.querySelector(".fab") as HTMLButtonElement
    expect(fab).toBeTruthy()
    fireEvent.click(fab)
    expect(document.querySelector(".sheet")).toBeTruthy()
    fireEvent.keyDown(document, { key: "Escape" })
    expect(document.querySelector(".sheet")).toBeNull()
  })

  it("closes after posted", async () => {
    render(<MobileCompose locale="en" />)
    const fab = document.querySelector(".fab") as HTMLButtonElement
    fireEvent.click(fab)
    expect(document.querySelector(".sheet")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Post" }))
    await waitFor(() => {
      expect(document.querySelector(".sheet")).toBeNull()
    })
  })
})
