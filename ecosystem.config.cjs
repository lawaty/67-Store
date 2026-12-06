// PM2 process definition. Defaults preserve the 67-store process; a second
// site overrides APP_DIR, PM2_APP and PORT (for example 4FuN on 3102).
const appDir = process.env.APP_DIR || "/home/67-store.online/app"
const name = process.env.PM2_APP || "67-store"
const port = process.env.PORT || "3100"

module.exports = {
  apps: [
    {
      name,
      script: "server.js",
      cwd: appDir,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "600M",
      min_uptime: "15s",
      max_restarts: 15,
      restart_delay: 4000,
      exp_backoff_restart_delay: 200,
      // SIGTERM lets Next finish in-flight requests before PM2 escalates.
      kill_signal: "SIGTERM",
      kill_timeout: 10000,
      env: {
        NODE_ENV: "production",
        PORT: port,
        HOSTNAME: "127.0.0.1",
      },
    },
  ],
}
