# Cauce Bridge API v1

The bridge is a zero-dependency Node.js (>= 22.5, uses `node:sqlite`) HTTP server that reads the OpenCode V2 SQLite database in **read-only** mode and exposes aggregate JSON to the iOS app and web preview. It never returns prompts, message text, reasoning text, file contents or credentials.

Base URL (default): `http://0.0.0.0:8787` → from the phone `http://<workstation-lan-ip>:8787`.

Environment:

| Variable | Default | Meaning |
|---|---|---|
| `CAUCE_PORT` | `8787` | HTTP port |
| `CAUCE_HOST` | `0.0.0.0` | Bind address |
| `CAUCE_DB` | `~/.local/share/opencode/opencode.db` | OpenCode V2 database |
| `CAUCE_TOKEN` | unset | If set, every `/api/*` request except `/api/health` must send `Authorization: Bearer <token>` |
| `CAUCE_WEB_DIR` | `<repo>/web` if present | Static web preview directory served at `/` |
| `CAUCE_TZ` | server time zone | Default IANA time zone when `tz` is omitted |

All timestamps are **milliseconds since Unix epoch** (numbers). All ratios are fractions in `[0, 1]` unless named `*Pct`. Costs are USD. `null` is explicit where a value cannot be computed; arrays are always present (never `null`), even when empty. `generatedAt` lets the client show freshness.

## `GET /api/health` (no auth)

```json
{
  "ok": true,
  "name": "cauce-bridge",
  "version": "1.0.0",
  "time": 1798065369401,
  "opencode": { "connected": true, "dbPath": "/home/dev/.local/share/opencode/opencode.db", "version": "2.6.4" }
}
```

`opencode.version` is read from the newest `session_v2.version` when available, else `null`. If the database is missing/unreadable, return 200 with `ok: false`, `opencode.connected: false`, `error` (Spanish, human-readable, no secrets) so the app can explain it. If `CAUCE_TOKEN` is set, `GET /api/health` remains public.

## `GET /api/system`

Observabilidad de la máquina donde corre el bridge (VM o host Linux). Requiere el mismo bearer que el resto de `/api/*`; no admite query params ni métodos distintos de `GET`/`HEAD` (`405`). Todas las claves y arrays existen siempre; las secciones que no se puedan leer en el sistema devuelven `available: false` con valores neutros (`0`, `[]`, `null`). Los timestamps son milisegundos Unix; las fracciones están en `[0, 1]`.

