// @vitest-environment jsdom
/**
 * Verifies the comment form posts to the comments endpoint and clears on success.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CommentForm } from "./comment-form"

vi.mock("@/i18n/dictionary", () => ({
  t: (_locale: string, key: string) => {
    const messages: Record<string, string> = {
      "postDetail.commentPlaceholder": "Write a comment…",
      "postDetail.commentSubmit": "Comment",
      "common.error": "Something went wrong. Try again.",
    }
    return messages[key] ?? key
  },
}))

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("CommentForm", () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("posts a comment and clears the textarea on success", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "c1", body: "hello" }, 200))

    render(<CommentForm postId="p1" locale="en" />)

    const textarea = screen.getByPlaceholderText("Write a comment…") as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: "hello" } })
    fireEvent.click(screen.getByRole("button", { name: "Comment" }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(fetchMock).toHaveBeenCalledWith("/api/content/posts/p1/comments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: "hello" }),
    })
    await waitFor(() => {
      expect((screen.getByPlaceholderText("Write a comment…") as HTMLTextAreaElement).value).toBe("")
    })
  })

  it("shows an error when post fails", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "unauthorized" }, 401))

    render(<CommentForm postId="p1" locale="en" />)

    const textarea = screen.getByPlaceholderText("Write a comment…")
    fireEvent.change(textarea, { target: { value: "hello" } })
    fireEvent.click(screen.getByRole("button", { name: "Comment" }))

    await waitFor(() => {
      expect(screen.getByText("unauthorized")).toBeTruthy()
    })
  })
})
