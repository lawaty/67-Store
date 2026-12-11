/**
 * Prototype mock data (no backend). Prototype only — remove with /prototype.
 */
import { strings, type L10n } from "./strings"

export type { L10n }

export type Community = {
  slug: string
  name: L10n
  description: L10n
  members: number
  icon: string
}

export type User = {
  id: string
  handle: string
  username: string
  displayName: L10n
  avatar: string | null
  role: "member" | "coach" | "moderator"
  bio: L10n
  isCoach: boolean
}

export type Flair = "Guide" | "LFG" | "Coach" | "Question" | "Highlight"

export type Post = {
  id: string
  community: string
  author: string
  title: L10n
  body: L10n
  flair: Flair
  score: number
  gems: number
  commentCount: number
  createdAt: string
  editedAt?: string | null
}

export type Comment = {
  id: string
  postId: string
  parentId: string | null
  author: string
  body: L10n
  score: number
  gems: number
  createdAt: string
  depth: number
}

export type NotificationType = "reply" | "gem" | "coach" | "system"

export type Notification = {
  id: string
  type: NotificationType
  recipient: string
  actor: string | null
  targetType: "post" | "comment" | "user" | "system"
  targetId: string | null
  text: L10n
  read: boolean
  createdAt: string
}

const L = (en: string, ar: string): L10n => ({ en, ar })

export const communities: Community[] = [
  { slug: "mobile-legends", name: L("Mobile Legends", "موبايل ليجندز"), description: L("MLBB builds, meta and coaching.", "بناءات MLBB والMETA والتدريب."), members: 12400, icon: "gamepad" },
  { slug: "wild-rift", name: L("Wild Rift", "وايلد ريفت"), description: L("Wild Rift strategy and LFG.", "استراتيجية وايلد ريفت والبحث عن فريق."), members: 8300, icon: "gamepad" },
  { slug: "honor-of-kings", name: L("Honor of Kings", "أونر أوف كينجز"), description: L("HoK guides and highlights.", "أدلة وتسليطات أونر أوف كينجز."), members: 5100, icon: "gamepad" },
  { slug: "free-fire", name: L("Free Fire", "فري فاير"), description: L("Free Fire tips and squads.", "نصائح وفرق فري فاير."), members: 9700, icon: "flame" },
  { slug: "pubg-mobile", name: L("PUBG Mobile", "ببجي موبايل"), description: L("PUBG Mobile drops and tactics.", "هبوطات وتكتيكات ببجي موبايل."), members: 11200, icon: "flag" },
  { slug: "mladventure", name: L("ML Adventure", "مغامرة ML"), description: L("Casual MLBB fun and memes.", "مرح وذكريات MLBB."), members: 3400, icon: "sparkles" },
]

export const users: User[] = [
  { id: "u/nova", handle: "nova", username: "nova", displayName: L("Nova", "نوفا"), avatar: null, role: "coach", bio: L("Verified MLBB coach.", "مدرب MLBB معتمد."), isCoach: true },
  { id: "u/mira", handle: "mira", username: "mira", displayName: L("Mira", "ميرا"), avatar: null, role: "member", bio: L("Jungler main.", "لاعب غابة."), isCoach: false },
  { id: "u/kai", handle: "kai", username: "kai", displayName: L("Kai", "كاي"), avatar: null, role: "member", bio: L("Support player.", "لاعب دعم."), isCoach: false },
  { id: "u/zain", handle: "zain", username: "zain", displayName: L("Zain", "زين"), avatar: null, role: "moderator", bio: L("Community mod.", "مشرف مجتمع."), isCoach: false },
]

