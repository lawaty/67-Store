// PM2 process definition. Defaults target the 4FuN (moba-4fun) app; other
// checkouts must override APP_DIR, PM2_APP, and PORT.
const appDir = process.env.APP_DIR || "/home/moba-4fun.drolez-apps.cloud/app"
const name = process.env.PM2_APP || "moba-4fun"
const port = process.env.PORT || "3102"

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