```jsonc
{
  "schemaVersion": 1,
  "generatedAt": 1798199000000,
  "source": { "kind": "system", "label": "VM local", "privacy": "local" },
  "host": {
    "hostname": "t3-vm",
    "platform": "linux",
    "distro": "Ubuntu 24.04.1 LTS",          // /etc/os-release PRETTY_NAME; null si no existe
    "kernel": "6.8.0-45-generic",
    "arch": "x64",
    "hardwareVendor": "QEMU",                 // DMI sys_vendor; null si no se puede leer
    "hardwareModel": "Standard PC (Q35 + ICH9, 2009)", // DMI product_name; null si no
    "timezone": "Europe/Madrid",              // zona por defecto del bridge
    "rebootRequired": false                   // /run/reboot-required o /var/run/reboot-required
  },
  "uptime": {
    "seconds": 1126560,                       // os.uptime() redondeado hacia abajo
    "bootedAt": 1797072440000                 // generatedAt - uptime*1000
  },
  "cpu": {
    "available": true,
    "model": "AMD EPYC 7763 64-Core Processor", // null si no se conoce
    "cores": 4,                               // CPUs lógicas
    "speedMHz": 2445,                         // null si no se conoce
    "usage": 0.124,                           // uso medio 0..1 muestreado ~200 ms; null si no disponible
    "perCore": [0.08, 0.14, 0.1, 0.17],       // 0..1 por CPU; [] si no disponible
    "loadAverage": [0.42, 0.38, 0.31],        // [1m, 5m, 15m]
    "temperatureC": 43.5                      // null si no hay sensor térmico
  },
  "memory": {
    "available": true,
    "totalBytes": 16777216000,
    "usedBytes": 6375342080,                  // total - available
    "availableBytes": 10401873920,            // MemAvailable
    "freeBytes": 2147483648,
    "buffersBytes": 134217728,
    "cachedBytes": 5033164800,
    "swapTotalBytes": 2147483648,
    "swapUsedBytes": 0,                       // swapTotal - swapFree
    "usedPct": 0.38,                          // usedBytes / totalBytes
    "swapUsedPct": 0                          // swapUsedBytes / swapTotalBytes (0 si no hay swap)
  },
  "storage": {
    "available": true,
    "items": [                                // "/" primero; hasta 6 sistemas de archivos reales sin repetir dispositivo (statfs)
      {
        "mount": "/", "device": "/dev/sda1", "filesystem": "ext4",
        "totalBytes": 54000000000, "usedBytes": 25000000000,
        "availableBytes": 26000000000, "usedPct": 0.46 // usedBytes / totalBytes
      }
    ]
  },
  "network": {
    "available": true,
    "interfaces": [                           // sin loopback, link-local (fe80::) ni interfaces virtuales de contenedores (veth*, br-*, docker*, virbr*, cni*); máx. 8; orden por rx+tx descendente
      { "name": "eth0", "addresses": ["2.28.38.64"], "state": "up", "rxBytes": 123456, "txBytes": 654321 } // state: operstate; si es "unknown" con IFF_UP y carrier activo → "up"
    ],
    "listeningPorts": [22, 443, 8787]         // puertos TCP en LISTEN (IPv4+IPv6), únicos y ordenados; máx. 40
  },
  "services": {
    "available": true,                        // false si systemctl no está disponible
    "running": 9,
    "failed": 0,
    "items": [                                // running + failed; failed primero, luego servicios clave (cauce-bridge, tailscaled, ssh, systemd-journald, docker, containerd, fail2ban, postgresql) y luego alfabético; máx. 20
      { "name": "cauce-bridge.service", "active": "active", "sub": "running" }
    ]
  },
  "processes": {
    "available": true,
    "total": 142,                             // procesos visibles en /proc
    "top": [ { "pid": 3766818, "name": "node", "rssBytes": 16200000 } ] // top 5 por RSS; solo nombre (comm), nunca cmdline
  },
  "bridge": {
    "pid": 3766818,
    "version": "1.0.0",
    "nodeVersion": "v22.24.0",
    "uptimeSeconds": 3600,                    // process.uptime()
    "rssBytes": 16200000,
    "tokenProtected": true                    // CAUCE_TOKEN configurado
  }
}
```

Privacidad: no se devuelven variables de entorno, líneas de comandos, argumentos de procesos, contenido de archivos, rutas de usuario ni credenciales. Las direcciones de red son las de las interfaces no virtuales (LAN/Tailscale) sin loopback ni IPv6 link-local. Si `systemctl` falla o no existe, `services.available` es `false` y la respuesta sigue siendo `200`. `generatedAt` cambia en cada petición (se muestrea CPU/red durante la petición).

## `GET /api/snapshot`

Query:

| Param | Default | Notes |
|---|---|---|
| `range` | `7d` | `today` \| `7d` \| `30d` \| `all` |
| `tz` | `CAUCE_TZ` or system | IANA zone, e.g. `Europe/Madrid`; invalid → `400 { "error": "..." }` |
| `limit` | `100` | Max session summaries in `sessions` (1–500) |

Range boundaries (local time in `tz`, converted to UTC ms; `to` exclusive = now):

- `today`: local midnight → now. Series bucket `hour`, 24 points (00…23 local hours; future hours are zero).
- `7d`: local midnight 6 days ago → now. Series bucket `day`, 7 points ending today.
- `30d`: local midnight 29 days ago → now. Series bucket `day`, 30 points.
- `all`: local midnight of earliest recorded activity (`session_v2.time_created`/message) → now. Series bucket `day`; if more than 180 days, still bucket by day (client charts handle arbitrary counts) but cap gap-filling at 400 days.

Aggregates (`summary`, `hourly`, `weekly`, `heatmap`, `models`, `tools`, `projects`) are computed from **activity whose timestamp falls inside `[from, to)`**, even if a session started earlier. `sessions` lists sessions with at least one message/part inside the range, sorted by `updatedAt` descending, capped at `limit`; each summary reflects the **whole session** with `totalTokens` among the keys. `sessionTotal` is the number of matching sessions before the limit. `active` always reflects the live state regardless of range (max 5): sessions with `time_idle IS NULL` AND `updatedAt >= now - 30 minutes`; computed from the whole session.