export const posts: Post[] = [
  { id: "p1", community: "mobile-legends", author: "nova", title: L("How to climb to Mythic in 7 days", "كيف تصل إلى ميثيك خلال 7 أيام"), body: L("Focus on one role, review replays, and mute chat.", "ركّز على دور واحد، راجع الإعادات، وأكتم الصوت."), flair: "Guide", score: 128, gems: 12, commentCount: 6, createdAt: "2026-12-01T10:00:00Z" },
  { id: "p2", community: "mobile-legends", author: "mira", title: L("LFG: Mythic push tonight", "بحث عن فريق: دفع ميثيك الليلة"), body: L("Need 2 more, voice optional.", "نحتاج 2 إضافيين، الصوت اختياري."), flair: "LFG", score: 42, gems: 3, commentCount: 4, createdAt: "2026-12-01T11:00:00Z" },
  { id: "p3", community: "mobile-legends", author: "nova", title: L("Coach review: my ranked game", "مراجعة مدرب: لعبتي المرتبة"), body: L("Post your replay link for feedback.", "أرسل رابط الإعادة للحصول على ملاحظات."), flair: "Coach", score: 89, gems: 8, commentCount: 5, createdAt: "2026-12-01T12:00:00Z" },
  { id: "p4", community: "wild-rift", author: "kai", title: L("Question: best support for beginners?", "سؤال: أفضل دعم للمبتدئين؟"), body: L("I keep dying in lane.", "أموت كثيرًا في المسار."), flair: "Question", score: 15, gems: 1, commentCount: 3, createdAt: "2026-12-02T09:00:00Z" },
  { id: "p5", community: "wild-rift", author: "mira", title: L("Highlight: pentakill with Jinx", "تسليط: خماسية مع جينكس"), body: L("Clip inside.", "الفيديو داخل."), flair: "Highlight", score: 210, gems: 20, commentCount: 7, createdAt: "2026-12-02T10:00:00Z" },
  { id: "p6", community: "honor-of-kings", author: "zain", title: L("Guide: rune setups for mages", "دليل: إعدادات الرون للسحرة"), body: L("Updated for new patch.", "محدّث للتحديث الجديد."), flair: "Guide", score: 67, gems: 5, commentCount: 2, createdAt: "2026-12-02T11:00:00Z" },
  { id: "p7", community: "free-fire", author: "mira", title: L("LFG: clash squad ranked", "بحث عن فريق: clash squad مرتب"), body: L("Mic required.", "الميكروفون مطلوب."), flair: "LFG", score: 33, gems: 2, commentCount: 2, createdAt: "2026-12-03T09:00:00Z" },
  { id: "p8", community: "free-fire", author: "kai", title: L("Question: sensitivity settings?", "سؤال: إعدادات الحساسية؟"), body: L("What DPI do you use?", "أي DPI تستخدم؟"), flair: "Question", score: 19, gems: 0, commentCount: 1, createdAt: "2026-12-03T10:00:00Z" },
  { id: "p9", community: "pubg-mobile", author: "nova", title: L("Coach: positioning in Erangel", "مدرب: التموضع في إيرانجل"), body: L("Zone rotation tips.", "نصائح دوران المنطقة."), flair: "Coach", score: 95, gems: 9, commentCount: 4, createdAt: "2026-12-03T11:00:00Z" },
  { id: "p10", community: "pubg-mobile", author: "zain", title: L("Highlight: 1v4 clutch", "تسليط: قلب 1v4"), body: L("Insane finish.", "نهاية مذهلة."), flair: "Highlight", score: 178, gems: 14, commentCount: 3, createdAt: "2026-12-03T12:00:00Z" },
  { id: "p11", community: "mladventure", author: "mira", title: L("Meme: when teammate steals buff", "ميم: عندما يسرق الزميل الباف"), body: L("Relatable.", "قريب للواقع."), flair: "Highlight", score: 56, gems: 4, commentCount: 2, createdAt: "2026-12-04T09:00:00Z" },
  { id: "p12", community: "mladventure", author: "kai", title: L("Question: funniest hero?", "سؤال: أكثر بطل مرحًا؟"), body: L("Vote below.", "صوّت أدناه."), flair: "Question", score: 22, gems: 1, commentCount: 1, createdAt: "2026-12-04T10:00:00Z" },
]

