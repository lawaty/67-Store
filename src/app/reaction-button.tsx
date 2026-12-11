"use client"

import { useEffect, useRef, useState } from "react"
import { Icon } from "@/app/icons"
import { t } from "@/i18n/dictionary"
import type { Locale } from "@/i18n/locale"

type Props = {
  postId?: string
  commentId?: string
  targetId?: string
  targetType?: string
  target?: string
  id?: string
  initiallyReacted?: boolean
  defaultReacted?: boolean
  reacted?: boolean
  locale?: Locale | string
  className?: string
}

function gemLabel(locale: Locale): string {
  const primary = t(locale, "postDetail.gem")
  if (primary !== "postDetail.gem") return primary
  return t(locale, "post.gem")
}

function resolveTarget(props: Props): { isComment: boolean; id: string } {
  const rawType = (props.targetType ?? props.target ?? "").toLowerCase()
  let isComment = rawType.includes("comment") || !!props.commentId
  if (rawType.includes("post")) isComment = false

  let id = ""
  if (isComment) {
    id = props.commentId ?? props.targetId ?? props.id ?? ""
  } else {
    id = props.postId ?? props.targetId ?? props.id ?? ""
  }
  if (id === "" && props.commentId) {
    id = props.commentId
    isComment = true
  }
  if (id === "" && props.postId) {
    id = props.postId
    isComment = false
  }
  return { isComment, id }
}

export function ReactionButton(props: Props) {
  const locale = (props.locale ?? "en") as Locale
  const { isComment, id } = resolveTarget(props)
  const endpoint = isComment
    ? `/api/content/comments/${encodeURIComponent(id)}/reactions`
    : `/api/content/posts/${encodeURIComponent(id)}/reactions`

  const initial =
    props.initiallyReacted ?? props.defaultReacted ?? props.reacted ?? false
  const [reacted, setReacted] = useState<boolean>(initial)
  const [pending, setPending] = useState(false)
  const [animate, setAnimate] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const label = gemLabel(locale)

  async function onClick() {
    if (pending || id === "") return
    const next = !reacted
    setReacted(next)
    setPending(true)
    if (next) {
      setAnimate(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setAnimate(false), 180)
    }
    try {
      const res = await fetch(endpoint, {
        method: next ? "POST" : "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "like" }),
      })
      if (!res.ok) {
        if (res.status === 409) {
          setReacted(true)
        } else {
          setReacted(!next)
        }
      }
    } catch {
      setReacted(!next)
    } finally {
      setPending(false)
    }
  }

  return (
    <button
      type="button"
      className={`btn btn-ghost btn-sm ${animate ? "pop" : ""} ${props.className ?? ""}`.trim()}
      aria-label={label}
      aria-pressed={reacted}
      title={label}
      disabled={pending}
      onClick={onClick}
    >
      <Icon name="gem" size={16} />
      <span className="sr-only">{label}</span>
    </button>
  )
}

export default ReactionButton
