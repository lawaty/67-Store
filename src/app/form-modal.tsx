"use client"
/**
 * Reusable trigger + native dialog wrapper for dashboard/storefront forms.
 * Mirrors the modal pattern (native <dialog>, same classes and close button).
 */
import { useRef } from "react"
import type { ReactNode } from "react"
import { Icon } from "@/app/icons"

const sizeClasses = {
  sm: "w-[min(30rem,calc(100vw-2rem))]",
  md: "w-[min(32rem,calc(100vw-2rem))]",
  lg: "w-[min(40rem,calc(100vw-2rem))]",
} as const

export function FormModal({
  triggerLabel,
  title,
  children,
  triggerClassName,
  size = "lg",
  titleClassName = "text-base font-bold text-ink",
  closeVariant = "icon",
  closeLabel = "إغلاق",
}: {
  triggerLabel: ReactNode
  title: string
  children: ReactNode | ((close: () => void) => ReactNode)
  triggerClassName?: string
  size?: "sm" | "md" | "lg"
  titleClassName?: string
  closeVariant?: "icon" | "ghost"
  closeLabel?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()

  return (
    <>
      <button type="button" className={triggerClassName ?? "btn"} onClick={() => dialog.current?.showModal()}>
        {triggerLabel}
      </button>
      <dialog
        ref={dialog}
        className={`${sizeClasses[size]} rounded-2xl border border-line bg-surface p-5 text-ink shadow-e2 backdrop:bg-black/50`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className={titleClassName}>{title}</h2>
          {closeVariant === "ghost" ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={close}>
              {closeLabel}
            </button>
          ) : (
            <button type="button" className="btn-icon" aria-label={closeLabel} onClick={close}>
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
        {typeof children === "function" ? children(close) : children}
      </dialog>
    </>
  )
}