export const comments: Comment[] = [
  // deep thread on p1
  { id: "c1", postId: "p1", parentId: null, author: "mira", body: L("Great guide!", "دليل رائع!"), score: 10, gems: 1, createdAt: "2026-12-01T10:30:00Z", depth: 0 },
  { id: "c2", postId: "p1", parentId: "c1", author: "nova", body: L("Thanks, focus on map awareness.", "شكرًا، ركّز على الوعي بالخريطة."), score: 6, gems: 2, createdAt: "2026-12-01T10:45:00Z", depth: 1 },
  { id: "c3", postId: "p1", parentId: "c2", author: "kai", body: L("Map awareness is hard.", "الوعي بالخريطة صعب."), score: 3, gems: 0, createdAt: "2026-12-01T11:00:00Z", depth: 2 },
  { id: "c4", postId: "p1", parentId: "c3", author: "mira", body: L("Practice in custom games.", "تدرب في الألعاب المخصصة."), score: 2, gems: 0, createdAt: "2026-12-01T11:15:00Z", depth: 3 },
  { id: "c5", postId: "p1", parentId: "c4", author: "nova", body: L("Exactly.", "بالضبط."), score: 1, gems: 0, createdAt: "2026-12-01T11:30:00Z", depth: 4 },
  { id: "c6", postId: "p1", parentId: null, author: "zain", body: L("Pinned for visibility.", "مثبت للرؤية."), score: 5, gems: 0, createdAt: "2026-12-01T12:00:00Z", depth: 0 },
  // p2
  { id: "c7", postId: "p2", parentId: null, author: "kai", body: L("I can join.", "يمكنني الانضمام."), score: 4, gems: 0, createdAt: "2026-12-01T11:10:00Z", depth: 0 },
  { id: "c8", postId: "p2", parentId: "c7", author: "mira", body: L("Great, invite sent.", "ممتاز، تم إرسال الدعوة."), score: 2, gems: 0, createdAt: "2026-12-01T11:20:00Z", depth: 1 },
  { id: "c9", postId: "p2", parentId: null, author: "zain", body: L("Good luck!", "حظًا سعيدًا!"), score: 1, gems: 0, createdAt: "2026-12-01T11:30:00Z", depth: 0 },
  { id: "c10", postId: "p2", parentId: "c8", author: "kai", body: L("On my way.", "في طريقي."), score: 1, gems: 0, createdAt: "2026-12-01T11:40:00Z", depth: 2 },
  // p3
  { id: "c11", postId: "p3", parentId: null, author: "mira", body: L("Review mine please.", "راجع لعبتي من فضلك."), score: 3, gems: 0, createdAt: "2026-12-01T12:10:00Z", depth: 0 },
  { id: "c12", postId: "p3", parentId: "c11", author: "nova", body: L("Send replay link.", "أرسل رابط الإعادة."), score: 2, gems: 1, createdAt: "2026-12-01T12:20:00Z", depth: 1 },
  { id: "c13", postId: "p3", parentId: "c12", author: "mira", body: L("Link sent.", "تم إرسال الرابط."), score: 1, gems: 0, createdAt: "2026-12-01T12:30:00Z", depth: 2 },
  { id: "c14", postId: "p3", parentId: null, author: "kai", body: L("Helpful thread.", "موضوع مفيد."), score: 2, gems: 0, createdAt: "2026-12-01T12:40:00Z", depth: 0 },
  { id: "c15", postId: "p3", parentId: null, author: "zain", body: L("Coaching is great.", "التدريب رائع."), score: 1, gems: 0, createdAt: "2026-12-01T12:50:00Z", depth: 0 },
  // p4
  { id: "c16", postId: "p4", parentId: null, author: "nova", body: L("Try Rafaela or Estes.", "جرّب رافايلا أو إستس."), score: 7, gems: 1, createdAt: "2026-12-02T09:10:00Z", depth: 0 },
  { id: "c17", postId: "p4", parentId: "c16", author: "kai", body: L("Thanks!", "شكرًا!"), score: 2, gems: 0, createdAt: "2026-12-02T09:20:00Z", depth: 1 },
  { id: "c18", postId: "p4", parentId: null, author: "mira", body: L("Angela is good too.", "أنجيلا جيدة أيضًا."), score: 3, gems: 0, createdAt: "2026-12-02T09:30:00Z", depth: 0 },
  // p5
  { id: "c19", postId: "p5", parentId: null, author: "zain", body: L("Insane play!", "لعب مذهل!"), score: 8, gems: 1, createdAt: "2026-12-02T10:10:00Z", depth: 0 },
  { id: "c20", postId: "p5", parentId: "c19", author: "mira", body: L("Jinx is OP.", "جينكس قوية."), score: 4, gems: 0, createdAt: "2026-12-02T10:20:00Z", depth: 1 },
  { id: "c21", postId: "p5", parentId: "c20", author: "kai", body: L("Nerf incoming.", "تخضع لتخفيض."), score: 2, gems: 0, createdAt: "2026-12-02T10:30:00Z", depth: 2 },
  { id: "c22", postId: "p5", parentId: null, author: "nova", body: L("Great positioning.", "تموضع ممتاز."), score: 5, gems: 1, createdAt: "2026-12-02T10:40:00Z", depth: 0 },
  { id: "c23", postId: "p5", parentId: null, author: "kai", body: L("More clips please.", "المزيد من المقاطع من فضلك."), score: 2, gems: 0, createdAt: "2026-12-02T10:50:00Z", depth: 0 },
  { id: "c24", postId: "p5", parentId: "c22", author: "mira", body: L("Agreed.", "أوافق."), score: 1, gems: 0, createdAt: "2026-12-02T11:00:00Z", depth: 1 },
  { id: "c25", postId: "p5", parentId: "c24", author: "nova", body: L("Will post more.", "سأنشر المزيد."), score: 1, gems: 0, createdAt: "2026-12-02T11:10:00Z", depth: 2 },
  // p6
  { id: "c26", postId: "p6", parentId: null, author: "mira", body: L("Very useful.", "مفيد جدًا."), score: 4, gems: 0, createdAt: "2026-12-02T11:10:00Z", depth: 0 },
  { id: "c27", postId: "p6", parentId: null, author: "kai", body: L("Which runes for support?", "أي رون للدعم؟"), score: 2, gems: 0, createdAt: "2026-12-02T11:20:00Z", depth: 0 },
  // p9
  { id: "c28", postId: "p9", parentId: null, author: "kai", body: L("Zone tips help.", "نصائح المنطقة تساعد."), score: 3, gems: 0, createdAt: "2026-12-03T11:10:00Z", depth: 0 },
  { id: "c29", postId: "p9", parentId: "c28", author: "nova", body: L("Rotate early.", "دور مبكرًا."), score: 2, gems: 1, createdAt: "2026-12-03T11:20:00Z", depth: 1 },
  { id: "c30", postId: "p9", parentId: null, author: "mira", body: L("Great coach.", "مدرب رائع."), score: 4, gems: 1, createdAt: "2026-12-03T11:30:00Z", depth: 0 },
  // p10
  { id: "c31", postId: "p10", parentId: null, author: "mira", body: L("Clutch!", "قلب!"), score: 6, gems: 1, createdAt: "2026-12-03T12:10:00Z", depth: 0 },
  { id: "c32", postId: "p10", parentId: "c31", author: "zain", body: L("GG.", "GG."), score: 2, gems: 0, createdAt: "2026-12-03T12:20:00Z", depth: 1 },
]

