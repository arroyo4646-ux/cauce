# Cauce Bridge

Local, zero-dependency HTTP bridge that reads the OpenCode V2 SQLite database in
**read-only** mode and serves the aggregate JSON contract in
[`docs/API.md`](../docs/API.md) to the Cauce iOS app, Expo Go app and web preview.
It also exposes read-only host/VM observability at `GET /api/system`.

Requires Node.js **>= 22.5** (uses the built-in `node:sqlite` module). There are
no npm dependencies and no install step. Node prints an `ExperimentalWarning`
for `node:sqlite`; it is harmless.

## Privacy

- The database is opened with `new DatabaseSync(path, { readOnly: true })`;
  the bridge never writes to OpenCode.
- Prompt text, message text, reasoning text and file/tool contents are **never
  returned**. The bridge reads only metadata, timestamps, token/cost counters,
  model ids and tool names/statuses. Snapshot and session-detail responses only
  expose aggregates and session metadata.
- `GET /api/system` returns only host/VM metadata: hostname, distro, kernel,
  architecture, hardware vendor/model, timezone and reboot flag; uptime; CPU,
  memory/swap, real filesystems, real network interfaces (no loopback,
  link-local or container-virtual interfaces), TCP listening ports, systemd
  units, process name/PID/RSS (never cmdline) and the bridge's own runtime
  stats. It **never** returns environment variables, command lines, process
  arguments, file contents, user paths or credentials.
- `CAUCE_TOKEN` adds bearer authentication to every `/api/*` route except
  `/api/health` (including `/api/system`). Use it when the bridge is reachable
  from other devices on your LAN and keep traffic on a trusted local network.
- Error responses are short Spanish messages; file paths (other than
  `opencode.dbPath` in `/api/health`), SQL and stack traces are never exposed.

## Quick start

```bash
cd bridge
npm start
# → Cauce bridge · http://localhost:8787 · DB /home/<you>/.local/share/opencode/opencode.db
```

From another device on the same network, use
`http://<workstation-lan-ip>:8787` as the server URL in the app.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `CAUCE_PORT` | `8787` | HTTP port |
| `CAUCE_HOST` | `0.0.0.0` | Bind address (use `127.0.0.1` to stay local-only) |
| `CAUCE_DB` | `~/.local/share/opencode/opencode.db` | OpenCode V2 SQLite database |
| `CAUCE_TOKEN` | unset | If set, require `Authorization: Bearer <token>` on `/api/*` except `/api/health` |
| `CAUCE_WEB_DIR` | `<repo>/web` | Static preview directory served at `/` (API routes take priority) |
| `CAUCE_TZ` | server time zone | Default IANA time zone when `tz` is omitted (e.g. `Europe/Madrid`) |

Example:

```bash
CAUCE_HOST=0.0.0.0 CAUCE_PORT=8787 \
CAUCE_TZ=Europe/Madrid CAUCE_TOKEN='cambia-esto' \
CAUCE_DB="$HOME/.local/share/opencode/opencode.db" \
npm start
```

## Endpoints

```bash
# Public health check (no auth)
curl -s http://localhost:8787/api/health

# Snapshot (range: today | 7d | 30d | all; tz: IANA; limit: 1..500)
curl -s -H "Authorization: Bearer $CAUCE_TOKEN" \
  "http://localhost:8787/api/snapshot?range=today&tz=Europe/Madrid"

curl -s -H "Authorization: Bearer $CAUCE_TOKEN" \
  "http://localhost:8787/api/snapshot?range=7d&tz=Europe/Madrid&limit=50"

# Host/VM observability (uptime, CPU, memory, disks, network, services, processes, bridge)
# Requires bearer auth when CAUCE_TOKEN is set (401 otherwise); GET/HEAD only (405 otherwise).
curl -s -H "Authorization: Bearer $CAUCE_TOKEN" \
  "http://localhost:8787/api/system"

# Whole-session detail (404 "Sesión no encontrada" when unknown)
curl -s -H "Authorization: Bearer $CAUCE_TOKEN" \
  "http://localhost:8787/api/sessions/ses_..."

# Optional convenience alias around the session list
curl -s -H "Authorization: Bearer $CAUCE_TOKEN" \
  "http://localhost:8787/api/sessions?range=7d&tz=Europe/Madrid&limit=50"
```

Errors use JSON: `400` invalid `range`/`tz`/`limit`, `401` invalid/missing
token, `404` unknown route or session, `405` unsupported method on
`/api/system`, `503` database missing/unreadable on data routes.
`/api/health` always answers `200` and reports `ok: false` with
`opencode.connected: false` and a Spanish `error` when the database cannot be
opened. Responses send `Content-Type: application/json; charset=utf-8`,
`Cache-Control: no-store` and permissive CORS headers; `OPTIONS` returns `204`.

