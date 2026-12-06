// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { FunCity } from "./fun-city"

HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never

afterEach(cleanup)

function renderCity() {
  return render(
    <FunCity
      locale="en"
      products={[]}
      profiles={[]}
      gateways={{ card: true, wallet: true, crypto: false, coins: true }}
      signedIn={false}
      defaultMethod="paymob"
    />,
  )
}

describe("FunCity", () => {
  it("renders the compact world HUD, map, and skill controls", () => {
    renderCity()
    expect(screen.getByRole("img", { name: /world map/i })).toBeTruthy()
    expect(screen.getByRole("button", { name: /players/i })).toBeTruthy()
    expect(screen.getByRole("button", { name: /controls/i })).toBeTruthy()
    expect(screen.queryByRole("button", { name: /mobile legends store/i })).toBeNull()
  })

  it("keeps the static fallback when WebGL is unavailable", () => {
    renderCity()
    expect(screen.getByText(/3d scene is unavailable/i)).toBeTruthy()
  })

  it("opens the active players panel and lets the visitor pick a hero", () => {
    renderCity()
    fireEvent.click(screen.getByRole("button", { name: /players/i }))
    expect(screen.getByRole("dialog", { name: /active players/i })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: /kael/i }))
    expect(screen.queryByRole("dialog", { name: /active players/i })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: /players/i }))
    expect(screen.getByRole("button", { name: /kael.*playing/i })).toBeTruthy()
  })


})
