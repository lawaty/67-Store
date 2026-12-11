// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"

import { OnboardingCard } from "./onboarding-card"

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

describe("OnboardingCard", () => {
  it("shows when profile incomplete", () => {
    render(<OnboardingCard locale="en" handle="alice" incomplete />)
    expect(screen.getByTestId("onboarding-card")).toBeTruthy()
    expect(screen.getByRole("link", { name: /Complete your profile/i }).getAttribute("href")).toBe("/u/alice?edit=1")
  })

  it("hides when profile complete", () => {
    render(<OnboardingCard locale="en" handle="alice" incomplete={false} />)
    expect(screen.queryByTestId("onboarding-card")).toBeNull()
  })

  it("dismisses and stores session key", () => {
    render(<OnboardingCard locale="en" handle="alice" incomplete />)
    fireEvent.click(screen.getByRole("button", { name: /Later/i }))
    expect(screen.queryByTestId("onboarding-card")).toBeNull()
    expect(sessionStorage.getItem("onboarding-dismissed")).not.toBeNull()
  })

  it("stays dismissed on remount", () => {
    sessionStorage.setItem("onboarding-dismissed", "1")
    render(<OnboardingCard locale="en" handle="alice" incomplete />)
    expect(screen.queryByTestId("onboarding-card")).toBeNull()
  })
})
