import { Icon, type IconName } from "@/app/icons"
import { findAvatar } from "@/shared/avatar"

export function Avatar({
  name,
  avatar,
  size = "md",
}: {
  readonly name: string
  readonly avatar?: string | null
  readonly size?: "sm" | "md" | "lg" | "xl"
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "?"
  const sizeClass = {
    sm: "h-8 w-8 text-sm",
    md: "h-10 w-10 text-base",
    lg: "h-14 w-14 text-xl",
    xl: "h-24 w-24 text-3xl",
  }[size]
  const iconSize = {
    sm: 16,
    md: 18,
    lg: 24,
    xl: 40,
  }[size]

  const option = findAvatar(avatar)

  if (option === null) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-ember/10 font-bold text-ember ${sizeClass}`}
      >
        {initial}
      </span>
    )
  }

  const toneClasses = {
    sky: "bg-sky/10 text-sky-strong dark:text-sky",
    jade: "bg-jade/10 text-jade",
    gold: "bg-gold/15 text-gold",
    ember: "bg-ember/10 text-ember",
  }[option.tone]

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${toneClasses} ${sizeClass}`}
    >
      <Icon name={option.icon as IconName} size={iconSize} />
    </span>
  )
}
