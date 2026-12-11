// @vitest-environment jsdom
/**
 * Verifies the post composer: posts body/mediaUrl, disables while pending,
 * clears on success, and shows an error on failure.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { PostComposer } from "./post-composer"

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("PostComposer", () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("posts body and mediaUrl, disables while pending, clears on success", async () => {
    let resolveFetch!: (value: Response) => void
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve
        }),
    )

    render(<PostComposer locale="en" />)

    const textarea = screen.getByLabelText("Post body") as HTMLTextAreaElement
    const media = screen.getByLabelText("Image URL (optional)") as HTMLInputElement
    const submit = screen.getByRole("button", { name: "Post" })

    fireEvent.change(textarea, { target: { value: "Hello feed" } })
    fireEvent.change(media, { target: { value: "https://example.com/pic.png" } })
    fireEvent.click(submit)

    // pending state
    expect(screen.getByRole("button", { name: "Posting…" }).hasAttribute("disabled")).toBe(true)
    expect(textarea.disabled).toBe(true)
    expect(media.disabled).toBe(true)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/content/posts")
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: "Hello feed", mediaUrl: "https://example.com/pic.png" }),
    })

    resolveFetch(jsonResponse({ id: "p1" }, 200))

    await waitFor(() => {
      expect((screen.getByLabelText("Post body") as HTMLTextAreaElement).value).toBe("")
    })
    expect((screen.getByLabelText("Image URL (optional)") as HTMLInputElement).value).toBe("")
    expect(screen.getByRole("button", { name: "Post" }).hasAttribute("disabled")).toBe(false)
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("sends null mediaUrl when image URL is empty and shows error on failure", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "invalid" }, 400))

    render(<PostComposer locale="en" />)

    fireEvent.change(screen.getByLabelText("Post body"), { target: { value: "Hi" } })
    fireEvent.click(screen.getByRole("button", { name: "Post" }))

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Something went wrong")
    })

    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({ body: "Hi", mediaUrl: null }),
    })

    // values preserved on error
    expect((screen.getByLabelText("Post body") as HTMLTextAreaElement).value).toBe("Hi")
    expect(screen.getByRole("button", { name: "Post" }).hasAttribute("disabled")).toBe(false)
  })
})