Static files from `CAUCE_WEB_DIR` are served for `GET`/`HEAD` at `/` (with
`/` → `index.html`), with MIME types for HTML/CSS/JS/JSON/SVG/PNG/woff2 and
webmanifest, and path-traversal/symlink-escape protection.

## Host / VM observability (`GET /api/system`)

`GET /api/system` (and `HEAD`) uses the same bearer auth as the other `/api/*`
routes — public only when `CAUCE_TOKEN` is unset; it takes no query params and
returns `405` for other methods. The full JSON contract is in
[`docs/API.md`](../docs/API.md); the response always carries
`schemaVersion: 1` and includes:

- **host**: hostname, platform, distro (`/etc/os-release`), kernel, arch,
  hardware vendor/model (DMI), timezone and `rebootRequired`.
- **uptime**: seconds and `bootedAt`.
- **cpu**: model, logical cores, sampled usage (~200 ms), per-core usage, load
  average (1/5/15 min) and temperature when a sensor is available.
- **memory**: RAM total/used/available/free, buffers, cached and swap totals.
- **storage**: real mounted filesystems, deduplicated by device, `/` first, up
  to 6 entries.
- **network**: non-loopback, non-link-local, non-virtual interfaces (e.g.
  `eth0`, `tailscale0`; `state: "up"` when operstate is `unknown` but `IFF_UP`
  and carrier are active) plus TCP LISTEN ports.
- **services**: systemd running/failed counts and items — failed first, then
  key units (`cauce-bridge.service`, `tailscaled.service`, `ssh.service`,
  `systemd-journald.service`, `docker.service`, `containerd.service`,
  `fail2ban.service`, `postgresql@16-main.service`), then alphabetical, max 20.
- **processes**: total visible processes and top 5 by RSS with only `comm`
  name, PID and RSS (never cmdline).
- **bridge**: PID, version, Node version, uptime, RSS and `tokenProtected`.

Every source is read best-effort: if a section cannot be read, its `available`
flag is `false` with neutral values (`0`, `[]`, `null`) and the response still
returns `200`. A failed `systemctl` yields `services.available: false` rather
than an error. `generatedAt` changes per request because CPU/network are
sampled.

## Demo fixtures

`scripts/build-demo.mjs` generates deterministic synthetic demo data with a
fixed seed; it never reads the real database. It writes:

- `fixtures/demo-today.json`, `fixtures/demo-7d.json`, `fixtures/demo-30d.json`,
  `fixtures/demo-all.json`, `fixtures/demo-session-details.json`
- identical copies under `web/data/` and `ios/Cauce/Resources/Demo/`

```bash
cd bridge
npm run demo
```

Demo snapshots are anchored at `2026-12-23T22:40:00+01:00` (`Europe/Madrid`),
carry `source.kind: "demo"`, and include one live session (`ses_demo_live`) in
`active`. Session details cover every session listed in the snapshots; step
token sums and session summaries match exactly. The demo System payload lives
with each client (`web/data/demo-system.json` and Expo's `getDemoSystemInfo()`).

## Tests

```bash
cd bridge
npm test
```

**58/58** tests pass (`node:test`/`node:assert`): 10 unit, 8 server, 6
demo/fixtures, 24 System collector/parser and 10 `/api/system` server tests.
They use a temporary synthetic SQLite database and the generated fixtures, and
cover time-zone boundaries (Madrid and New York, DST), token/cache/tool math,
deltas, active sessions, session detail, auth, errors, static serving, privacy
and demo consistency, plus System pure parsers, safe degradation, bearer 401,
GET/HEAD, 405 other methods and a real local HTTP integration with
`sampleMs: 20`.

## Layout

- `src/server.js` — HTTP server, routing, auth, CORS, static serving; exports
  `createApp` and `startServer`.
- `src/opencode.js` — read-only SQLite ingestion and aggregation; exports pure
  `computeSnapshot` / `computeSessionDetail` helpers.
- `src/system.js` — read-only host/VM collector for `/api/system`; pure parsers
  for `/proc`, `os-release`, DMI, disk/network/port/systemd output and safe
  per-section degradation.
- `src/time.js` — `Intl`-based time-zone and DST-safe local-day helpers.
- `src/format.js` — model display names, pricing/estimated cache savings,
  es-ES formatting and data-derived Spanish insights.
- `scripts/build-demo.mjs` — deterministic demo generator and copy step.
- `test/` — `node:test` suites and synthetic database helper, including
  `system.test.js` and `server-system.test.js`.
