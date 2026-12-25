// Read-only system observability collector for Cauce Bridge API v1.
// Zero dependencies. Every source read is best-effort: missing files or
// failing commands degrade to neutral values (`available: false`, zeros, []).

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const DMI_PATHS = {
  vendor: ['class/dmi/id/sys_vendor', 'devices/virtual/dmi/id/sys_vendor'],
  model: ['class/dmi/id/product_name', 'devices/virtual/dmi/id/product_name'],
};

const PSEUDO_FILESYSTEMS = new Set([
  'proc',
  'sysfs',
  'devtmpfs',
  'devpts',
  'tmpfs',
  'ramfs',
  'rootfs',
  'securityfs',
  'cgroup',
  'cgroup2',
  'pstore',
  'bpf',
  'debugfs',
  'tracefs',
  'configfs',
  'fusectl',
  'mqueue',
  'hugetlbfs',
  'autofs',
  'efivarfs',
  'rpc_pipefs',
  'nsfs',
  'selinuxfs',
  'binfmt_misc',
  'squashfs',
]);

const defaultOsInfo = {
  hostname: () => os.hostname(),
  platform: () => process.platform || os.platform(),
  release: () => os.release(),
  arch: () => os.arch(),
  cpus: () => os.cpus(),
  uptime: () => os.uptime(),
  loadavg: () => os.loadavg(),
  totalmem: () => os.totalmem(),
  freemem: () => os.freemem(),
  networkInterfaces: () => os.networkInterfaces(),
};

// ---------------------------------------------------------------------------
// Pure parsers (exported for tests; no filesystem access)
// ---------------------------------------------------------------------------

/**
 * Parse `/etc/os-release`. Returns PRETTY_NAME, or `NAME VERSION` as fallback,
 * or null when no usable name is present.
 * @param {string} text
 * @returns {string|null}
 */
export function parseOsRelease(text) {
  if (typeof text !== 'string') return null;
  const fields = {};
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^([A-Za-z0-9_]+)=(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    fields[match[1]] = value;
  }
  const pretty = (fields.PRETTY_NAME || '').trim();
  if (pretty) return pretty;
  const name = (fields.NAME || '').trim();
  const version = (fields.VERSION || '').trim();
  if (name && version) return `${name} ${version}`;
  if (name) return name;
  if (version) return version;
  return null;
}

/**
 * Parse `/proc/cpuinfo` for the first model name and CPU MHz.
 * @param {string} text
 * @returns {{ model: string|null, speedMHz: number|null }}
 */
export function parseCpuInfo(text) {
  let model = null;
  let speedMHz = null;
  if (typeof text !== 'string') return { model, speedMHz };
  for (const rawLine of text.split('\n')) {
    const idx = rawLine.indexOf(':');
    if (idx < 0) continue;
    const key = rawLine.slice(0, idx).trim().toLowerCase();
    const value = rawLine.slice(idx + 1).trim();
    if (!model && (key === 'model name' || key === 'model' || key === 'hardware')) {
      if (value) model = value;
    }
    if (speedMHz === null && key === 'cpu mhz') {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) speedMHz = Math.round(n);
    }
  }
  return { model, speedMHz };
}

/**
 * Parse `/proc/stat` aggregate (`cpu`) and per-core (`cpuN`) counters.
 * `total` is user+nice+system+idle+iowait+irq+softirq+steal; `idle` is
 * idle+iowait. Returns null when no aggregate `cpu` line is usable.
 * @param {string} text
 * @returns {{ total: { idle: number, total: number }, cores: Array<{ idle: number, total: number }> }|null}
 */
export function parseProcStat(text) {
  if (typeof text !== 'string') return null;
  let total = null;
  const cores = [];
  for (const rawLine of text.split('\n')) {
    const match = /^cpu(\d*)\s+(.+)$/.exec(rawLine.trim());
    if (!match) continue;
    const fields = match[2].trim().split(/\s+/).map((v) => Number(v));
    if (fields.length < 4 || fields.slice(0, 4).some((v) => !Number.isFinite(v))) continue;
    const at = (i) => (Number.isFinite(fields[i]) ? fields[i] : 0);
    const idle = at(3) + at(4);
    let sum = 0;
    for (let i = 0; i < 8; i += 1) sum += at(i);
    const entry = { idle, total: sum };
    if (match[1] === '') {
      total = entry;
    } else {
      cores.push({ index: Number(match[1]), ...entry });
    }
  }
  if (!total) return null;
  cores.sort((a, b) => a.index - b.index);
  return { total, cores: cores.map(({ idle, total: t }) => ({ idle, total: t })) };
}

