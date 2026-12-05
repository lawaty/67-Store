// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"

vi.mock("./identity-actions", () => ({ updateIdentity: vi.fn() }))

import { EditIdentityDialog } from "./edit-identity-dialog"

beforeAll(() => {
  if (typeof HTMLDialogElement !== "undefined") {
    HTMLDialogElement.prototype.showModal = vi.fn()
    HTMLDialogElement.prototype.close = vi.fn()
  }
})

afterEach(() => {
  cleanup()
})

const identity = {
  id: "acc_1",
  username: "alice_1",
  email: "alice@example.com",
  avatar: "flame",
  walletCoins: 0,
}

describe("EditIdentityDialog", () => {
  it("renders 12 avatar options plus no-avatar with username prefilled and current avatar checked", () => {
    render(<EditIdentityDialog locale="en" identity={identity} />)

    fireEvent.click(screen.getByRole("button", { name: /Edit profile/i }))

    const radios = screen.getAllByRole("radio", { hidden: true })
    expect(radios).toHaveLength(13)

    const username = screen.getByLabelText("Username", { selector: "input" }) as HTMLInputElement
    expect(username.value).toBe("alice_1")

    const checked = radios.find((r) => (r as HTMLInputElement).checked) as HTMLInputElement | undefined
    expect(checked?.value).toBe("flame")
  })

  it("selects the no-avatar option when the account has no avatar", () => {
    render(<EditIdentityDialog locale="en" identity={{ ...identity, avatar: null }} />)

    fireEvent.click(screen.getByRole("button", { name: /Edit profile/i }))

    const radios = screen.getAllByRole("radio", { hidden: true })
    const checked = radios.find((r) => (r as HTMLInputElement).checked) as HTMLInputElement | undefined
    expect(checked?.value).toBe("")
  })
})
