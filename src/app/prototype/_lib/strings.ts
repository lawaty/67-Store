/**
 * Prototype chrome strings (English/Arabic) and the `pick` helper.
 * Prototype only — remove with /prototype.
 */
import type { Locale } from "@/i18n/locale"

export type L10n = { en: string; ar: string }

export function pick(l10n: L10n, locale: string | Locale): string {
  return locale === "ar" ? l10n.ar : l10n.en
}

export const strings = {
  wordmark: { en: "4FuN Proto", ar: "فورفن تجريبي" },
  tagline: { en: "Reddit-style community prototype", ar: "نموذج مجتمع بأسلوب ريديت" },
  session: {
    guest: { en: "Guest", ar: "زائر" },
    demo: { en: "u/nova (coach)", ar: "u/nova (مدرب)" },
    toggle: { en: "Toggle demo session", ar: "تبديل جلسة التجربة" },
  },
  nav: {
    home: { en: "Home", ar: "الرئيسية" },
    communities: { en: "Communities", ar: "المجتمعات" },
    notifications: { en: "Notifications", ar: "الإشعارات" },
  },
  bell: { en: "Notifications", ar: "الإشعارات" },
  avatar: { en: "Profile", ar: "الملف الشخصي" },
  theme: { en: "Theme", ar: "المظهر" },
  language: { en: "Language", ar: "اللغة" },
  placeholder: {
    title: { en: "Front feed coming in Unit 1", ar: "الخلاصة قادمة في الوحدة 1" },
    body: {
      en: "This is Unit 0: tokens, scaffold, mock data and shell only. No backend, no live links.",
      ar: "هذه الوحدة 0: الرموز والهيكل والبيانات الوهمية والغلاف فقط. بدون خلفية ولا روابط حية.",
    },
  },
  feed: {
    sort: {
      hot: { en: "Hot", ar: "الأكثر رواجًا" },
      new: { en: "New", ar: "الأحدث" },
      top: { en: "Top", ar: "الأعلى" },
    },
    chips: {
      all: { en: "All", ar: "الكل" },
    },
    banner: {
      title: { en: "Join the community", ar: "انضم للمجتمع" },
      body: { en: "Sign in to post, comment, and gem.", ar: "سجّل الدخول للنشر والتعليق وإعطاء الجواهر." },
      cta: { en: "Sign in", ar: "تسجيل الدخول" },
    },
    card: {
      by: { en: "by", ar: "بواسطة" },
      in: { en: "in", ar: "في" },
      gems: { en: "gems", ar: "جواهر" },
      comments: { en: "comments", ar: "تعليقات" },
    },
    vote: {
      up: { en: "Upvote", ar: "تصويت إيجابي" },
      down: { en: "Downvote", ar: "تصويت سلبي" },
      gem: { en: "Gem", ar: "جوهرة" },
    },
  },
  shell: {
    home: { en: "Home", ar: "الرئيسية" },
    explore: { en: "Explore", ar: "استكشف" },
    communities: { en: "Communities", ar: "المجتمعات" },
    notifications: { en: "Notifications", ar: "الإشعارات" },
    profile: { en: "Profile", ar: "الملف الشخصي" },
    create: { en: "Create", ar: "إنشاء" },
    more: { en: "More", ar: "المزيد" },
    about: { en: "About 4FuN", ar: "حول فورفن" },
    aboutBody: { en: "A community for MLBB players, coaches and squads.", ar: "مجتمع للاعبي MLBB والمدربين والفرق." },
    trending: { en: "Trending communities", ar: "مجتمعات رائجة" },
    online: { en: "online", ar: "متصل" },
    members: { en: "members", ar: "عضو" },
    join: { en: "Join", ar: "انضم" },
    joined: { en: "Joined", ar: "منضم" },
    leave: { en: "Leave", ar: "مغادرة" },
    createPost: { en: "Create post", ar: "إنشاء منشور" },
    viewAll: { en: "View all", ar: "عرض الكل" },
    footer: { en: "Prototype · mock data · no backend", ar: "نموذج · بيانات وهمية · بدون خلفية" },
  },
  composer: {
    title: { en: "Create a post", ar: "إنشاء منشور" },
    community: { en: "Community", ar: "المجتمع" },
    flair: { en: "Flair", ar: "الوسم" },
    titlePlaceholder: { en: "Title", ar: "العنوان" },
    bodyPlaceholder: { en: "Share your build, clip or question…", ar: "شارك بناءك أو مقطعك أو سؤالك…" },
    submit: { en: "Post", ar: "نشر" },
    cancel: { en: "Cancel", ar: "إلغاء" },
    signInFirst: { en: "Sign in to post", ar: "سجّل الدخول للنشر" },
    emptyTitle: { en: "Add a title to post", ar: "أضف عنوانًا للنشر" },
  },
  postDetail: {
    comments: { en: "Comments", ar: "التعليقات" },
    addComment: { en: "Add a comment…", ar: "أضف تعليقًا…" },
    comment: { en: "Comment", ar: "تعليق" },
    reply: { en: "Reply", ar: "رد" },
    sortBest: { en: "Best", ar: "الأفضل" },
    sortNew: { en: "New", ar: "الأحدث" },
    sortTop: { en: "Top", ar: "الأعلى" },
    noComments: { en: "No comments yet. Start the thread.", ar: "لا تعليقات بعد. ابدأ النقاش." },
    back: { en: "Back to feed", ar: "العودة للخلاصة" },
    signInToComment: { en: "Sign in to comment", ar: "سجّل الدخول للتعليق" },
    notFound: { en: "Post not found.", ar: "المنشور غير موجود." },
  },
  community: {
    posts: { en: "Posts", ar: "منشورات" },
    about: { en: "About", ar: "حول" },
    members: { en: "Members", ar: "الأعضاء" },
    noPosts: { en: "No posts yet.", ar: "لا منشورات بعد." },
    backToExplore: { en: "Explore communities", ar: "استكشف المجتمعات" },
    notFound: { en: "Community not found.", ar: "المجتمع غير موجود." },
  },
  explore: {
    title: { en: "Explore communities", ar: "استكشف المجتمعات" },
    subtitle: { en: "Find your game, your squad, your coach.", ar: "اعثر على لعبتك وفريقك ومدربك." },
    search: { en: "Search communities", ar: "ابحث عن المجتمعات" },
    noResults: { en: "No communities match.", ar: "لا مجتمعات مطابقة." },
  },
  profile: {
    posts: { en: "Posts", ar: "منشورات" },
    comments: { en: "Comments", ar: "تعليقات" },
    karma: { en: "Karma", ar: "الكارما" },
    joined: { en: "Joined communities", ar: "المجتمعات المنضم إليها" },
    noPosts: { en: "No posts yet.", ar: "لا منشورات بعد." },
    noComments: { en: "No comments yet.", ar: "لا تعليقات بعد." },
    edit: { en: "Edit profile", ar: "تعديل الملف" },
    coach: { en: "Verified coach", ar: "مدرب معتمد" },
    member: { en: "Member", ar: "عضو" },
    moderator: { en: "Moderator", ar: "مشرف" },
    notFound: { en: "User not found.", ar: "المستخدم غير موجود." },
  },
  notifications: {
    title: { en: "Notifications", ar: "الإشعارات" },
    markAllRead: { en: "Mark all read", ar: "تعليم الكل كمقروء" },
    empty: { en: "You're all caught up.", ar: "لا جديد، كل شيء مقروء." },
    unread: { en: "unread", ar: "غير مقروء" },
    all: { en: "All", ar: "الكل" },
    unreadTab: { en: "Unread", ar: "غير المقروء" },
  },
} as const

export const chromeStrings = strings
export const protoStrings = strings
export default strings


export function timeAgo(iso: string, locale: string | Locale): string {
  const then = new Date(iso).getTime()
  const now = Date.now()
  const diff = Math.max(0, now - then)
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return locale === "ar" ? "الآن" : "just now"
  if (mins < 60) return locale === "ar" ? `منذ ${mins} دقيقة` : `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return locale === "ar" ? `منذ ${hours} ساعة` : `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return locale === "ar" ? `منذ ${days} يوم` : `${days}d ago`
  const months = Math.floor(days / 30)
  return locale === "ar" ? `منذ ${months} شهر` : `${months}mo ago`
}

export function compact(n: number): string {
  if (n < 1000) return String(n)
  const v = n / 1000
  const s = v >= 10 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, "")
  return `${s}k`
}