export const notifications: Notification[] = [
  { id: "n1", type: "reply", recipient: "nova", actor: "mira", targetType: "comment", targetId: "c11", text: L("Mira replied to your comment.", "ردت ميرا على تعليقك."), read: false, createdAt: "2026-12-01T12:25:00Z" },
  { id: "n2", type: "gem", recipient: "nova", actor: "kai", targetType: "post", targetId: "p1", text: L("Kai gemmed your post.", "أعطى كاي جوهرة لمنشورك."), read: false, createdAt: "2026-12-01T13:00:00Z" },
  { id: "n3", type: "coach", recipient: "mira", actor: "nova", targetType: "post", targetId: "p3", text: L("Nova reviewed your replay.", "راجع نوفا إعادتك."), read: true, createdAt: "2026-12-01T13:30:00Z" },
  { id: "n4", type: "system", recipient: "nova", actor: null, targetType: "system", targetId: null, text: L("Welcome to the prototype.", "مرحبًا بك في النموذج."), read: true, createdAt: "2026-12-01T09:00:00Z" },
  { id: "n5", type: "reply", recipient: "kai", actor: "nova", targetType: "comment", targetId: "c17", text: L("Nova replied to you.", "رد نوفا عليك."), read: false, createdAt: "2026-12-02T09:25:00Z" },
  { id: "n6", type: "gem", recipient: "mira", actor: "zain", targetType: "post", targetId: "p5", text: L("Zain gemmed your highlight.", "أعطى زين جوهرة لتسليطك."), read: false, createdAt: "2026-12-02T10:15:00Z" },
  { id: "n7", type: "coach", recipient: "kai", actor: "nova", targetType: "post", targetId: "p9", text: L("Nova posted new coaching.", "نشر نوفا تدريبًا جديدًا."), read: true, createdAt: "2026-12-03T11:05:00Z" },
  { id: "n8", type: "system", recipient: "zain", actor: null, targetType: "system", targetId: null, text: L("Moderation tools updated.", "تم تحديث أدوات الإشراف."), read: false, createdAt: "2026-12-03T12:00:00Z" },
]

// aliases
export const COMMUNITIES = communities
export const mockCommunities = communities
export const allCommunities = communities

export const POSTS = posts
export const mockPosts = posts
export const allPosts = posts

export const COMMENTS = comments
export const mockComments = comments
export const allComments = comments

export const USERS = users
export const mockUsers = users
export const allUsers = users

export const NOTIFICATIONS = notifications
export const mockNotifications = notifications
export const allNotifications = notifications

export const demoUser = users[0]
export const nova = users[0]

export default { communities, users, posts, comments, notifications }

export function postById(id: string) {
  return posts.find((p) => p.id === id)
}

export function userByHandle(handle: string) {
  const normalized = handle.startsWith("u/") ? handle.slice(2) : handle
  return users.find(
    (u) =>
      u.handle === handle ||
      u.handle === normalized ||
      u.id === handle ||
      u.id === `u/${normalized}` ||
      u.username === normalized,
  )
}

export function communityBySlug(slug: string) {
  return communities.find((c) => c.slug === slug)
}

export function commentsByPost(postId: string) {
  return comments.filter((c) => c.postId === postId)
}

export function postsByAuthor(handle: string) {
  const resolved = userByHandle(handle)?.handle ?? handle
  return posts.filter((p) => p.author === resolved)
}

export function commentsByAuthor(handle: string) {
  const resolved = userByHandle(handle)?.handle ?? handle
  return comments.filter((c) => c.author === resolved)
}

// aliases
export const getPostById = postById
export const getUserByHandle = userByHandle
export const getCommunityBySlug = communityBySlug
export const getCommentsByPost = commentsByPost
export const getPostsByAuthor = postsByAuthor
export const getCommentsByAuthor = commentsByAuthor