function clamp01(n) {
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function round6(n) {
  return Math.round(clamp01(n) * 1e6) / 1e6;
}

function usageBetween(before, after) {
  if (!before || !after) return 0;
  const totalDelta = after.total - before.total;
  if (!(totalDelta > 0)) return 0;
  const idleDelta = after.idle - before.idle;
  const busy = totalDelta - idleDelta;
  return round6(busy / totalDelta);
}

/**
 * Compute CPU usage fractions in [0, 1] from two `parseProcStat` snapshots.
 * Unchanged counters yield 0 (never NaN). Invalid snapshots yield
 * `{ usage: null, perCore: [] }`.
 * @param {{ total: { idle: number, total: number }, cores: Array<{ idle: number, total: number }> }} before
 * @param {{ total: { idle: number, total: number }, cores: Array<{ idle: number, total: number }> }} after
 * @returns {{ usage: number|null, perCore: number[] }}
 */
export function computeCpuUsage(before, after) {
  if (
    !before ||
    !after ||
    !before.total ||
    !after.total ||
    !Number.isFinite(before.total.total) ||
    !Number.isFinite(after.total.total) ||
    !Number.isFinite(before.total.idle) ||
    !Number.isFinite(after.total.idle)
  ) {
    return { usage: null, perCore: [] };
  }
  const usage = usageBetween(before.total, after.total);
  const beforeCores = Array.isArray(before.cores) ? before.cores : [];
  const afterCores = Array.isArray(after.cores) ? after.cores : [];
  const n = Math.min(beforeCores.length, afterCores.length);
  const perCore = [];
  for (let i = 0; i < n; i += 1) {
    const b = beforeCores[i];
    const a = afterCores[i];
    if (
      !b ||
      !a ||
      !Number.isFinite(b.total) ||
      !Number.isFinite(a.total) ||
      !Number.isFinite(b.idle) ||
      !Number.isFinite(a.idle)
    ) {
      perCore.push(0);
    } else {
      perCore.push(usageBetween(b, a));
    }
  }
  return { usage, perCore };
}

function meminfoBytes(fields, key) {
  return Number.isFinite(fields[key]) ? Math.max(0, fields[key]) * 1024 : 0;
}

/**
 * Parse `/proc/meminfo` into byte counters. MemAvailable falls back to
 * MemFree + Buffers + Cached when absent. Returns null when MemTotal is absent.
 * @param {string} text
 * @returns {{
 *   totalBytes: number, availableBytes: number, freeBytes: number,
 *   buffersBytes: number, cachedBytes: number,
 *   swapTotalBytes: number, swapFreeBytes: number
 * }|null}
 */
export function parseMeminfo(text) {
  if (typeof text !== 'string') return null;
  const kb = {};
  for (const rawLine of text.split('\n')) {
    const match = /^([A-Za-z0-9_()]+):\s+(\d+)(?:\s+kB)?/i.exec(rawLine.trim());
    if (!match) continue;
    kb[match[1]] = Number(match[2]);
  }
  if (!Number.isFinite(kb.MemTotal)) return null;
  const totalBytes = meminfoBytes(kb, 'MemTotal');
  const freeBytes = meminfoBytes(kb, 'MemFree');
  const buffersBytes = meminfoBytes(kb, 'Buffers');
  const cachedBytes = meminfoBytes(kb, 'Cached');
  const availableBytes = Number.isFinite(kb.MemAvailable)
    ? meminfoBytes(kb, 'MemAvailable')
    : freeBytes + buffersBytes + cachedBytes;
  return {
    totalBytes,
    availableBytes,
    freeBytes,
    buffersBytes,
    cachedBytes,
    swapTotalBytes: meminfoBytes(kb, 'SwapTotal'),
    swapFreeBytes: meminfoBytes(kb, 'SwapFree'),
  };
}

function nonNegativeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/**
 * Parse `/proc/net/dev` byte counters.
 * @param {string} text
 * @returns {Record<string, { rxBytes: number, txBytes: number }>}
 */
export function parseNetDev(text) {
  const result = {};
  if (typeof text !== 'string') return result;
  for (const rawLine of text.split('\n')) {
    const colon = rawLine.indexOf(':');
    if (colon < 0) continue;
    const name = rawLine.slice(0, colon).trim();
    if (!name) continue;
    const fields = rawLine.slice(colon + 1).trim().split(/\s+/);
    result[name] = {
      rxBytes: nonNegativeNumber(fields[0]),
      txBytes: nonNegativeNumber(fields[8]),
    };
  }
  return result;
}

/**
 * Parse `/proc/net/tcp` or `/proc/net/tcp6` LISTEN sockets (state 0A).
 * Returns unique ports sorted ascending. IPv4 and IPv6 lines are supported.
 * @param {string} text
 * @returns {number[]}
 */
export function parseTcpListening(text) {
  if (typeof text !== 'string') return [];
  const ports = new Set();
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const fields = line.split(/\s+/);
    if (fields.length < 4) continue;
    if (fields[0] === 'sl' || fields[3] !== '0A') continue;
    const local = fields[1];
    const sep = local.lastIndexOf(':');
    if (sep < 0) continue;
    const port = parseInt(local.slice(sep + 1), 16);
    if (Number.isInteger(port) && port > 0 && port <= 65535) ports.add(port);
  }
  return [...ports].sort((a, b) => a - b);
}

