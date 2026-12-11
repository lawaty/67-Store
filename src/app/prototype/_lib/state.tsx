"use client"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  users,
  posts as seedPosts,
  comments as seedComments,
  notifications as seedNotifications,
} from "./mock"
import type { Comment, Notification, Post, User } from "./mock"
import type { L10n } from "./strings"
import type { Locale } from "@/i18n/locale"

export type ProtoSession = "guest" | "user"

export type AddCommentInput = {
  postId: string
  parentId?: string | null
  body: L10n
  author?: string
}

export type ProtoState = {
  locale?: Locale
  session: ProtoSession
  isGuest: boolean
  user: User | null
  demoUser: User
  currentUser: User | null
  toggleSession: () => void
  signIn: () => void
  signOut: () => void
  setSession: (session: ProtoSession) => void

  posts: Post[]
  composedPosts: Post[]
  allPosts: Post[]
  feed: Post[]
  addPost: (input: Partial<Post>) => Post
  createPost: (input: Partial<Post>) => Post
  composePost: (input: Partial<Post>) => Post

  votes: Record<string, number>
  gems: Record<string, boolean>
  voted: Record<string, number>
  gemmed: Record<string, boolean>
  vote: (id: string, value: number) => void
  upvote: (id: string) => void
  downvote: (id: string) => void
  unvote: (id: string) => void
  toggleVote: (id: string, value: number) => void
  gem: (id: string) => void
  toggleGem: (id: string) => void
  hasGem: (id: string) => boolean
  getVote: (id: string) => number

  comments: Comment[]
  commentsByPost: (postId: string) => Comment[]
  addComment: (input: AddCommentInput) => Comment

  joined: Record<string, boolean>
  toggleJoin: (slug: string) => void
  isJoined: (slug: string) => boolean

  notifications: Notification[]
  unreadCount: number
  markRead: (id: string) => void
  markAllRead: () => void

  composerOpen: boolean
  openComposer: () => void
  closeComposer: () => void
}

const ProtoContext = createContext<ProtoState | null>(null)

const demoUser = users.find((u) => u.handle === "nova") ?? users[0]