### Snapshot object

```jsonc
{
  "schemaVersion": 1,
  "generatedAt": 1798065369401,
  "range": { "key": "today", "from": 1798062000000, "to": 1798065369401, "timezone": "Europe/Madrid" },
  "source": { "kind": "opencode", "label": "OpenCode local", "privacy": "local" },

  "summary": {
    "totalTokens": 25834120,        // input + output + reasoning + cacheRead + cacheWrite
    "billableTokens": 1420300,      // input + output + reasoning + cacheWrite
    "inputTokens": 1180000,
    "outputTokens": 96000,
    "reasoningTokens": 144300,
    "cacheReadTokens": 23500000,
    "cacheWriteTokens": 3800,
    "cost": 3.84,
    "currency": "USD",
    "sessions": 9,                  // top-level sessions (parent_id IS NULL) with activity in range
    "subagentSessions": 4,          // sessions with parent_id NOT NULL with activity in range
    "prompts": 64,                  // user messages in range
    "steps": 412,                   // assistant model calls (messages with tokens or model) in range
    "toolCalls": 604,               // tool parts with state.status completed or error in range
    "toolSucceeded": 597,
    "toolFailed": 7,
    "toolSuccessRate": 0.9884,      // succeeded / (succeeded + failed); 0 when no calls
    "activeDays": 1,
    "streakDays": 1,                // consecutive local days with activity ending today (or yesterday if today still empty)
    "cacheHitRate": 0.956,          // cacheRead / (input + cacheRead + cacheWrite); 0 when denominator is 0
    "cacheLeverage": 19.8,          // cacheRead / max(1, input + cacheWrite)
    "reasoningShare": 0.058,        // reasoning / (output + reasoning); 0 when denominator is 0
    "tokensPerStep": 62699.8,       // totalTokens / steps; 0 when steps = 0
    "tokensPerPrompt": 403658.1,    // totalTokens / prompts; 0 when prompts = 0
    "medianFirstTokenMs": 318,      // median (firstToken - created) over assistant steps with both; null if none
    "medianStepDurationMs": 1640,   // median ((streamed ?? completed ?? created) - created) when > 0; null if none
    "medianOutputSpeed": 38.6,      // median (output + reasoning) / (durationMs / 1000) over steps with duration > 0 and tokens > 0; null if none
    "avgSessionTokens": 2870458,    // mean session totalTokens over sessions in range (whole session); 0 when none
    "maxSessionTokens": 8402000,
    "peakHour": 22,                 // local hour 0–23 with most totalTokens; null when no activity
    "peakWeekday": 2,               // 0 = Monday … 6 = Sunday, most totalTokens; null when no activity
    "busyMinutes": 48.5,            // sum of session busy durations for sessions active in range: (idle ?? now) - busy, clamped >= 0
    "tokensPerBusyMinute": 532662.3,
    "estimatedCacheSavings": 4.62   // USD, demo only: cache reads × (input price − cache-read price) using the synthetic demo price table; null for live OpenCode data (no verified price table)
  },

  "deltas": {
    // Fractional change vs previous equivalent window: (current - previous) / previous.
    // Previous window: today → yesterday up to the same local clock time; 7d/30d → immediately preceding N days; all → null.
    // null when the previous value is 0 or unavailable.
    "totalTokens": 0.18, "cost": 0.11, "sessions": 0.12, "prompts": 0.08,
    "outputTokens": 0.06, "cacheHitRate": 0.004, "reasoningShare": 0.02,
    "medianFirstTokenMs": -0.07, "tokensPerPrompt": 0.09
  },

  "series": {
    "bucket": "hour",              // "hour" for today, "day" otherwise
    "points": [
      {
        "t": 1798062000000, "label": "00:00", // 24h time for hour buckets, "23 dic" for day buckets (es-ES short)
        "totalTokens": 1204000, "inputTokens": 42000, "outputTokens": 3100, "reasoningTokens": 6400,
        "cacheReadTokens": 1148500, "cacheWriteTokens": 0,
        "cost": 0.12, "sessions": 2, "prompts": 3, "steps": 18, "toolCalls": 27,
        "avgFirstTokenMs": 322        // mean within bucket, null when no measured steps
      }
    ]
  },

  "hourly": [                       // always 24 entries, local hour 0..23
    { "hour": 0, "totalTokens": 0, "inputTokens": 0, "outputTokens": 0, "reasoningTokens": 0, "cacheReadTokens": 0, "cacheWriteTokens": 0, "steps": 0, "prompts": 0 }
  ],
  "weekly": [                       // always 7 entries, weekday 0 = Monday .. 6 = Sunday
    { "weekday": 0, "totalTokens": 0, "steps": 0 }
  ],
  "heatmap": [                      // always 168 entries, weekday 0..6 (Mon..Sun) × hour 0..23
    { "weekday": 0, "hour": 0, "totalTokens": 0, "steps": 0 }
  ],

  "models": [
    {
      "id": "deepseek-v4.1-flash", "providerID": "opencode-go", "variant": "max",
      "name": "DeepSeek V4.1 Flash", "shortName": "V4.1 Flash", "isFree": false,
      "steps": 212, "sessions": 7, "share": 0.52,
      "totalTokens": 13400000, "inputTokens": 610000, "outputTokens": 48000, "reasoningTokens": 72000,
      "cacheReadTokens": 12660000, "cacheWriteTokens": 2000,
      "cost": 1.42, "cacheHitRate": 0.954, "reasoningShare": 0.06, "tokensPerStep": 63207.5,
      "avgFirstTokenMs": 302, "toolCalls": 310, "toolSuccessRate": 0.99
    }
  ],                                // sorted by totalTokens desc; share = totalTokens / summary.totalTokens

  "projects": [
    { "id": "9a9c…", "name": "botanica-api", "sessions": 3, "totalTokens": 5200000, "cost": 0.72, "share": 0.201, "lastActiveAt": 1798065300000 }
  ],                                // sorted by totalTokens desc

  "tools": [
    { "name": "shell", "calls": 291, "succeeded": 289, "failed": 2, "successRate": 0.993, "share": 0.482, "avgDurationMs": 412 }
  ],                                // sorted by calls desc; share = calls / summary.toolCalls

  "sessions": [ /* SessionSummary[] — see below */ ],
  "sessionTotal": 13,
  "active": [ /* SessionSummary[] — live/active sessions (max 5) */ ],

  "insights": [
    {
      "id": "cache",                     // stable slug, unique within snapshot
      "tone": "positive",                // "positive" | "neutral" | "warning"
      "title": "El 95,6 % de tu entrada vino de la caché",
      "detail": "Cada token de entrada se apoyó en 19,8 leídos de caché. Sin ella habrías procesado unas 22× más entrada.",
      "value": "19,8×"                   // short figure shown large; "" allowed
    }
  ],                                // 3–5 items; generated only when data supports them; Spanish, es-ES number formatting, no invented claims

  "limits": null                    // reserved; may carry OpenCode usage limits if ever fetched; app ignores unknown shape
}
```

