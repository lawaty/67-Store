# Operations runbook — 4FuN (moba-4fun)

This is the operating manual for the staging host (`moba-4fun.drolez-apps.cloud`).
Production will be `moba-4fun.lol`; nothing here changes at cutover except DNS,
`APP_URL`, and `NEXT_PUBLIC_BRAND_DOMAIN`.

## What runs where

| Component | Manager | Where |
|---|---|---|
| Web app | PM2 process `moba-4fun` | port `3102`, proxied by OpenLiteSpeed |
| Telegram bot | systemd `moba-4fun-bot.service` (`User=moba-4fun`) | `/home/moba-4fun/67` |
| Health probe | `moba-4fun-probe.timer` (60s) | `/usr/local/bin/moba-4fun-probe.sh` |
| Backups | cron `03:15` | `/usr/local/bin/moba-4fun-backup.sh` |
| Off-box upload | cron `03:45` | `/usr/local/bin/moba-4fun-offbox.sh` |
| Worker tick (safety net) | cron every minute | `/usr/local/bin/moba-4fun-scheduler` |

Datastores: MariaDB database `fourfun` on `127.0.0.1:3306`; Redis on `6379`.

## Releasing

The only supported door to production is:

```bash
cd /home/moba-4fun.drolez-apps.cloud/app
bash scripts/release.sh
```

It does, in order: refuse a dirty working tree (ignoring `.opencode/context`) →
gate (`tsc --noEmit`, `vitest run`, `prisma validate`, `prisma migrate status`) →
tag `deploy-<UTC>` → export that tag with `git archive` → copy `.env` and runtime
flag files → require ≥1.2 GB `MemAvailable` → take a pre-deploy dump and push it
off-box → run `deploy.sh` (build, `prisma migrate deploy`, swap `.next`, PM2
reload, health loop, automatic rollback).

Dry run without deploying or testing:

```bash
GATE_TESTS=0 CHECK_ONLY=1 bash scripts/release.sh
```

Never deploy from a working copy. `deploy.sh` builds from `SRC_DIR`, which the
wrapper points at the exported tag.

## Backups

Every night:

1. `moba-4fun-backup.sh` — MariaDB `fourfun` dump, bot SQLite snapshot (via the
   SQLite backup API), and a `config-*.tar.gz` containing both `.env` files,
   systemd units, cron files and the LiteSpeed vhost.
2. `moba-4fun-offbox.sh` — uploads everything through an **rclone crypt** remote
   to R2 (`moba-4fun/encrypted`). The bucket only ever holds ciphertext.

Retention: 30 days locally (`/var/backups/moba-4fun`, `700`), 40 days remotely.

Secrets live in `/etc/moba-4fun/` (all `600`): `ops.env` (Discord webhook),
`r2.env` (R2 keys), `rclone-crypt.env` (obscured crypt passwords). **The plain
crypt passphrase is in your password manager — it is deliberately not stored on
the host.** Without it the off-box backups cannot be decrypted.

## Restore drill

Run this after any change to the backup scripts, and before a production cutover.

```bash
# 1. MariaDB: restore newest dump into a scratch database
DUMP=$(ls -1t /var/backups/moba-4fun/fourfun-*.sql.gz | head -1)
mysql -u root -e "DROP DATABASE IF EXISTS fourfun_restorecheck; \
  CREATE DATABASE fourfun_restorecheck CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
zcat "$DUMP" | mysql -u root fourfun_restorecheck

# 2. compare every table's row count against live
mysql -u root -N -e "select table_name from information_schema.tables \
  where table_schema='fourfun'" | while read -r t; do
  l=$(mysql -u root -N -e "select count(*) from fourfun.\`$t\`")
  r=$(mysql -u root -N -e "select count(*) from fourfun_restorecheck.\`$t\`")
  [ "$l" != "$r" ] && echo "MISMATCH $t live=$l restored=$r"
done
mysql -u root -e "DROP DATABASE fourfun_restorecheck"

# 3. bot SQLite
gunzip -c "$(ls -1t /var/backups/moba-4fun/bot-storedb-*.db.gz | head -1)" > /tmp/b.db
python3 -c "import sqlite3;c=sqlite3.connect('file:/tmp/b.db?mode=ro',uri=True);\
print(c.execute('PRAGMA integrity_check').fetchone()[0],\
c.execute('select count(*) from users').fetchone()[0],\
c.execute('select count(*) from orders').fetchone()[0])"
rm -f /tmp/b.db
```

Expected on staging: 36 tables; `Product` = 105, `Client`/`Order`/`Payment` = 0.
Bot: `ok`, 141 users, 127 orders.

Off-box check (proves encryption and remote copy are readable):

```bash
set -a; . /etc/moba-4fun/r2.env; . /etc/moba-4fun/rclone-crypt.env; set +a
export RCLONE_CONFIG_R2_TYPE=s3 RCLONE_CONFIG_R2_PROVIDER=Cloudflare \
  RCLONE_CONFIG_R2_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" \
  RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" \
  RCLONE_CONFIG_R2_ENDPOINT="$R2_ENDPOINT" RCLONE_CONFIG_R2_REGION=auto \
  RCLONE_CONFIG_R2CRYPT_TYPE=crypt RCLONE_CONFIG_R2CRYPT_REMOTE="r2:$R2_BUCKET/encrypted" \
  RCLONE_CONFIG_R2CRYPT_PASSWORD="$R2CRYPT_PASSWORD" \
  RCLONE_CONFIG_R2CRYPT_PASSWORD2="$R2CRYPT_PASSWORD2"
rclone lsl r2crypt:
```

A row-count difference of a few rows is normal if the dump is minutes old and
the worker loop has run since; the restored database is a consistent snapshot
*as of the dump*.

## Monitoring

`moba-4fun-probe.sh` checks origin and public HTTP, MariaDB, Redis, bot state,
scheduler heartbeat, disk (warn 85%, critical 92%), origin certificate expiry
(<14 days), local backup freshness and off-box freshness. Alerts go to the
Discord webhook in `ops.env`, with 3-strike and cooldown dedup plus recovery
notices. Probe state lives in `/var/lib/moba-4fun/probe/`.

**Known gap:** every check is initiated from this host, so a total host failure
is invisible. An external pinger (e.g. UptimeRobot on the public URL) is
required and is not yet configured.

## Emergency

| Symptom | Action |
|---|---|
| Bad deploy | `deploy.sh` restores `.next.prev` automatically; otherwise `git checkout <previous tag>` and rerun the release |
| Bad migration | no down-migrations exist — restore the `predeploy-*.sql.gz` taken by the release wrapper |
| Bot down | `systemctl restart moba-4fun-bot`; if it gives up, `systemctl status` shows the last error |
| Disk full | `journalctl --vacuum-size=150M`, `apt-get clean`, prune `.vscode-server/cli/servers` and `/root/.cache` |
| Payments not matching | check the scheduler heartbeat and the probe's `scheduler` state |
