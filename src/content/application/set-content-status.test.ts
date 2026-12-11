import { describe, expect, it, vi } from "vitest"
import { setContentStatus } from "./set-content-status"
import type { ContentRepository } from "../ports/content-repository"

function makeRepo(): ContentRepository {
  return {
    createPost: vi.fn(),
    findPostById: vi.fn(),
    countPostsSince: vi.fn(),
    listFeedPosts: vi.fn(),
    createComment: vi.fn(),
    findCommentById: vi.fn(),
    listComments: vi.fn(),
    countCommentsSince: vi.fn(),
    addReaction: vi.fn(),
    removeReaction: vi.fn(),
    countReactions: vi.fn(),
    setPostStatus: vi.fn(),
    setCommentStatus: vi.fn(),
  }
}

describe("setContentStatus", () => {
  it("dispatches POST to setPostStatus", async () => {
    const repo = makeRepo()

    await setContentStatus({ repo }, { targetType: "POST", targetId: "post-1", status: "HIDDEN" })

    expect(repo.setPostStatus).toHaveBeenCalledWith("post-1", "HIDDEN")
    expect(repo.setCommentStatus).not.toHaveBeenCalled()
  })

  it("dispatches COMMENT to setCommentStatus", async () => {
    const repo = makeRepo()

    await setContentStatus(
      { repo },
      { targetType: "COMMENT", targetId: "comment-1", status: "REMOVED" },
    )

    expect(repo.setCommentStatus).toHaveBeenCalledWith("comment-1", "REMOVED")
    expect(repo.setPostStatus).not.toHaveBeenCalled()
  })

  it("can restore a post to VISIBLE", async () => {
    const repo = makeRepo()

    await setContentStatus({ repo }, { targetType: "POST", targetId: "post-2", status: "VISIBLE" })

    expect(repo.setPostStatus).toHaveBeenCalledWith("post-2", "VISIBLE")
  })
})