function decodeMountField(value) {
  return value.replace(/\\([0-7]{3})/g, (_, octal) => String.fromCharCode(parseInt(octal, 8)));
}

/**
 * Parse `/proc/mounts` into `{ device, mount, filesystem }` entries.
 * @param {string} text
 * @returns {Array<{ device: string, mount: string, filesystem: string }>}
 */
export function parseProcMounts(text) {
  if (typeof text !== 'string') return [];
  const mounts = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const fields = line.split(/\s+/);
    if (fields.length < 3) continue;
    mounts.push({
      device: decodeMountField(fields[0]),
      mount: decodeMountField(fields[1]),
      filesystem: fields[2],
    });
  }
  return mounts;
}

/**
 * Parse `systemctl list-units` lines. Only UNIT/ACTIVE/SUB are returned;
 * descriptions and arguments are discarded.
 * @param {string} text
 * @returns {Array<{ name: string, active: string, sub: string }>}
 */
export function parseSystemctlUnits(text) {
  if (typeof text !== 'string') return [];
  const units = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const cleaned = line.replace(/^[●×*•]\s*/, '');
    const fields = cleaned.split(/\s+/);
    if (fields.length < 4) continue;
    fields[0] = fields[0].replace(/^[●×*•]+/, '');
    if (!fields[0]) {
      fields.shift();
      if (fields.length < 4) continue;
    }
    if (fields[0] === 'UNIT' || fields[1] === 'LOAD') continue;
    const [name, , active, sub] = fields;
    if (!name.includes('.')) continue;
    if (!active || !sub) continue;
    units.push({ name, active, sub });
  }
  return units;
}

// ---------------------------------------------------------------------------
// Collector
// ---------------------------------------------------------------------------

function callMaybe(value, fallback) {
  try {
    if (typeof value === 'function') {
      const result = value();
      return result === undefined ? fallback : result;
    }
    return value === undefined ? fallback : value;
  } catch {
    return fallback;
  }
}

