// @vitest-environment jsdom
/**
 * Verifies the reusable report dialog: the seven real reasons, the note field,
 * the POST body/shape to /api/moderation/reports, received/hidden/already/error
 * outcomes, cancel/Escape close, and focus trap/restore + aria.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ReportDialog } from "./report-dialog"

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderDialog(open = true, overrides: Partial<Parameters<typeof ReportDialog>[0]> = {}) {
  return render(
    <ReportDialog
      targetType="POST"
      targetId="p1"
      locale="en"
      open={open}
      onClose={overrides.onClose ?? vi.fn()}
      {...overrides}
    />,
  )
}

describe("ReportDialog", () => {
  it("renders the title, all seven reasons, the note field, and submit/cancel", () => {
    renderDialog()

    const dialog = screen.getByRole("dialog")
    expect(dialog.getAttribute("aria-modal")).toBe("true")
    expect(screen.getByText("Report content")).toBeTruthy()

    expect(screen.getByRole("menuitemradio", { name: /Harassment/i })).toBeTruthy()
    expect(screen.getByRole("menuitemradio", { name: /Hate speech/i })).toBeTruthy()
    expect(screen.getByRole("menuitemradio", { name: /Spam/i })).toBeTruthy()
    expect(screen.getByRole("menuitemradio", { name: /Sexual content/i })).toBeTruthy()
    expect(screen.getByRole("menuitemradio", { name: /Violence/i })).toBeTruthy()
    expect(screen.getByRole("menuitemradio", { name: /Self-harm/i })).toBeTruthy()
    expect(screen.getByRole("menuitemradio", { name: /Other/i })).toBeTruthy()

    expect(screen.getByPlaceholderText("Note (optional)")).toBeTruthy()
    expect(screen.getByRole("button", { name: /Send report/i })).toBeTruthy()
    expect(screen.getByRole("button", { name: /Cancel/i })).toBeTruthy()
  })

  it("posts the actual body shape and shows report.received on 200", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ hidden: false }, 200))
    renderDialog()

    fireEvent.click(screen.getByRole("menuitemradio", { name: /Harassment/i }))
    fireEvent.click(screen.getByRole("button", { name: /Send report/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/moderation/reports")
    expect(init.method).toBe("POST")
    expect(JSON.parse(init.body as string)).toEqual({
      targetType: "POST",
      targetId: "p1",
      reason: "HARASSMENT",
    })

    await waitFor(() => {
      expect(screen.getByText("Report received")).toBeTruthy()
    })
  })

  it("includes the note when provided", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ hidden: false }, 200))
    renderDialog()

    fireEvent.click(screen.getByRole("menuitemradio", { name: /Spam/i }))
    const note = screen.getByPlaceholderText("Note (optional)") as HTMLTextAreaElement
    fireEvent.change(note, { target: { value: "This is spam." } })
    fireEvent.click(screen.getByRole("button", { name: /Send report/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toEqual({
      targetType: "POST",
      targetId: "p1",
      reason: "SPAM",
      note: "This is spam.",
    })
  })

  it("shows report.hidden when the response carries hidden: true", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ hidden: true }, 200))
    renderDialog()

    fireEvent.click(screen.getByRole("menuitemradio", { name: /Harassment/i }))
    fireEvent.click(screen.getByRole("button", { name: /Send report/i }))

    await waitFor(() => {
      expect(screen.getByText(/temporarily hidden for review/)).toBeTruthy()
    })
  })

  it("shows report.already on 409", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "already_reported" }, 409))
    renderDialog()

    fireEvent.click(screen.getByRole("menuitemradio", { name: /Harassment/i }))
    fireEvent.click(screen.getByRole("button", { name: /Send report/i }))

    await waitFor(() => {
      expect(screen.getByText("You already reported this.")).toBeTruthy()
    })
  })

  it("shows report.error on other failures", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "boom" }, 500))
    renderDialog()

    fireEvent.click(screen.getByRole("menuitemradio", { name: /Harassment/i }))
    fireEvent.click(screen.getByRole("button", { name: /Send report/i }))

    await waitFor(() => {
      expect(screen.getByText("Something went wrong. Try again.")).toBeTruthy()
    })
  })

  it("closes on cancel", async () => {
    const onClose = vi.fn()
    renderDialog(undefined, { onClose })

    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("closes on Escape", async () => {
    const onClose = vi.fn()
    renderDialog(undefined, { onClose })

    fireEvent.keyDown(document, { key: "Escape" })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("traps focus inside the dialog and restores it on close", () => {
    const host = document.createElement("button")
    host.type = "button"
    host.textContent = "host"
    document.body.appendChild(host)
    host.focus()
    expect(document.activeElement).toBe(host)

    const { rerender } = renderDialog(true)

    expect(document.activeElement).not.toBe(host)
    expect(screen.getByRole("dialog").contains(document.activeElement as Node)).toBe(true)

    rerender(<ReportDialog targetType="POST" targetId="p1" locale="en" open={false} onClose={vi.fn()} />)
    expect(document.activeElement).toBe(host)
  })
})
