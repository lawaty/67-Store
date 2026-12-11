import Link from "next/link"
import { Avatar } from "@/app/avatar"

type UserLike = {
  handle: string
  displayName: string
  avatar?: string | null
  avatarUrl?: string | null
}

type Props = {
  handle?: string
  displayName?: string
  avatar?: string | null
  avatarUrl?: string | null
  user?: UserLike
  href?: string
}

export function UserRow(props: Props) {
  const user = props.user
  const handle = props.handle ?? user?.handle ?? ""
  const displayName = props.displayName ?? user?.displayName ?? handle
  const avatar = props.avatar ?? props.avatarUrl ?? user?.avatar ?? user?.avatarUrl ?? null

  return (
    <li>
      <Link
        className="flex items-center gap-3 rounded-xl transition hover:text-ember"
        href={props.href ?? `/u/${handle}`}
      >
        <Avatar name={displayName} avatar={avatar} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{displayName}</p>
          <p className="text-xs text-muted" dir="ltr">
            @{handle}
          </p>
        </div>
      </Link>
    </li>
  )
}

export default UserRow
