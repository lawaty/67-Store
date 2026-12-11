// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

import { RightRail } from "./right-rail"

afterEach(() => {
  cleanup()
})

describe("RightRail", () => {
  it("renders viewer card with real counts and store/coaching links", () => {
    render(
      <RightRail
        locale="en"
        viewer={{ handle: "alice", displayName: "Alice", avatarUrl: null }}
        counts={{ followers: 2, following: 3 }}
      />,
    )

    expect(screen.getByText("Alice")).toBeTruthy()
    expect(screen.getByText("@alice")).toBeTruthy()
    expect(screen.getByText("2")).toBeTruthy()
    expect(screen.getByText("3")).toBeTruthy()

    const storeLink = screen.getByRole("link", { name: /Shop now/i })
    expect(storeLink.getAttribute("href")).toBe("/top-up")
    const coachingLink = screen.getByRole("link", { name: /Coaching/i })
    expect(coachingLink.getAttribute("href")).toBe("/coaching")

    expect(screen.getByText("Planned")).toBeTruthy()
  })

  it("renders guest sign-in and about cards", () => {
    render(<RightRail locale="en" viewer={null} />)

    const signInLink = screen.getByRole("link", { name: /Sign in/i })
    expect(signInLink.getAttribute("href")).toBe("/account/login")

    expect(screen.getByText("Join the community")).toBeTruthy()
    expect(screen.getByText("About 4FuN")).toBeTruthy()
    expect(screen.queryByText("@alice")).toBeNull()
  })

  it("omits counts when not provided", () => {
    render(<RightRail locale="en" viewer={{ handle: "alice", displayName: "Alice", avatarUrl: null }} />)

    expect(screen.queryByText("Followers")).toBeNull()
  })
})