### `SessionSummary`

```jsonc
{
  "id": "ses_demo_0042",
  "title": "Migrar checkout a Stripe",
  "agent": "build",                    // null when OpenCode records none
  "model": { "id": "deepseek-v4.1-flash", "providerID": "opencode-go", "variant": "max", "name": "DeepSeek V4.1 Flash", "shortName": "V4.1 Flash" },
  "project": { "id": "proj_…", "name": "botanica-api" },
  "startedAt": 1798051200000, "updatedAt": 1798064700000,
  "durationMs": 13500000,              // updatedAt - startedAt, >= 0
  "busyMs": 2860000,                     // (idle ?? updatedAt) - busy, clamped >= 0; 0 if busy missing
  "prompts": 12, "steps": 41, "toolCalls": 58, "toolSucceeded": 57, "toolFailed": 1,
  "totalTokens": 2480000, "inputTokens": 160000, "outputTokens": 14200, "reasoningTokens": 21000,
  "cacheReadTokens": 2284800, "cacheWriteTokens": 0,
  "cost": 0.46,
  "cacheHitRate": 0.934,               // cacheRead / (input + cacheRead + cacheWrite)
  "reasoningShare": 0.597,             // reasoning / (output + reasoning)
  "avgFirstTokenMs": 305,              // mean over measured steps; null if none
  "outputSpeed": 41.8,                 // (output + reasoning) / (sum measured duration seconds); null if none
  "status": "completed",               // "active" | "completed" | "failed" | "interrupted"
  "parentID": null,                    // non-null for subagent sessions
  "isSubagent": false
}
```

