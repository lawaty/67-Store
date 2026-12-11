import type { NextConfig } from "next"

const config: NextConfig = {
  output: "standalone",
  async redirects() {
    return [
      { source: "/feed", destination: "/", permanent: false },
      { source: "/login", destination: "/account/login", permanent: true },
    ]
  },
}

export default config
