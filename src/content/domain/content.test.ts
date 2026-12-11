import { describe, expect, it } from "vitest"

import {
  COMMENT_MAX_LENGTH,
  ContentStatusError,
  ContentValidationError,
  POST_MAX_LENGTH,
  assertCanComment,
  assertCommentBody,
  assertPostBody,
  assertReactionTarget,
  normalizeBody,
} from "./content"

describe("normalizeBody", () => {
  it("trims surrounding whitespace", () => {
    expect(normalizeBody("  hello world  ")).toBe("hello world")
  })

  it("preserves inner whitespace", () => {
    expect(normalizeBody("  hello   world  ")).toBe("hello   world")
  })
})

describe("assertPostBody", () => {
  it("returns the normalized body", () => {
    expect(assertPostBody("  hello  ")).toBe("hello")
  })

  it("rejects an empty body", () => {
    expect(() => assertPostBody("")).toThrow(ContentValidationError)
    expect(() => assertPostBody("   ")).toThrow(
      new ContentValidationError("Post body must not be empty"),
    )
  })

  it("accepts a body at the max length", () => {
    const body = "a".repeat(POST_MAX_LENGTH)
    expect(assertPostBody(body)).toBe(body)
  })

  it("rejects a body over the max length", () => {
    const body = "a".repeat(POST_MAX_LENGTH + 1)
    expect(() => assertPostBody(body)).toThrow(ContentValidationError)
    expect(() => assertPostBody(body)).toThrow(
      new ContentValidationError(
        `Post body must be at most ${POST_MAX_LENGTH} characters`,
      ),
    )
  })

  it("measures length after normalization", () => {
    const body = "  " + "a".repeat(POST_MAX_LENGTH) + "  "
    expect(assertPostBody(body)).toBe("a".repeat(POST_MAX_LENGTH))
  })
})

describe("assertCommentBody", () => {
  it("returns the normalized body", () => {
    expect(assertCommentBody("  hi  ")).toBe("hi")
  })

  it("rejects an empty body", () => {
    expect(() => assertCommentBody("")).toThrow(ContentValidationError)
    expect(() => assertCommentBody("   ")).toThrow(
      new ContentValidationError("Comment body must not be empty"),
    )
  })

  it("accepts a body at the max length", () => {
    const body = "a".repeat(COMMENT_MAX_LENGTH)
    expect(assertCommentBody(body)).toBe(body)
  })

  it("rejects a body over the max length", () => {
    const body = "a".repeat(COMMENT_MAX_LENGTH + 1)
    expect(() => assertCommentBody(body)).toThrow(ContentValidationError)
    expect(() => assertCommentBody(body)).toThrow(
      new ContentValidationError(
        `Comment body must be at most ${COMMENT_MAX_LENGTH} characters`,
      ),
    )
  })
})

describe("assertCanComment", () => {
  it("allows commenting on a VISIBLE post", () => {
    expect(() => assertCanComment("VISIBLE")).not.toThrow()
  })

  it("rejects commenting on a HIDDEN post", () => {
    expect(() => assertCanComment("HIDDEN")).toThrow(ContentStatusError)
    expect(() => assertCanComment("HIDDEN")).toThrow(
      new ContentStatusError("Comments are allowed only on VISIBLE content"),
    )
  })

  it("rejects commenting on a REMOVED post", () => {
    expect(() => assertCanComment("REMOVED")).toThrow(ContentStatusError)
  })
})

describe("assertReactionTarget", () => {
  it("accepts a post target only", () => {
    expect(() => assertReactionTarget({ postId: "post-1" })).not.toThrow()
  })

  it("accepts a comment target only", () => {
    expect(() => assertReactionTarget({ commentId: "comment-1" })).not.toThrow()
  })

  it("accepts when the other target is null", () => {
    expect(() =>
      assertReactionTarget({ postId: "post-1", commentId: null }),
    ).not.toThrow()
    expect(() =>
      assertReactionTarget({ postId: null, commentId: "comment-1" }),
    ).not.toThrow()
  })

  it("accepts when the other target is undefined", () => {
    expect(() =>
      assertReactionTarget({ postId: "post-1", commentId: undefined }),
    ).not.toThrow()
  })

  it("rejects when both targets are provided", () => {
    expect(() =>
      assertReactionTarget({ postId: "post-1", commentId: "comment-1" }),
    ).toThrow(ContentValidationError)
    expect(() =>
      assertReactionTarget({ postId: "post-1", commentId: "comment-1" }),
    ).toThrow(
      new ContentValidationError(
        "Reaction target must reference exactly one of postId or commentId",
      ),
    )
  })

  it("rejects when neither target is provided", () => {
    expect(() => assertReactionTarget({})).toThrow(ContentValidationError)
    expect(() => assertReactionTarget({ postId: null, commentId: null })).toThrow(
      ContentValidationError,
    )
  })

  it("rejects empty-string targets", () => {
    expect(() => assertReactionTarget({ postId: "" })).toThrow(
      ContentValidationError,
    )
    expect(() => assertReactionTarget({ commentId: "   " })).toThrow(
      ContentValidationError,
    )
    expect(() =>
      assertReactionTarget({ postId: "", commentId: "" }),
    ).toThrow(ContentValidationError)
  })
})

describe("constants", () => {
  it("exposes the post and comment length limits", () => {
    expect(POST_MAX_LENGTH).toBe(2000)
    expect(COMMENT_MAX_LENGTH).toBe(1000)
  })
})

describe("error types", () => {
  it("uses the expected error names", () => {
    expect(new ContentValidationError("x").name).toBe("ContentValidationError")
    expect(new ContentStatusError("x").name).toBe("ContentStatusError")
  })
})