`status`: `active` when `time_idle IS NULL` and `updatedAt >= now - 30 min`; else map `idle_outcome` (`succeeded` → `completed`, `failed` → `failed`, `interrupted` → `interrupted`; missing → `completed`). Model fields are read from each assistant message; session model is the most-used step model, fallback `session_v2.model`. Session token totals are the sums over the session's assistant messages (fallback to `session_v2.tokens_*` if no usable assistant token messages exist). If a session has no messages, token fields fall back to `session_v2` columns.

### `ModelRef` (inside steps and session summaries)

```jsonc
{ "id": "deepseek-v4.1-flash", "providerID": "opencode-go", "variant": "max", "name": "DeepSeek V4.1 Flash", "shortName": "V4.1 Flash" }
```

Display-name map (case-insensitive; fall back to a readable title-cased id):

| id | name | shortName |
|---|---|---|
| `deepseek-v4.1-flash`, `deepseek-v4.1-flash-free`, `deepseek-v4.1-flash-fast` | DeepSeek V4.1 Flash | V4.1 Flash |
| `deepseek-v4-pro` | DeepSeek V4 Pro | V4 Pro |
| `deepseek-v4.1-flash` with other variants keeps the same name | | |
| `qwen/qwen4-35b-a3b` | Qwen4 35B A3B | Qwen4 35B |
| `qwen/qwen3-coder-480b-a35b-instruct` | Qwen3 Coder 480B | Qwen3 Coder |
| `claude-haiku-5-5` | Claude Haiku 5.5 | Haiku 5.5 |
| `gpt-6-luna` | GPT-6 Luna | GPT-6 Luna |
| `muse-ember-1.1` | Muse Ember 1.1 | Ember 1.1 |
| `beam-contributor` | Beam Contributor | Beam |
| `hy4-flash-free` | HY4 Flash | HY4 |

`isFree`: true when `providerID === "opencode"` (built-in free tier) or `/free/i.test(id)`. For demo data the generator may assign prices to any model; `isFree` only reflects the rule above.

## `GET /api/sessions/:id`

Returns the whole-session detail (independent of range). `404 { "error": "Sesión no encontrada" }` when unknown; `401` when auth fails.

```jsonc
{
  "schemaVersion": 1,
  "generatedAt": 1798065369401,
  "source": { "kind": "opencode", "label": "OpenCode local", "privacy": "local" },
  "session": { /* SessionSummary */ },
  "prompts": [ { "at": 1798051200000 } ],  // user message timestamps ascending; no text
  "steps": [
    {
      "id": "msg_…", "at": 1798051205000, "completedAt": 1798051209000,
      "agent": "build",
      "model": { "id": "deepseek-v4.1-flash", "providerID": "opencode-go", "variant": "max", "name": "DeepSeek V4.1 Flash", "shortName": "V4.1 Flash" },
      "inputTokens": 12000, "outputTokens": 420, "reasoningTokens": 980, "cacheReadTokens": 0, "cacheWriteTokens": 0,
      "totalTokens": 13400, "cost": 0.004,
      "finish": "tool-calls",           // finish or rawFinish or "unknown"
      "firstTokenMs": 305,              // firstToken - created, or null
      "durationMs": 2170,               // (streamed ?? completed ?? created) - created, or null
      "outputSpeed": 43.1,              // (output + reasoning) / (duration / 1000), null if not computable
      "toolCalls": 2, "toolNames": ["read", "edit"]
    }
  ],                                     // assistant steps in chronological order; include steps with finish === "error" (zero tokens)
  "tools": [ /* ToolUsage[] for this session, sorted by calls desc */ ]
}
```

Steps include only `session_message.type = 'assistant'` rows (never prompt or reasoning text). For `completedAt` use `time.completed ?? time.streamed ?? time.created`; `cost` and token values default to 0.

## `GET /api/sessions?range=&tz=&limit=` (optional convenience)