function makePost(input: Partial<Post>): Post {
  return {
    id: input.id ?? `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    community: input.community ?? "mobile-legends",
    author: input.author ?? demoUser.handle,
    title: input.title ?? { en: "Untitled", ar: "بدون عنوان" },
    body: input.body ?? { en: "", ar: "" },
    flair: input.flair ?? "Question",
    score: input.score ?? 0,
    gems: input.gems ?? 0,
    commentCount: input.commentCount ?? 0,
    createdAt: input.createdAt ?? new Date().toISOString(),
    editedAt: input.editedAt ?? null,
  }
}

export function ProtoProvider({
  children,
  locale,
  initialSession = "guest",
}: {
  children: ReactNode
  locale?: Locale
  initialSession?: ProtoSession
}) {
  const [session, setSessionState] = useState<ProtoSession>(initialSession)
  const [posts, setPosts] = useState<Post[]>(() => [...seedPosts])
  const [votes, setVotes] = useState<Record<string, number>>({})
  const [gems, setGems] = useState<Record<string, boolean>>({})
  const [commentList, setCommentList] = useState<Comment[]>(() => [...seedComments])
  const [joined, setJoined] = useState<Record<string, boolean>>({})
  const [notifList, setNotifList] = useState<Notification[]>(() => [...seedNotifications])
  const [composerOpen, setComposerOpen] = useState(false)

  const user = session === "user" ? demoUser : null

  const setSession = useCallback((next: ProtoSession) => setSessionState(next), [])
  const toggleSession = useCallback(() => setSessionState((s) => (s === "guest" ? "user" : "guest")), [])
  const signIn = useCallback(() => setSessionState("user"), [])
  const signOut = useCallback(() => setSessionState("guest"), [])

  const addPost = useCallback((input: Partial<Post>) => {
    const post = makePost(input)
    setPosts((prev) => [post, ...prev])
    return post
  }, [])
  const createPost = addPost
  const composePost = addPost

  const vote = useCallback((id: string, value: number) => {
    setVotes((prevVotes) => {
      const current = prevVotes[id] ?? 0
      const next = current === value ? 0 : value
      const delta = next - current
      setPosts((prevPosts) =>
        prevPosts.map((p) => (p.id === id ? { ...p, score: p.score + delta } : p)),
      )
      return { ...prevVotes, [id]: next }
    })
  }, [])

  const upvote = useCallback((id: string) => vote(id, 1), [vote])
  const downvote = useCallback((id: string) => vote(id, -1), [vote])
  const unvote = useCallback((id: string) => {
    vote(id, 0)
  }, [vote])
  const toggleVote = useCallback((id: string, value: number) => vote(id, value), [vote])

  const gem = useCallback((id: string) => {
    setGems((prevGems) => {
      const current = !!prevGems[id]
      const next = !current
      const delta = next ? 1 : -1
      setPosts((prevPosts) =>
        prevPosts.map((p) =>
          p.id === id ? { ...p, gems: Math.max(0, p.gems + delta) } : p,
        ),
      )
      return { ...prevGems, [id]: next }
    })
  }, [])
  const toggleGem = gem
  const hasGem = useCallback((id: string) => !!gems[id], [gems])
  const getVote = useCallback((id: string) => votes[id] ?? 0, [votes])

  const commentsByPost = useCallback(
    (postId: string) => commentList.filter((c) => c.postId === postId),
    [commentList],
  )

  const addComment = useCallback(
    (input: AddCommentInput) => {
      const parent = input.parentId
        ? commentList.find((c) => c.id === input.parentId)
        : null
      const comment: Comment = {
        id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        postId: input.postId,
        parentId: input.parentId ?? null,
        author: input.author ?? demoUser.handle,
        body: input.body,
        score: 0,
        gems: 0,
        createdAt: new Date().toISOString(),
        depth: parent ? parent.depth + 1 : 0,
      }
      setCommentList((prev) => [...prev, comment])
      setPosts((prev) =>
        prev.map((p) =>
          p.id === input.postId ? { ...p, commentCount: p.commentCount + 1 } : p,
        ),
      )
      return comment
    },
    [commentList],
  )

  const toggleJoin = useCallback((slug: string) => {
    setJoined((prev) => ({ ...prev, [slug]: !prev[slug] }))
  }, [])
  const isJoined = useCallback((slug: string) => !!joined[slug], [joined])

  const userNotifications = useMemo(
    () => notifList.filter((n) => n.recipient === demoUser.handle),
    [notifList],
  )
  const unreadCount = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications],
  )
  const markRead = useCallback((id: string) => {
    setNotifList((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
  }, [])
  const markAllRead = useCallback(() => {
    setNotifList((prev) =>
      prev.map((n) => (n.recipient === demoUser.handle ? { ...n, read: true } : n)),
    )
  }, [])

  const openComposer = useCallback(() => setComposerOpen(true), [])
  const closeComposer = useCallback(() => setComposerOpen(false), [])

  const value = useMemo<ProtoState>(
    () => ({
      locale,
      session,
      isGuest: session === "guest",
      user,
      demoUser,
      currentUser: user,
      toggleSession,
      signIn,
      signOut,
      setSession,

      posts,
      composedPosts: posts.filter((p) => !seedPosts.some((s) => s.id === p.id)),
      allPosts: posts,
      feed: posts,
      addPost,
      createPost,
      composePost,

      votes,
      gems,
      voted: votes,
      gemmed: gems,
      vote,
      upvote,
      downvote,
      unvote,
      toggleVote,
      gem,
      toggleGem,
      hasGem,
      getVote,

      comments: commentList,
      commentsByPost,
      addComment,

      joined,
      toggleJoin,
      isJoined,

      notifications: userNotifications,
      unreadCount,
      markRead,
      markAllRead,

      composerOpen,
      openComposer,
      closeComposer,
    }),
    [
      locale, session, user, posts, votes, gems, commentList, joined, userNotifications,
      unreadCount, composerOpen, toggleSession, signIn, signOut, setSession, addPost,
      createPost, composePost, vote, upvote, downvote, unvote, toggleVote, gem,
      toggleGem, hasGem, getVote, commentsByPost, addComment, toggleJoin, isJoined,
      markRead, markAllRead, openComposer, closeComposer,
    ],
  )

  return <ProtoContext.Provider value={value}>{children}</ProtoContext.Provider>
}

export function useProto(): ProtoState {
  const ctx = useContext(ProtoContext)
  if (!ctx) throw new Error("useProto must be used within ProtoProvider")
  return ctx
}

export const useProtoContext = useProto
export const usePrototype = useProto
export const useProtoState = useProto

export { ProtoContext }
export default ProtoProvider
