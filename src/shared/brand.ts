// Public, build-time branding values. Each instance sets these in its own .env and rebuilds.
// Next.js only inlines NEXT_PUBLIC_* when accessed as static member expressions (process.env.NEXT_PUBLIC_*).
export const brand = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "4FuN",
  nameAr: process.env.NEXT_PUBLIC_BRAND_NAME_AR || "فورفن",
  short: process.env.NEXT_PUBLIC_BRAND_SHORT || "4FuN",
  // Component adds the separating space only when a suffix is set.
  suffix: process.env.NEXT_PUBLIC_BRAND_SUFFIX || "",
  coin: process.env.NEXT_PUBLIC_BRAND_COIN || "FuN Coins",
  coinAr: process.env.NEXT_PUBLIC_BRAND_COIN_AR || "عملات فن",
  help: process.env.NEXT_PUBLIC_BRAND_HELP || "4FuN Help",
  helpAr: process.env.NEXT_PUBLIC_BRAND_HELP_AR || "مساعدة فورفن",
  adminLabel: process.env.NEXT_PUBLIC_BRAND_ADMIN_LABEL || "إدارة 4FuN",
  domain: process.env.NEXT_PUBLIC_BRAND_DOMAIN || "moba-4fun.drolez-apps.cloud",
  icon: process.env.NEXT_PUBLIC_BRAND_ICON || "/brand-4fun.svg",
  logo64: process.env.NEXT_PUBLIC_BRAND_LOGO_64 || "/logo-4fun.svg",
  logo128: process.env.NEXT_PUBLIC_BRAND_LOGO_128 || "/logo-4fun.svg",
  logo256: process.env.NEXT_PUBLIC_BRAND_LOGO_256 || "/logo-4fun.svg",
  coin64: process.env.NEXT_PUBLIC_BRAND_COIN_64 || "/coin-4fun.svg",
  coin128: process.env.NEXT_PUBLIC_BRAND_COIN_128 || "/coin-4fun.svg",
  coin256: process.env.NEXT_PUBLIC_BRAND_COIN_256 || "/coin-4fun.svg",
} as const