Optional alias returning `{ "generatedAt", "range", "sessionTotal", "sessions": SessionSummary[], "active": SessionSummary[] }`. The app does not require it; the snapshot covers the list.

## Errors

- `400`: invalid `range`, `tz`, or `limit` → `{ "error": "Rango no válido" }` etc.
- `401`: missing/invalid bearer token → `{ "error": "Token de acceso no válido" }`.
- `404`: unknown route or session → `{ "error": "No encontrado" }`.
- `503`: database missing/unreadable on data routes → `{ "error": "No se pudo leer la base de datos de OpenCode. Comprueba CAUCE_DB." }`.
- Never leak file system paths other than `dbPath` in `/api/health`, never leak SQL or stack traces. Log requests to stdout concisely.

## Metric definitions (authoritative)

- `totalTokens = input + output + reasoning + cacheRead + cacheWrite`
- `billableTokens = input + output + reasoning + cacheWrite` (cache reads excluded)
- `cacheHitRate = cacheRead / (input + cacheRead + cacheWrite)` (0 if denom 0)
- `cacheLeverage = cacheRead / max(1, input + cacheWrite)`
- `reasoningShare = reasoning / (output + reasoning)` (0 if denom 0)
- `effectiveInput = input + cacheRead + cacheWrite`
- Median: standard median (average of two middle values for even counts). `avgFirstTokenMs` in series points is the arithmetic mean.
- Busy time per session: `max(0, (time_idle ?? min(now, time_updated? no — now)) - time_busy)`; use `time_idle ?? now` when `time_busy` is set. For range aggregates, sum `busyMs` over sessions active in the range.
- `peakHour` / `peakWeekday`: highest aggregate `totalTokens` in `hourly` / `weekly`; ties go to the earlier hour/day; `null` if all zero.
- `tokensPerBusyMinute = totalTokens / busyMinutes` when `busyMinutes > 0`, else 0.
- `outputSpeed` (session): `(outputTokens + reasoningTokens) / (sumDurationMs / 1000)` over steps with `durationMs > 0`; null when none.
- Tool calls: parts with `type = 'tool'`; `status = 'completed'` → succeeded, `status = 'error'` → failed, `status = 'running'` → ignored.
- Prompts: `session_message.type = 'user'` count (exclude `system`, `synthetic`, `compaction`, `idle`, `model-switched`, `location-switched`).

## Demo data & pricing

`bridge/scripts/build-demo.mjs` generates deterministic synthetic data (fixed seed) without reading the real database, writes:

- `fixtures/demo-today.json`, `fixtures/demo-7d.json`, `fixtures/demo-30d.json`, `fixtures/demo-all.json`
- `fixtures/demo-session-details.json` — object keyed by session id, each value a `SessionDetail`, covering **every session id present in any of the four snapshots** (cap at 80 most recent sessions if needed; every session in `demo-30d` and `demo-7d` must be covered, and `demo-today`).
- copies into `web/data/` (same names) and `ios/Cauce/Resources/Demo/` (same names).

Demo snapshot `source` = `{ "kind": "demo", "label": "Datos de ejemplo", "privacy": "local" }`. Design demo ranges:

