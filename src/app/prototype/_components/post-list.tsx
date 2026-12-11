"use client"

import { PostCard } from "./post-card"
import type { Locale } from "@/i18n/locale"
import type { Post } from "../_lib/mock"

export function PostList({ posts, locale }: { posts: Post[]; locale?: Locale }) {
  return (
    <div className="space-y-3">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} locale={locale} />
      ))}
    </div>
  )
}

export default PostList
