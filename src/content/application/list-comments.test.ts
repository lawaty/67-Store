import { describe, expect, test, vi } from "vitest"
import { listComments } from "./list-comments"
import type { CommentRecord, ContentRepository } from "../ports/content-repository"

const baseComment = (overrides: Partial<CommentRecord> = {}): CommentRecord => ({
  id: "comment-1",
  postId: "post-1",
  authorClientId: "client-2",
  body: "nice post",
  status: "VISIBLE",
  createdAt: new Date("2026-01-01T01:00:00.000Z"),
  ...overrides,
})

describe("listComments", () => {
  test("returns only VISIBLE comments", async () => {
    const comments: CommentRecord[] = [
      baseComment({ id: "c1", status: "VISIBLE" }),
      baseComment({ id: "c2", status: "HIDDEN" }),
      baseComment({ id: "c3", status: "REMOVED" }),
      baseComment({ id: "c4", status: "VISIBLE" }),
    ]
    const repo = {
      listComments: vi.fn().mockResolvedValue(comments),
    } as unknown as ContentRepository

    const result = await listComments({ repo }, "post-1")

    expect(repo.listComments).toHaveBeenCalledWith("post-1")
    expect(result.map((c) => c.id)).toEqual(["c1", "c4"])
  })
})