- Heavy realistic modern agentic usage: cache reads are 88–96 % of total tokens. Today between 14 M and 30 M total tokens, cost between $2 and $6. 7d between 110 M and 190 M tokens, cost $18–45. 30d between 480 M and 750 M tokens, cost $70–180. All ~90 days, 1.3–2.2 B tokens.
- 6–10 models with non-trivial shares: DeepSeek V4.1 Flash (~38 %), Claude Haiku 5.5 (~18 %), GPT-6 Luna (~14 %), DeepSeek V4 Pro (~11 %), Qwen4 35B A3B (~9 %), Muse Ember 1.1 (~5 %), Beam Contributor (~3 %), HY4 Flash (~2 %). DeepSeek V4.1 Flash is the workhorse; at least 3 models have cost > 0 and 2 are free (`providerID: "opencode"`).
- Projects with credible developer names: `botanica-api`, `cauce-ios`, `panel-kiosko`, `estudio-cbn`, `motor-rutas`, `huerto-urbano`, `radio-taller`.
- Session titles in Spanish, concrete developer tasks (mix of build/explore/general subagents), e.g. "Migrar checkout a Stripe", "Rediseño del panel de flota", "Investigar caché de consultas", "Script de migración de socios".
- Today's hourly series has a realistic rhythm: quiet 02–07 h, morning ramp 08–13 h, afternoon dip, strong evening 18–23 h, peak at 22 h. All four snapshots are mutually consistent (today is contained in 7d, 7d in 30d, 30d in all; totals sum approximately across series). All 168 heatmap cells, 24 hourly, 7 weekly present.
- `active` in demo-* includes 1 currently active session (e.g. `ses_demo_live`) so the live UI can be designed; its `updatedAt` within 2 minutes of `generatedAt` and `status: "active"`. Demo snapshots are anchored to a fixed timestamp (2026-12-23T22:40:00+01:00) so they are deterministic; clients display the snapshot's own dates.
- Costs in demo are synthetic: assign per-model USD prices per million tokens, e.g. DeepSeek V4.1 Flash $0.14 in / $0.55 out / $0.02 cache read; Claude Haiku 5.5 $0.80 / $4.00 / $0.08; GPT-6 Luna $1.25 / $6.00 / $0.15; DeepSeek V4 Pro $0.55 / $2.20 / $0.07; Qwen4 35B $0.25 / $0.90 / $0.03; Muse Ember 1.1 $0.35 / $1.40 / $0.04; free models price 0. `estimatedCacheSavings` = cache reads × (input price − cache read price) / 1e6.
- Details: between 4 and 24 steps per session (a few larger, 30–48 steps), realistic tool calls (shell/read/edit/write/grep/glob/websearch/webfetch/execute/subagent/task), consistency with summary token totals (step token sum must equal session totalTokens within rounding; use exact integers). Each detail's `session` matches the corresponding summary in the snapshots.

## Bridge implementation requirements

- Pure ESM Node (`"type": "module"`), only built-in modules (`node:http`, `node:sqlite`, `node:fs`, `node:path`, `node:url`, `node:crypto`, `node:test`, `node:assert`). No npm dependencies, no install step.
- Files: `bridge/package.json` (`"start": "node src/server.js"`, `"test": "node --test test/*.test.js"`, `"demo": "node scripts/build-demo.mjs"`), `bridge/src/server.js` (export `createApp`/`startServer` for tests), `bridge/src/opencode.js` (DB reading + aggregation; pure functions where possible), `bridge/src/format.js` (names, insights, labels), `bridge/src/demo.mjs` or `bridge/scripts/build-demo.mjs`, tests under `bridge/test/`.
- Open DB with `new DatabaseSync(dbPath, { readOnly: true })`; set `PRAGMA busy_timeout = 1000`; handle missing DB/WAL gracefully; no writes. `node:sqlite` emits an ExperimentalWarning; suppress nothing (harmless) or note in README.
- Time zone math: use `Intl.DateTimeFormat` with `timeZone` to derive local day/hour/weekday and boundaries. Do not assume server TZ equals client TZ. For "local midnight N days ago", compute via calendar parts + `Date.UTC` then adjust by the zone offset iteratively until the local date matches (a helper; DST-safe enough via two-pass offset calculation). Tests must cover `Europe/Madrid` and `America/New_York`.
- JSON body only for errors; `Content-Type: application/json; charset=utf-8`; CORS `*` with `Access-Control-Allow-Headers: Authorization, Content-Type`, `OPTIONS` 204; `Cache-Control: no-store`.
- Serve static files from `CAUCE_WEB_DIR` (GET/HEAD, `/` → `index.html`, prevent path traversal, correct MIME for html/css/js/json/svg/png/woff2/webmanifest) when the directory exists. API routes take priority.
- `server.js` when run directly starts and logs `Cauce bridge · http://localhost:8787 · DB …`. Export functions for tests. Tests must start the server on port 0 using a temp synthetic SQLite DB (create minimal OpenCode V2 tables from a fixture SQL helper, insert edge-case rows), or test the aggregation functions directly. Cover: token math, cache rate, deltas, range boundaries + timezone, tool success, active sessions, session detail, auth 401, 404, invalid params, health, static serving, privacy (server JSON never includes prompt text). Include `npm test` exit 0 evidence.