function asNonEmptyString(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function normalizeText(data) {
  if (typeof data === 'string') return data;
  if (data != null && typeof data.toString === 'function') return data.toString('utf8');
  throw new Error('unreadable');
}

function normalizeCommandOutput(output) {
  if (typeof output === 'string') return output;
  if (Buffer.isBuffer(output)) return output.toString('utf8');
  if (output && typeof output.stdout === 'string') return output.stdout;
  throw new Error('invalid-command-output');
}

function resolveNow(now) {
  try {
    const value = typeof now === 'function' ? now() : now;
    const n = Number(value);
    return Number.isFinite(n) ? n : Date.now();
  } catch {
    return Date.now();
  }
}

/** Key services shown first (after failed units) in `services.items`. */
const KEY_SERVICE_ORDER = [
  'cauce-bridge.service',
  'tailscaled.service',
  'ssh.service',
  'systemd-journald.service',
  'docker.service',
  'containerd.service',
  'fail2ban.service',
  'postgresql@16-main.service',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Create a reusable async collector. Options are all optional:
 * - `now`: number | () => number (default Date.now)
 * - `timezone`: IANA zone label for host.timezone (default server local zone)
 * - `tokenProtected`: boolean for bridge.tokenProtected
 * - `sampleMs`: CPU sampling window in ms (default 200)
 * - `procRoot`, `sysRoot`, `etcRoot`, `runRoot`, `varRunRoot`: path roots
 * - `pageSize`: bytes per page for process RSS (default 4096)
 * - `runCommand(command, args, options) => Promise<string>` (default execFile)
 * - `readFileImpl(file, encoding)`, `readDirImpl(dir)`, `statImpl(path)`,
 *   `statfsImpl(path)`: injectable filesystem primitives (default node:fs/promises)
 * - `osInfo`: partial overrides for node:os functions (may be functions or values)
 * @param {object} [options]
 * @returns {() => Promise<object>}
 */
export function createSystemCollector(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const config = {
    now: opts.now !== undefined ? opts.now : () => Date.now(),
    timezone:
      typeof opts.timezone === 'string' && opts.timezone.trim()
        ? opts.timezone.trim()
        : (() => {
            try {
              return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
            } catch {
              return 'UTC';
            }
          })(),
    tokenProtected: Boolean(opts.tokenProtected),
    sampleMs:
      Number.isFinite(Number(opts.sampleMs)) && Number(opts.sampleMs) >= 0
        ? Number(opts.sampleMs)
        : 200,
    procRoot: typeof opts.procRoot === 'string' && opts.procRoot ? opts.procRoot : '/proc',
    sysRoot: typeof opts.sysRoot === 'string' && opts.sysRoot ? opts.sysRoot : '/sys',
    etcRoot: typeof opts.etcRoot === 'string' && opts.etcRoot ? opts.etcRoot : '/etc',
    runRoot: typeof opts.runRoot === 'string' && opts.runRoot ? opts.runRoot : '/run',
    varRunRoot:
      typeof opts.varRunRoot === 'string' && opts.varRunRoot ? opts.varRunRoot : '/var/run',
    pageSize:
      Number.isFinite(Number(opts.pageSize)) && Number(opts.pageSize) > 0
        ? Number(opts.pageSize)
        : 4096,
    runCommand:
      typeof opts.runCommand === 'function'
        ? opts.runCommand
        : async (command, args, commandOptions = {}) => {
            const { stdout } = await execFileAsync(command, args, {
              timeout: 1500,
              maxBuffer: 512 * 1024,
              encoding: 'utf8',
              windowsHide: true,
              ...commandOptions,
            });
            return stdout;
          },
    readFile:
      typeof opts.readFileImpl === 'function'
        ? opts.readFileImpl
        : (file, encoding = 'utf8') => fsp.readFile(file, encoding),
    readDir:
      typeof opts.readDirImpl === 'function'
        ? opts.readDirImpl
        : (dir) => fsp.readdir(dir),
    stat: typeof opts.statImpl === 'function' ? opts.statImpl : (file) => fsp.stat(file),
    statfs:
      typeof opts.statfsImpl === 'function' ? opts.statfsImpl : (target) => fsp.statfs(target),
    osInfo: {
      ...defaultOsInfo,
      ...(opts.osInfo && typeof opts.osInfo === 'object' ? opts.osInfo : {}),
    },
  };

  const readText = async (file) => normalizeText(await config.readFile(file, 'utf8'));

  const osValue = (name, fallback) => callMaybe(config.osInfo[name], fallback);

  const pathExists = async (file) => {
    try {
      await config.stat(file);
      return true;
    } catch {
      return false;
    }
  };

  const readFirstText = async (paths) => {
    for (const file of paths) {
      try {
        const value = asNonEmptyString(await readText(file));
        if (value) return value;
      } catch {
        // try next candidate
      }
    }
    return null;
  };

  async function collectHost() {
    const distroPromise = readText(path.join(config.etcRoot, 'os-release'))
      .then((text) => parseOsRelease(text))
      .catch(() => null);
    const vendorPromise = readFirstText(
      DMI_PATHS.vendor.map((rel) => path.join(config.sysRoot, rel)),
    );
    const modelPromise = readFirstText(
      DMI_PATHS.model.map((rel) => path.join(config.sysRoot, rel)),
    );
    const rebootPromise = Promise.all([
      pathExists(path.join(config.runRoot, 'reboot-required')),
      pathExists(path.join(config.varRunRoot, 'reboot-required')),
    ])
      .then(([a, b]) => Boolean(a || b))
      .catch(() => false);
    const [distro, hardwareVendor, hardwareModel, rebootRequired] = await Promise.all([
      distroPromise,
      vendorPromise,
      modelPromise,
      rebootPromise,
    ]);
    const hostname = asNonEmptyString(osValue('hostname', null));
    const platform = asNonEmptyString(osValue('platform', null)) || process.platform || null;
    const kernel = asNonEmptyString(osValue('release', null));
    const arch = asNonEmptyString(osValue('arch', null));
    return {
      hostname,
      platform,
      distro,
      kernel,
      arch,
      hardwareVendor,
      hardwareModel,
      timezone: config.timezone,
      rebootRequired,
    };
  }

  async function collectUptime(generatedAt) {
    const raw = Number(osValue('uptime', 0));
    const seconds = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    return {
      seconds,
      bootedAt: generatedAt - seconds * 1000,
    };
  }

  async function readTemperature() {
    let entries;
    try {
      entries = await config.readDir(path.join(config.sysRoot, 'class', 'thermal'));
    } catch {
      return null;
    }
    if (!Array.isArray(entries)) return null;
    const zoneNames = entries
      .map((entry) => (typeof entry === 'string' ? entry : entry && entry.name))
      .filter((name) => typeof name === 'string' && /^thermal_zone\d+$/.test(name))
      .sort((a, b) => {
        const ai = Number(a.slice('thermal_zone'.length));
        const bi = Number(b.slice('thermal_zone'.length));
        return ai - bi;
      });
    for (const zone of zoneNames) {
      try {
        const text = await readText(
          path.join(config.sysRoot, 'class', 'thermal', zone, 'temp'),
        );
        const n = Number.parseFloat(text.trim().split(/\s+/)[0]);
        if (!Number.isFinite(n) || n <= 0) continue;
        const celsius = n > 200 ? n / 1000 : n;
        if (!Number.isFinite(celsius) || celsius <= 0) continue;
        return Math.round(celsius * 10) / 10;
      } catch {
        // try next thermal zone
      }
    }
    return null;
  }

  async function collectCpu() {
    let cpus = [];
    try {
      const value = osValue('cpus', []);
      if (Array.isArray(value)) cpus = value.filter((cpu) => cpu && typeof cpu === 'object');
    } catch {
      cpus = [];
    }

    const cpuInfoPromise = readText(path.join(config.procRoot, 'cpuinfo'))
      .then((text) => parseCpuInfo(text))
      .catch(() => ({ model: null, speedMHz: null }));
    const beforeStatPromise = readText(path.join(config.procRoot, 'stat'))
      .then((text) => parseProcStat(text))
      .catch(() => null);

    const [cpuInfo, beforeStat] = await Promise.all([cpuInfoPromise, beforeStatPromise]);

    let afterStat = null;
    if (beforeStat) {
      await sleep(config.sampleMs);
      try {
        afterStat = parseProcStat(await readText(path.join(config.procRoot, 'stat')));
      } catch {
        afterStat = null;
      }
    }

    let usage = null;
    let perCore = [];
    if (beforeStat && afterStat) {
      const computed = computeCpuUsage(beforeStat, afterStat);
      usage = computed.usage;
      perCore = Array.isArray(computed.perCore) ? computed.perCore : [];
    }

    const cpu0 = cpus[0] || {};
    const model = asNonEmptyString(cpu0.model) || cpuInfo.model || null;
    const cores = cpus.length || (beforeStat && beforeStat.cores.length) || 0;
    const rawSpeed = Number(cpu0.speed);
    const speedMHz =
      Number.isFinite(rawSpeed) && rawSpeed > 0
        ? Math.round(rawSpeed)
        : cpuInfo.speedMHz !== null && Number.isFinite(cpuInfo.speedMHz)
          ? Math.round(cpuInfo.speedMHz)
          : null;

    const rawLoad = osValue('loadavg', []);
    const loadAverage = [0, 1, 2].map((i) => {
      const v = Array.isArray(rawLoad) ? Number(rawLoad[i]) : 0;
      return Number.isFinite(v) ? v : 0;
    });

    let temperatureC = null;
    try {
      temperatureC = await readTemperature();
    } catch {
      temperatureC = null;
    }

    const available = cpus.length > 0 || Boolean(beforeStat) || Boolean(afterStat);

    return {
      available,
      model,
      cores,
      speedMHz,
      usage,
      perCore,
      loadAverage,
      temperatureC,
    };
  }

  async function collectMemory() {
    let parsed = null;
    try {
      parsed = parseMeminfo(await readText(path.join(config.procRoot, 'meminfo')));
    } catch {
      parsed = null;
    }
    if (parsed && parsed.totalBytes > 0) {
      const total = parsed.totalBytes;
      const available = Math.max(0, parsed.availableBytes);
      const used = Math.max(0, total - available);
      const swapTotal = Math.max(0, parsed.swapTotalBytes);
      const swapUsed = Math.max(0, swapTotal - Math.max(0, parsed.swapFreeBytes));
      return {
        available: true,
        totalBytes: total,
        usedBytes: used,
        availableBytes: available,
        freeBytes: parsed.freeBytes,
        buffersBytes: parsed.buffersBytes,
        cachedBytes: parsed.cachedBytes,
        swapTotalBytes: swapTotal,
        swapUsedBytes: swapUsed,
        usedPct: total > 0 ? clamp01(used / total) : 0,
        swapUsedPct: swapTotal > 0 ? clamp01(swapUsed / swapTotal) : 0,
      };
    }

    const rawTotal = Number(osValue('totalmem', 0));
    const rawFree = Number(osValue('freemem', 0));
    const total = Number.isFinite(rawTotal) && rawTotal > 0 ? rawTotal : 0;
    const free = Number.isFinite(rawFree) && rawFree > 0 ? rawFree : 0;
    const available = Math.min(total || free, free);
    const used = Math.max(0, total - available);
    return {
      available: false,
      totalBytes: total,
      usedBytes: used,
      availableBytes: available,
      freeBytes: free,
      buffersBytes: 0,
      cachedBytes: 0,
      swapTotalBytes: 0,
      swapUsedBytes: 0,
      usedPct: total > 0 ? clamp01(used / total) : 0,
      swapUsedPct: 0,
    };
  }

  async function collectStorage() {
    let mounts = null;
    try {
      mounts = parseProcMounts(await readText(path.join(config.procRoot, 'mounts')));
      if (!Array.isArray(mounts)) mounts = null;
    } catch {
      mounts = null;
    }

    const candidates = [];
    const seenMounts = new Set();
    const seenDevices = new Set();
    if (mounts && mounts.length > 0) {
      const rootMount = mounts.find((entry) => entry.mount === '/');
      if (rootMount) {
        candidates.push({ ...rootMount });
        if (typeof rootMount.device === 'string' && rootMount.device.startsWith('/dev/')) {
          seenDevices.add(rootMount.device);
        }
      } else {
        candidates.push({ mount: '/', device: null, filesystem: null });
      }
      seenMounts.add('/');
      for (const entry of mounts) {
        if (candidates.length >= 6) break;
        if (!entry.mount || seenMounts.has(entry.mount)) continue;
        if (typeof entry.device !== 'string' || !entry.device.startsWith('/dev/')) continue;
        if (PSEUDO_FILESYSTEMS.has(entry.filesystem)) continue;
        // Bind mounts of the same block device (e.g. /tmp, /var/tmp on /) add noise.
        if (seenDevices.has(entry.device)) continue;
        seenMounts.add(entry.mount);
        seenDevices.add(entry.device);
        candidates.push(entry);
      }
    } else {
      candidates.push({ mount: '/', device: null, filesystem: null });
    }

    const settled = await Promise.all(
      candidates.slice(0, 6).map(async (entry) => {
        try {
          const stats = await config.statfs(entry.mount);
          if (!stats) return null;
          const blocks = Number(stats.blocks);
          const bsize = Number(stats.bsize);
          const bfree = Number(stats.bfree);
          const bavail = Number(stats.bavail);
          if (![blocks, bsize, bfree, bavail].every((n) => Number.isFinite(n) && n >= 0)) {
            return null;
          }
          if (bsize <= 0) return null;
          const totalBytes = Math.max(0, blocks * bsize);
          const usedBytes = Math.max(0, (blocks - bfree) * bsize);
          const availableBytes = Math.max(0, bavail * bsize);
          return {
            mount: entry.mount,
            device: entry.device ?? null,
            filesystem: entry.filesystem ?? null,
            totalBytes,
            usedBytes,
            availableBytes,
            usedPct: totalBytes > 0 ? clamp01(usedBytes / totalBytes) : 0,
          };
        } catch {
          return null;
        }
      }),
    );
    const items = settled.filter(Boolean);
    if (items.length === 0) return { available: false, items: [] };
    return { available: true, items };
  }

  async function collectNetwork() {
    let osInterfaces = {};
    let osInterfacesOk = false;
    try {
      const value = osValue('networkInterfaces', null);
      if (value && typeof value === 'object') {
        osInterfaces = value;
        osInterfacesOk = true;
      }
    } catch {
      osInterfaces = {};
      osInterfacesOk = false;
    }

    let netDev = {};
    let netDevOk = false;
    try {
      netDev = parseNetDev(await readText(path.join(config.procRoot, 'net', 'dev')));
      netDevOk = true;
    } catch {
      netDev = {};
      netDevOk = false;
    }

    const tcpTexts = await Promise.all(
      ['tcp', 'tcp6'].map(async (file) => {
        try {
          return await readText(path.join(config.procRoot, 'net', file));
        } catch {
          return null;
        }
      }),
    );
    let tcpOk = false;
    const portSet = new Set();
    for (const text of tcpTexts) {
      if (text === null) continue;
      tcpOk = true;
      for (const port of parseTcpListening(text)) portSet.add(port);
    }
    const listeningPorts = [...portSet].sort((a, b) => a - b).slice(0, 40);

    const nameSet = new Set();
    const isVirtual = (name) =>
      !name ||
      name === 'lo' ||
      name.startsWith('lo:') ||
      name.startsWith('veth') ||
      name.startsWith('br-') ||
      name.startsWith('docker') ||
      name.startsWith('virbr') ||
      name.startsWith('cni') ||
      name.startsWith('flannel');
    if (osInterfacesOk) {
      for (const name of Object.keys(osInterfaces)) {
        if (isVirtual(name)) continue;
        nameSet.add(name);
      }
    }
    if (netDevOk) {
      for (const name of Object.keys(netDev)) {
        if (isVirtual(name)) continue;
        nameSet.add(name);
      }
    }

    const rawEntries = [];
    for (const name of nameSet) {
      const list = Array.isArray(osInterfaces[name]) ? osInterfaces[name] : [];
      const addresses = [];
      for (const addr of list) {
        if (!addr || addr.internal) continue;
        const family =
          addr.family === 'IPv4' || addr.family === 4
            ? 'IPv4'
            : addr.family === 'IPv6' || addr.family === 6
              ? 'IPv6'
              : null;
        if (!family) continue;
        const address = asNonEmptyString(addr.address);
        if (!address) continue;
        if (
          address === '::1' ||
          /^127\./.test(address) ||
          /^::ffff:127\./i.test(address) ||
          /^fe80:/i.test(address)
        ) {
          continue;
        }
        if (!addresses.includes(address)) addresses.push(address);
      }
      const counters = netDev[name] || { rxBytes: 0, txBytes: 0 };
      rawEntries.push({ name, addresses, counters });
    }

    const states = await Promise.all(
      rawEntries.map(async (entry) => {
        const base = path.join(config.sysRoot, 'class', 'net', entry.name);
        try {
          const text = await readText(path.join(base, 'operstate'));
          const state = text.trim().split(/\s+/)[0] || 'unknown';
          if (state !== 'unknown') return state;
          // tailscale0 (and some tunnels) report operstate "unknown"; use IFF_UP + carrier.
          try {
            const flags = parseInt((await readText(path.join(base, 'flags'))).trim(), 16);
            if ((flags & 0x1) === 1) {
              try {
                const carrier = (await readText(path.join(base, 'carrier'))).trim();
                if (carrier !== '0') return 'up';
              } catch {
                return 'up';
              }
            }
          } catch {
            // no flags file: keep unknown
          }
          return state;
        } catch {
          return 'unknown';
        }
      }),
    );

    const interfaces = rawEntries
      .map((entry, i) => ({
        name: entry.name,
        addresses: entry.addresses,
        state: states[i],
        rxBytes: entry.counters.rxBytes,
        txBytes: entry.counters.txBytes,
      }))
      .sort((a, b) => {
        const diff = b.rxBytes + b.txBytes - (a.rxBytes + a.txBytes);
        if (diff !== 0) return diff;
        if (a.name < b.name) return -1;
        if (a.name > b.name) return 1;
        return 0;
      })
      .slice(0, 8);

    return {
      available: osInterfacesOk || netDevOk || tcpOk,
      interfaces,
      listeningPorts,
    };
  }

  async function collectServices() {
    const baseArgs = ['list-units', '--type=service'];
    const tailArgs = ['--no-legend', '--no-pager', '--plain', '--no-block'];
    const runState = (state) =>
      Promise.resolve()
        .then(() =>
          config.runCommand(
            'systemctl',
            [...baseArgs, `--state=${state}`, ...tailArgs],
            { timeout: 1500 },
          ),
        )
        .then(normalizeCommandOutput);

    let results;
    try {
      results = await Promise.allSettled([runState('running'), runState('failed')]);
    } catch {
      results = null;
    }
    if (!results || results.some((entry) => entry.status !== 'fulfilled')) {
      return { available: false, running: 0, failed: 0, items: [] };
    }
    const runningUnits = parseSystemctlUnits(results[0].value);
    const failedUnits = parseSystemctlUnits(results[1].value);

    const runningCount = runningUnits.filter((unit) => unit.sub === 'running').length;
    const failedCount = failedUnits.filter((unit) => unit.active === 'failed').length;

    const byName = new Map();
    for (const unit of [...failedUnits, ...runningUnits]) {
      const isWanted = unit.active === 'failed' || unit.sub === 'running';
      if (!isWanted) continue;
      if (!byName.has(unit.name)) {
        byName.set(unit.name, {
          name: unit.name,
          active: unit.active,
          sub: unit.sub,
        });
      }
    }
    const items = [...byName.values()]
      .sort((a, b) => {
        const aFailed = a.active === 'failed' ? 0 : 1;
        const bFailed = b.active === 'failed' ? 0 : 1;
        if (aFailed !== bFailed) return aFailed - bFailed;
        const aKey = KEY_SERVICE_ORDER.indexOf(a.name);
        const bKey = KEY_SERVICE_ORDER.indexOf(b.name);
        const aOrder = aKey === -1 ? KEY_SERVICE_ORDER.length : aKey;
        const bOrder = bKey === -1 ? KEY_SERVICE_ORDER.length : bKey;
        if (aOrder !== bOrder) return aOrder - bOrder;
        if (a.name < b.name) return -1;
        if (a.name > b.name) return 1;
        return 0;
      })
      .slice(0, 20);

    return {
      available: true,
      running: runningCount,
      failed: failedCount,
      items,
    };
  }

  async function collectProcesses() {
    let entries;
    try {
      entries = await config.readDir(config.procRoot);
    } catch {
      return { available: false, total: 0, top: [] };
    }
    if (!Array.isArray(entries)) return { available: false, total: 0, top: [] };
    const names = entries
      .map((entry) => (typeof entry === 'string' ? entry : entry && entry.name))
      .filter((name) => typeof name === 'string' && /^\d+$/.test(name));
    const pids = [];
    const seen = new Set();
    for (const name of names) {
      if (seen.has(name)) continue;
      seen.add(name);
      const pid = Number(name);
      if (Number.isSafeInteger(pid) && pid > 0) pids.push(pid);
    }

    const rows = await Promise.all(
      pids.map(async (pid) => {
        const base = path.join(config.procRoot, String(pid));
        const [commText, statmText] = await Promise.all([
          readText(path.join(base, 'comm')).catch(() => null),
          readText(path.join(base, 'statm')).catch(() => null),
        ]);
        if (commText === null) return null;
        const name = commText.trim();
        if (!name) return null;
        let rssBytes = 0;
        if (statmText !== null) {
          const fields = statmText.trim().split(/\s+/);
          const pages = Number(fields[1]);
          if (Number.isFinite(pages) && pages >= 0) {
            rssBytes = pages * config.pageSize;
          }
        }
        return { pid, name, rssBytes };
      }),
    );
    const top = rows
      .filter(Boolean)
      .sort((a, b) => b.rssBytes - a.rssBytes || a.pid - b.pid)
      .slice(0, 5);

    return { available: true, total: pids.length, top };
  }

  function collectBridge() {
    let uptimeSeconds = 0;
    let rssBytes = 0;
    try {
      const raw = Number(process.uptime());
      uptimeSeconds = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    } catch {
      uptimeSeconds = 0;
    }
    try {
      const usage = process.memoryUsage();
      rssBytes = Number.isFinite(usage && usage.rss) ? usage.rss : 0;
    } catch {
      rssBytes = 0;
    }
    return {
      pid: process.pid,
      version: '1.0.0',
      nodeVersion: process.version,
      uptimeSeconds,
      rssBytes,
      tokenProtected: config.tokenProtected,
    };
  }

  return async function collect() {
    const generatedAt = resolveNow(config.now);
    const settle = async (promise, fallback) => {
      try {
        return await promise();
      } catch {
        return fallback;
      }
    };

    const [host, uptime, cpu, memory, storage, network, services, processes] =
      await Promise.all([
        settle(collectHost, {
          hostname: null,
          platform: null,
          distro: null,
          kernel: null,
          arch: null,
          hardwareVendor: null,
          hardwareModel: null,
          timezone: config.timezone,
          rebootRequired: false,
        }),
        settle(() => collectUptime(generatedAt), { seconds: 0, bootedAt: generatedAt }),
        settle(collectCpu, {
          available: false,
          model: null,
          cores: 0,
          speedMHz: null,
          usage: null,
          perCore: [],
          loadAverage: [0, 0, 0],
          temperatureC: null,
        }),
        settle(collectMemory, {
          available: false,
          totalBytes: 0,
          usedBytes: 0,
          availableBytes: 0,
          freeBytes: 0,
          buffersBytes: 0,
          cachedBytes: 0,
          swapTotalBytes: 0,
          swapUsedBytes: 0,
          usedPct: 0,
          swapUsedPct: 0,
        }),
        settle(collectStorage, { available: false, items: [] }),
        settle(collectNetwork, { available: false, interfaces: [], listeningPorts: [] }),
        settle(collectServices, { available: false, running: 0, failed: 0, items: [] }),
        settle(collectProcesses, { available: false, total: 0, top: [] }),
      ]);

    return {
      schemaVersion: 1,
      generatedAt,
      source: { kind: 'system', label: 'VM local', privacy: 'local' },
      host,
      uptime,
      cpu,
      memory,
      storage,
      network,
      services,
      processes,
      bridge: collectBridge(),
    };
  };
}

/**
 * Convenience wrapper: collect one system payload with the given options.
 * @param {object} [options] Same options as `createSystemCollector`.
 * @returns {Promise<object>}
 */
export async function collectSystemInfo(options = {}) {
  return createSystemCollector(options)();
}
