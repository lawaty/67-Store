// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { FormModal } from "./form-modal"

afterEach(() => {
  cleanup()
})

describe("FormModal", () => {
  beforeEach(() => {
    if (typeof window.HTMLDialogElement !== "undefined") {
      if (!window.HTMLDialogElement.prototype.showModal) {
        window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {}
      }
      if (!window.HTMLDialogElement.prototype.close) {
        window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {}
      }
    }
  })

  it("renders the trigger with its label", () => {
    render(<FormModal triggerLabel="فتح" title="عنوان">{/* child */}محتوى</FormModal>)
    const trigger = screen.getByRole("button", { name: "فتح" })
    expect(trigger).toBeTruthy()
  })

  it("calls showModal when the trigger is clicked", () => {
    render(<FormModal triggerLabel="فتح" title="عنوان">محتوى</FormModal>)
    const trigger = screen.getByRole("button", { name: "فتح" })
    const dialog = document.querySelector("dialog") as HTMLDialogElement
    expect(dialog).toBeTruthy()

    const showModalSpy = vi.fn()
    dialog.showModal = showModalSpy

    fireEvent.click(trigger)
    expect(showModalSpy).toHaveBeenCalled()
  })

  it("renders the title and children inside the dialog", () => {
    render(
      <FormModal triggerLabel="فتح" title="عنوان النموذج">
        <span>محتوى فرعي</span>
      </FormModal>,
    )
    expect(document.body.textContent).toContain("عنوان النموذج")
    expect(document.body.textContent).toContain("محتوى فرعي")
    const dialog = document.querySelector("dialog") as HTMLDialogElement
    expect(dialog.textContent).toContain("عنوان النموذج")
    expect(dialog.textContent).toContain("محتوى فرعي")
  })

  it("calls close when the close button is clicked", () => {
    render(<FormModal triggerLabel="فتح" title="عنوان">محتوى</FormModal>)
    const dialog = document.querySelector("dialog") as HTMLDialogElement
    const closeSpy = vi.fn()
    dialog.close = closeSpy

    const closeBtn = document.querySelector('button[aria-label="إغلاق"]') as HTMLButtonElement
    expect(closeBtn).toBeTruthy()
    fireEvent.click(closeBtn)
    expect(closeSpy).toHaveBeenCalled()
  })

  it("supports a render-prop child and passes close", () => {
    render(
      <FormModal triggerLabel="فتح" title="عنوان">
        {(close) => (
          <button type="button" onClick={close}>
            احفظ وأغلق
          </button>
        )}
      </FormModal>,
    )
    const dialog = document.querySelector("dialog") as HTMLDialogElement
    const closeSpy = vi.fn()
    dialog.close = closeSpy

    const inner = screen.getByText("احفظ وأغلق")
    fireEvent.click(inner)
    expect(closeSpy).toHaveBeenCalled()
  })

  it("uses the lg 40rem width by default and supports sm/md sizes", () => {
    const { rerender } = render(<FormModal triggerLabel="فتح" title="عنوان">محتوى</FormModal>)
    let dialog = document.querySelector("dialog") as HTMLDialogElement
    expect(dialog.className).toContain("w-[min(40rem,calc(100vw-2rem))]")

    rerender(<FormModal triggerLabel="فتح" title="عنوان" size="sm">محتوى</FormModal>)
    dialog = document.querySelector("dialog") as HTMLDialogElement
    expect(dialog.className).toContain("w-[min(30rem,calc(100vw-2rem))]")

    rerender(<FormModal triggerLabel="فتح" title="عنوان" size="md">محتوى</FormModal>)
    dialog = document.querySelector("dialog") as HTMLDialogElement
    expect(dialog.className).toContain("w-[min(32rem,calc(100vw-2rem))]")
  })

  it("overrides the title class with titleClassName", () => {
    render(
      <FormModal triggerLabel="فتح" title="عنوان" titleClassName="custom-title">
        محتوى
      </FormModal>,
    )
    const heading = document.querySelector("dialog h2") as HTMLHeadingElement
    expect(heading).toBeTruthy()
    expect(heading.textContent).toBe("عنوان")
    expect(heading.className).toBe("custom-title")
  })

  it('renders a ghost text close button with closeLabel and closes the dialog', () => {
    render(
      <FormModal triggerLabel="فتح" title="عنوان" closeVariant="ghost" closeLabel="اغلاق">
        محتوى
      </FormModal>,
    )
    const dialog = document.querySelector("dialog") as HTMLDialogElement
    const closeSpy = vi.fn()
    dialog.close = closeSpy

    expect(document.querySelector('button[aria-label="اغلاق"]')).toBeNull()
    const closeBtn = Array.from(dialog.querySelectorAll("button")).find((b) => b.textContent === "اغلاق") as HTMLButtonElement
    expect(closeBtn).toBeTruthy()
    expect(closeBtn.className).toContain("btn-ghost")
    fireEvent.click(closeBtn)
    expect(closeSpy).toHaveBeenCalled()
  })

  it("accepts triggerLabel as an icon + text node", () => {
    render(
      <FormModal
        triggerLabel={
          <>
            <span aria-hidden="true">★</span>
            <span>فتح النافذة</span>
          </>
        }
        title="عنوان"
      >
        محتوى
      </FormModal>,
    )
    const trigger = screen.getByRole("button", { name: "فتح النافذة" })
    expect(trigger).toBeTruthy()
    expect(trigger.textContent).toContain("★")
    expect(trigger.textContent).toContain("فتح النافذة")
  })
})
