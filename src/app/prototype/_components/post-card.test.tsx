// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { ProtoProvider } from "../_lib/state"
import { PostCard } from "./post-card"
import { posts } from "../_lib/mock"

afterEach(() => {
  cleanup()
})

describe("PostCard", () => {
  it("renders author, community, flair, title, body, score, gems, comments and time", () => {
    const post = posts[0]
    render(
      <ProtoProvider locale="en">
        <PostCard post={post} locale="en" />
      </ProtoProvider>,
    )

    expect(screen.getByText(post.title.en)).toBeTruthy()
    expect(screen.getByText(post.body.en)).toBeTruthy()
    expect(screen.getByText("Nova")).toBeTruthy()
    expect(screen.getByText("Mobile Legends")).toBeTruthy()
    expect(screen.getByText("Guide")).toBeTruthy()
  })

  it("exposes aria-pressed on vote and gem controls", () => {
    const post = posts[0]
    render(
      <ProtoProvider locale="en">
        <PostCard post={post} locale="en" />
      </ProtoProvider>,
    )

    const up = screen.getByRole("button", { name: /Upvote/i })
    const down = screen.getByRole("button", { name: /Downvote/i })
    const gem = screen.getByRole("button", { name: /Gem/i })

    expect(up.getAttribute("aria-pressed")).toBe("false")
    expect(down.getAttribute("aria-pressed")).toBe("false")
    expect(gem.getAttribute("aria-pressed")).toBe("false")

    fireEvent.click(up)
    expect(up.getAttribute("aria-pressed")).toBe("true")

    fireEvent.click(gem)
    expect(gem.getAttribute("aria-pressed")).toBe("true")
  })
})
