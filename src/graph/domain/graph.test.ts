import { describe, expect, it } from "vitest"

import {
  SelfEdgeError,
  assertDistinct,
  blockedBetween,
  hiddenAuthorIds,
  visibleAuthorIds,
  type BlockEdge,
  type FollowEdge,
  type MuteEdge,
} from "./graph"

describe("assertDistinct", () => {
  it("throws SelfEdgeError when actor and target are the same", () => {
    expect(() => assertDistinct("u1", "u1")).toThrow(SelfEdgeError)
  })

  it("throws an Error with name SelfEdgeError", () => {
    try {
      assertDistinct("u1", "u1")
      throw new Error("expected assertDistinct to throw")
    } catch (error) {
      expect(error).toBeInstanceOf(Error)
      expect((error as Error).name).toBe("SelfEdgeError")
    }
  })

  it("does nothing when actor and target differ", () => {
    expect(() => assertDistinct("u1", "u2")).not.toThrow()
  })
})

describe("blockedBetween", () => {
  const blocks: ReadonlyArray<BlockEdge> = [
    { blockerId: "a", blockedId: "b" },
  ]

  it("returns true when a blocked b", () => {
    expect(blockedBetween("a", "b", blocks)).toBe(true)
  })

  it("returns true when b blocked a (either direction)", () => {
    expect(blockedBetween("b", "a", blocks)).toBe(true)
  })

  it("returns false when no block exists between users", () => {
    expect(blockedBetween("a", "c", blocks)).toBe(false)
  })

  it("returns false for empty inputs", () => {
    expect(blockedBetween("a", "b", [])).toBe(false)
  })
})

describe("hiddenAuthorIds", () => {
  it("includes users blocked in either direction", () => {
    const blocks: ReadonlyArray<BlockEdge> = [
      { blockerId: "viewer", blockedId: "blocked-by-viewer" },
      { blockerId: "blocked-viewer", blockedId: "viewer" },
    ]
    const hidden = hiddenAuthorIds("viewer", blocks, [])
    expect(hidden.has("blocked-by-viewer")).toBe(true)
    expect(hidden.has("blocked-viewer")).toBe(true)
  })

  it("includes users the viewer muted", () => {
    const mutes: ReadonlyArray<MuteEdge> = [
      { muterId: "viewer", mutedId: "muted-by-viewer" },
    ]
    const hidden = hiddenAuthorIds("viewer", [], mutes)
    expect(hidden.has("muted-by-viewer")).toBe(true)
  })

  it("excludes the reverse mute (someone muting the viewer does not hide them)", () => {
    const mutes: ReadonlyArray<MuteEdge> = [
      { muterId: "other", mutedId: "viewer" },
    ]
    const hidden = hiddenAuthorIds("viewer", [], mutes)
    expect(hidden.has("other")).toBe(false)
    expect(hidden.size).toBe(0)
  })

  it("does not include the viewer", () => {
    const blocks: ReadonlyArray<BlockEdge> = [
      { blockerId: "viewer", blockedId: "other" },
    ]
    const mutes: ReadonlyArray<MuteEdge> = [
      { muterId: "viewer", mutedId: "other2" },
    ]
    const hidden = hiddenAuthorIds("viewer", blocks, mutes)
    expect(hidden.has("viewer")).toBe(false)
  })

  it("returns empty set for empty inputs", () => {
    const hidden = hiddenAuthorIds("viewer", [], [])
    expect(hidden.size).toBe(0)
  })
})

describe("visibleAuthorIds", () => {
  it("filters candidates through hiddenAuthorIds", () => {
    const blocks: ReadonlyArray<BlockEdge> = [
      { blockerId: "viewer", blockedId: "b1" },
      { blockerId: "b2", blockedId: "viewer" },
    ]
    const mutes: ReadonlyArray<MuteEdge> = [
      { muterId: "viewer", mutedId: "m1" },
    ]
    const result = visibleAuthorIds(
      "viewer",
      ["ok", "b1", "ok2", "b2", "m1", "ok3"],
      blocks,
      mutes,
    )
    expect(result).toEqual(["ok", "ok2", "ok3"])
  })

  it("preserves order", () => {
    const result = visibleAuthorIds("viewer", ["c", "a", "b"], [], [])
    expect(result).toEqual(["c", "a", "b"])
  })

  it("de-duplicates candidates while preserving first occurrence order", () => {
    const result = visibleAuthorIds("viewer", ["a", "b", "a", "c", "b"], [], [])
    expect(result).toEqual(["a", "b", "c"])
  })

  it("de-duplicates after filtering", () => {
    const blocks: ReadonlyArray<BlockEdge> = [
      { blockerId: "viewer", blockedId: "x" },
    ]
    const result = visibleAuthorIds("viewer", ["a", "x", "a", "b", "x", "b"], blocks, [])
    expect(result).toEqual(["a", "b"])
  })

  it("returns empty array for empty candidates", () => {
    expect(visibleAuthorIds("viewer", [], [], [])).toEqual([])
  })

  it("returns empty array for empty inputs", () => {
    const blocks: ReadonlyArray<BlockEdge> = []
    const mutes: ReadonlyArray<MuteEdge> = []
    expect(visibleAuthorIds("viewer", [], blocks, mutes)).toEqual([])
  })
})

// Type-level smoke: ensure exported types are usable as named.
describe("type exports", () => {
  it("allows constructing edge types", () => {
    const follow: FollowEdge = { followerId: "a", followeeId: "b" }
    const block: BlockEdge = { blockerId: "a", blockedId: "b" }
    const mute: MuteEdge = { muterId: "a", mutedId: "b" }
    expect(follow.followerId).toBe("a")
    expect(block.blockerId).toBe("a")
    expect(mute.muterId).toBe("a")
  })
})
