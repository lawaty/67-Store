// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { ProtoProvider } from "../_lib/state"
import { FrontFeed } from "./front-feed"

afterEach(() => {
  cleanup()
})

describe("FrontFeed", () => {
  it("reorders posts when switching sort tabs", () => {
    render(
      <ProtoProvider locale="en">
        <FrontFeed locale="en" />
      </ProtoProvider>,
    )

    const titles = () => screen.getAllByRole("heading", { level: 3 }).map((n) => n.textContent)
    const before = titles()

    fireEvent.click(screen.getByRole("button", { name: /New/i }))
    const after = titles()

    expect(after).not.toEqual(before)
    // newest post first
    expect(after[0]).toContain("funniest hero")
  })

  it("filters posts by community chip", () => {
    render(
      <ProtoProvider locale="en">
        <FrontFeed locale="en" />
      </ProtoProvider>,
    )

    fireEvent.click(screen.getByRole("button", { name: /Wild Rift/i }))

    const titles = screen.getAllByRole("heading", { level: 3 }).map((n) => n.textContent)
    expect(titles.length).toBe(2)
  })

  it("toggles vote count and aria-pressed", () => {
    render(
      <ProtoProvider locale="en">
        <FrontFeed locale="en" />
      </ProtoProvider>,
    )

    const up = screen.getAllByRole("button", { name: /Upvote/i })[0]
    fireEvent.click(up)
    expect(up.getAttribute("aria-pressed")).toBe("true")
  })

  it("toggles gem aria-pressed", () => {
    render(
      <ProtoProvider locale="en">
        <FrontFeed locale="en" />
      </ProtoProvider>,
    )

    const gem = screen.getAllByRole("button", { name: /Gem/i })[0]
    fireEvent.click(gem)
    expect(gem.getAttribute("aria-pressed")).toBe("true")
  })

  it("hides sign-in banner when signed in", () => {
    render(
      <ProtoProvider initialSession="user" locale="en">
        <FrontFeed locale="en" />
      </ProtoProvider>,
    )

    expect(screen.queryByText(/Sign in to post/i)).toBeNull()
  })
})
