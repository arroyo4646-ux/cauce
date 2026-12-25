import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectSystemInfo,
  computeCpuUsage,
  createSystemCollector,
  parseCpuInfo,
  parseMeminfo,
  parseNetDev,
  parseOsRelease,
  parseProcMounts,
  parseProcStat,
  parseSystemctlUnits,
  parseTcpListening,
} from '../src/system.js';

const NOW = 1798199000000;

const FORBIDDEN_KEYS = new Set([
  'cmdline',
  'environ',
  'args',
  'env',
  'description',
  'argv',
  'command',
]);

function walkKeys(value, trail, visitor) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkKeys(item, `${trail}[${i}]`, visitor));
    return;
  }
  for (const key of Object.keys(value)) {
    visitor(key, trail);
    walkKeys(value[key], `${trail}.${key}`, visitor);
  }
}

function assertNoForbiddenKeys(value, label) {
  walkKeys(value, label, (key, trail) => {
    assert.ok(!FORBIDDEN_KEYS.has(key), `forbidden key "${key}" at ${trail}.${key}`);
  });
}

function assertFractions(value, label) {
  assert.equal(typeof value, 'number', `${label} must be a number`);
  assert.ok(Number.isFinite(value), `${label} must be finite`);
  assert.ok(value >= 0 && value <= 1, `${label} must be in [0,1], got ${value}`);
}

// ---------------------------------------------------------------------------
// Pure parser tests
// ---------------------------------------------------------------------------

test('parseOsRelease: PRETTY_NAME, NAME+VERSION fallback and null', () => {
  assert.equal(
    parseOsRelease(
      'NAME="Ubuntu"\nVERSION="24.04.1 LTS (Noble Numbat)"\nPRETTY_NAME="Ubuntu 24.04.1 LTS"\nID=ubuntu\n',
    ),
    'Ubuntu 24.04.1 LTS',
  );
  assert.equal(
    parseOsRelease("NAME='Debian GNU/Linux'\nVERSION='12 (bookworm)'\nID=debian\n"),
    'Debian GNU/Linux 12 (bookworm)',
  );
  assert.equal(parseOsRelease('# comment\nID=alpine\n'), null);
  assert.equal(parseOsRelease(''), null);
  assert.equal(parseOsRelease(null), null);
});

test('parseCpuInfo: model and rounded speed with fallbacks', () => {
  assert.deepEqual(
    parseCpuInfo(
      'processor\t: 0\nmodel name\t: AMD EPYC 7763 64-Core Processor\ncpu MHz\t\t: 2445.67\n',
    ),
    { model: 'AMD EPYC 7763 64-Core Processor', speedMHz: 2446 },
  );
  assert.deepEqual(parseCpuInfo('processor : 0\nBogoMIPS : 200.00\n'), {
    model: null,
    speedMHz: null,
  });
  assert.deepEqual(parseCpuInfo(''), { model: null, speedMHz: null });
});

test('parseProcStat and computeCpuUsage: aggregate, per-core deltas and unchanged counters', () => {
  const beforeText = [
    'cpu  100 0 100 800 0 0 0 0 0 0',
    'cpu0 50 0 50 400 0 0 0 0 0 0',
    'cpu1 50 0 50 400 0 0 0 0 0 0',
    'intr 12345',
  ].join('\n');
  const afterText = [
    'cpu  150 0 150 900 0 0 0 0 0 0',
    'cpu0 75 0 75 450 0 0 0 0 0 0',
    'cpu1 50 0 50 400 0 0 0 0 0 0',
    'intr 12346',
  ].join('\n');

  const before = parseProcStat(beforeText);
  const after = parseProcStat(afterText);
  assert.deepEqual(before.total, { idle: 800, total: 1000 });
  assert.deepEqual(before.cores, [
    { idle: 400, total: 500 },
    { idle: 400, total: 500 },
  ]);

  assert.deepEqual(computeCpuUsage(before, after), {
    usage: 0.5,
    perCore: [0.5, 0],
  });

  const unchanged = computeCpuUsage(before, before);
  assert.deepEqual(unchanged, { usage: 0, perCore: [0, 0] });

  assert.deepEqual(computeCpuUsage(null, after), { usage: null, perCore: [] });
  assert.deepEqual(computeCpuUsage(before, null), { usage: null, perCore: [] });
  assert.equal(parseProcStat('intr 1\n'), null);
});

test('parseMeminfo: MemAvailable and MemFree+Buffers+Cached fallback', () => {
  const withAvailable = parseMeminfo(
    [
      'MemTotal:       1000 kB',
      'MemFree:         100 kB',
      'MemAvailable:    600 kB',
      'Buffers:          50 kB',
      'Cached:          200 kB',
      'SwapTotal:       500 kB',
      'SwapFree:        400 kB',
    ].join('\n'),
  );
  assert.deepEqual(withAvailable, {
    totalBytes: 1000 * 1024,
    availableBytes: 600 * 1024,
    freeBytes: 100 * 1024,
    buffersBytes: 50 * 1024,
    cachedBytes: 200 * 1024,
    swapTotalBytes: 500 * 1024,
    swapFreeBytes: 400 * 1024,
  });

  const fallback = parseMeminfo(
    [
      'MemTotal:       1000 kB',
      'MemFree:         100 kB',
      'Buffers:          50 kB',
      'Cached:          200 kB',
    ].join('\n'),
  );
  assert.equal(fallback.availableBytes, (100 + 50 + 200) * 1024);

  assert.equal(parseMeminfo('garbage'), null);
  assert.equal(parseMeminfo(null), null);
});

test('parseNetDev: receive/transmit byte counters per interface', () => {
  const parsed = parseNetDev(
    [
      'Inter-|   Receive                                                |  Transmit',
      ' face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed',
      '    lo: 111 1 0 0 0 0 0 0 222 1 0 0 0 0 0 0',
      '  eth0: 123456 10 0 0 0 0 0 0 654321 20 0 0 0 0 0 0',
      'broken',
    ].join('\n'),
  );
  assert.deepEqual(parsed, {
    lo: { rxBytes: 111, txBytes: 222 },
    eth0: { rxBytes: 123456, txBytes: 654321 },
  });
  assert.deepEqual(parseNetDev(''), {});
});

test('parseTcpListening: IPv4/IPv6 LISTEN (0A), unique and sorted, ignores other states', () => {
  const v4 = [
    '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode',
    '   0: 0100007F:0016 00000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 1',
    '   1: 0100007F:1F90 00000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 2',
    '   2: 0100007F:0016 00000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 3',
    '   3: 0100007F:270F 00000000:0000 01 00000000:00000000 00:00000000 00000000   0 0 4',
  ].join('\n');
  const v6 = [
    '  sl  local_address                         remote_address                        st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode',
    '   0: 00000000000000000000000000000000:01BB 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 5',
    '   1: 00000000000000000000000000000000:0016 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 6',
  ].join('\n');
  assert.deepEqual(parseTcpListening(v4), [22, 8080]);
  assert.deepEqual(parseTcpListening(v6), [22, 443]);
  assert.deepEqual(parseTcpListening(''), []);
  assert.deepEqual(parseTcpListening(null), []);
});

test('parseProcMounts: fields and octal escapes', () => {
  const mounts = parseProcMounts(
    [
      'sysfs /sys sysfs rw,nosuid,nodev,noexec 0 0',
      '/dev/sda1 / ext4 rw,relatime 0 0',
      '/dev/sdb1 /mnt/my\\040disk vfat rw 0 0',
    ].join('\n'),
  );
  assert.deepEqual(mounts, [
    { device: 'sysfs', mount: '/sys', filesystem: 'sysfs' },
    { device: '/dev/sda1', mount: '/', filesystem: 'ext4' },
    { device: '/dev/sdb1', mount: '/mnt/my disk', filesystem: 'vfat' },
  ]);
  assert.deepEqual(parseProcMounts(''), []);
});

test('parseSystemctlUnits: strips bullet/description and skips noise', () => {
  const text = [
    'UNIT LOAD ACTIVE SUB DESCRIPTION',
    'ssh.service loaded active running OpenBSD Secure Shell server',
    '● broken.service loaded failed failed Broken after secret-arg --token=abc',
    '0 loaded units listed.',
    'garbage line',
  ].join('\n');
  const units = parseSystemctlUnits(text);
  assert.deepEqual(units, [
    { name: 'ssh.service', active: 'active', sub: 'running' },
    { name: 'broken.service', active: 'failed', sub: 'failed' },
  ]);
  for (const unit of units) {
    assert.deepEqual(Object.keys(unit).sort(), ['active', 'name', 'sub']);
  }
});

// ---------------------------------------------------------------------------
// Injected collector fixture
// ---------------------------------------------------------------------------

const BASE_FILES = {
  '/etc/os-release':
    'NAME="Ubuntu"\nVERSION="24.04.1 LTS (Noble Numbat)"\nPRETTY_NAME="Ubuntu 24.04.1 LTS"\nID=ubuntu\n',
  '/sys/class/dmi/id/sys_vendor': 'QEMU\n',
  '/sys/class/dmi/id/product_name': 'Standard PC (Q35 + ICH9, 2009)\n',
  '/proc/stat': [
    'cpu  100 0 100 800 0 0 0 0 0 0',
    'cpu0 25 0 25 200 0 0 0 0 0 0',
    'cpu1 25 0 25 200 0 0 0 0 0 0',
    'cpu2 25 0 25 200 0 0 0 0 0 0',
    'cpu3 25 0 25 200 0 0 0 0 0 0',
  ].join('\n'),
  '/proc/cpuinfo':
    'processor\t: 0\nmodel name\t: AMD EPYC 7763 64-Core Processor\ncpu MHz\t\t: 2445.67\n',
  '/proc/meminfo': [
    'MemTotal:       1000 kB',
    'MemFree:         100 kB',
    'MemAvailable:    600 kB',
    'Buffers:          50 kB',
    'Cached:          200 kB',
    'SwapTotal:       500 kB',
    'SwapFree:        400 kB',
  ].join('\n'),
  '/proc/mounts': [
    '/dev/sda1 / ext4 rw,relatime 0 0',
    'proc /proc proc rw 0 0',
    'sysfs /sys sysfs rw 0 0',
    '/dev/sdb1 /data ext4 rw 0 0',
  ].join('\n'),
  '/proc/net/dev': [
    'Inter-|   Receive                                                |  Transmit',
    ' face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed',
    '    lo: 999999 1 0 0 0 0 0 0 999999 1 0 0 0 0 0 0',
    '  eth0: 1000 10 0 0 0 0 0 0 2000 20 0 0 0 0 0 0',
    'tailscale0: 500 5 0 0 0 0 0 0 1500 15 0 0 0 0 0 0',
  ].join('\n'),
  '/proc/net/tcp': [
    '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode',
    '   0: 0100007F:1F90 00000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 1',
    '   1: 0100007F:0016 00000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 2',
  ].join('\n'),
  '/proc/net/tcp6': [
    '  sl  local_address                         remote_address                        st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode',
    '   0: 00000000000000000000000000000000:01BB 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 3',
    '   1: 00000000000000000000000000000000:0016 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000   0 0 4',
  ].join('\n'),
  '/sys/class/net/eth0/operstate': 'up\n',
  '/sys/class/thermal/thermal_zone0/temp': '68500\n',
  '/sys/class/thermal/thermal_zone1/temp': '99000\n',
  '/proc/1/comm': 'systemd\n',
  '/proc/1/statm': '1000 100 0 0 0 0 0\n',
  '/proc/42/comm': 'node\n',
  '/proc/42/statm': '5000 250 0 0 0 0 0\n',
  '/proc/100/comm': 'kworker/0:1\n',
  '/proc/100/statm': '100 10 0 0 0 0 0\n',
};

const BASE_DIRS = {
  '/sys/class/thermal': ['cooling_device0', 'thermal_zone1', 'thermal_zone0'],
  '/proc': ['1', '42', '100', 'self', 'sys', 'net', 'mounts', 'meminfo', 'stat', 'cpuinfo'],
};

const BASE_STATFS = {
  '/': { blocks: 1000, bsize: 4096, bfree: 500, bavail: 400 },
  '/data': { blocks: 2000, bsize: 4096, bfree: 1500, bavail: 1000 },
};

const BASE_OS_INFO = {
  hostname: () => 't3-vm',
  platform: () => 'linux',
  release: () => '6.8.0-45-generic',
  arch: () => 'x64',
  cpus: () => [
    { model: 'AMD EPYC 7763 64-Core Processor', speed: 2445.4 },
    { model: 'AMD EPYC 7763 64-Core Processor', speed: 2445.4 },
    { model: 'AMD EPYC 7763 64-Core Processor', speed: 2445.4 },
    { model: 'AMD EPYC 7763 64-Core Processor', speed: 2445.4 },
  ],
  uptime: () => 1126560.9,
  loadavg: () => [0.42, 0.38, 0.31],
  totalmem: () => 16_000_000_000,
  freemem: () => 8_000_000_000,
  networkInterfaces: () => ({
    lo: [
      { address: '127.0.0.1', family: 'IPv4', internal: true },
      { address: '::1', family: 'IPv6', internal: true },
    ],
    eth0: [
      { address: '10.0.0.5', family: 'IPv4', internal: false },
      { address: 'fe80::1', family: 'IPv6', internal: false },
      { address: '127.0.0.1', family: 'IPv4', internal: true },
    ],
    tailscale0: [
      { address: '100.64.0.2', family: 'IPv4', internal: false },
      { address: 'fd7a::2', family: 'IPv6', internal: false },
    ],
  }),
};

function baseRunCommand() {
  return async (command, args) => {
    assert.equal(command, 'systemctl');
    const stateArg = args.find((arg) => arg.startsWith('--state='));
    if (stateArg === '--state=running') {
      return [
        'cron.service loaded active running Regular background program processing daemon',
        'ssh.service loaded active running OpenBSD Secure Shell server',
        'cauce-bridge.service loaded active running Cauce bridge',
      ].join('\n');
    }
    if (stateArg === '--state=failed') {
      return [
        '● broken.service loaded failed failed Broken unit',
        'alpha.service loaded failed failed Alpha unit',
      ].join('\n');
    }
    throw new Error(`unexpected args: ${args.join(' ')}`);
  };
}

function makeOptions(overrides = {}) {
  const files = { ...BASE_FILES, ...(overrides.files || {}) };
  const dirs = { ...BASE_DIRS, ...(overrides.dirs || {}) };
  const statfsMap = { ...BASE_STATFS, ...(overrides.statfs || {}) };
  const existing = new Set(overrides.existing || []);
  const osInfo = { ...BASE_OS_INFO, ...(overrides.osInfo || {}) };

  return {
    now: NOW,
    timezone: 'Europe/Madrid',
    tokenProtected: true,
    sampleMs: 10,
    procRoot: '/proc',
    sysRoot: '/sys',
    etcRoot: '/etc',
    runRoot: '/run',
    varRunRoot: '/var/run',
    pageSize: 4096,
    osInfo,
    runCommand: overrides.runCommand || baseRunCommand(),
    async readFileImpl(file) {
      if (Object.prototype.hasOwnProperty.call(files, file)) {
        const value = files[file];
        if (value instanceof Error) throw value;
        return value;
      }
      throw Object.assign(new Error(`ENOENT: ${file}`), { code: 'ENOENT' });
    },
    async readDirImpl(dir) {
      if (Object.prototype.hasOwnProperty.call(dirs, dir)) {
        const value = dirs[dir];
        if (value instanceof Error) throw value;
        return value;
      }
      throw Object.assign(new Error(`ENOENT: ${dir}`), { code: 'ENOENT' });
    },
    async statImpl(file) {
      if (existing.has(file)) return { isFile: () => true };
      throw Object.assign(new Error(`ENOENT: ${file}`), { code: 'ENOENT' });
    },
    async statfsImpl(mount) {
      if (Object.prototype.hasOwnProperty.call(statfsMap, mount)) {
        const value = statfsMap[mount];
        if (value instanceof Error) throw value;
        return value;
      }
      throw Object.assign(new Error(`ENOENT: ${mount}`), { code: 'ENOENT' });
    },
  };
}

test('collectSystemInfo: full injected happy path matches the contract', async () => {
  const payload = await collectSystemInfo(makeOptions());

  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.generatedAt, NOW);
  assert.deepEqual(payload.source, { kind: 'system', label: 'VM local', privacy: 'local' });

  assert.deepEqual(payload.host, {
    hostname: 't3-vm',
    platform: 'linux',
    distro: 'Ubuntu 24.04.1 LTS',
    kernel: '6.8.0-45-generic',
    arch: 'x64',
    hardwareVendor: 'QEMU',
    hardwareModel: 'Standard PC (Q35 + ICH9, 2009)',
    timezone: 'Europe/Madrid',
    rebootRequired: false,
  });

  assert.deepEqual(payload.uptime, {
    seconds: 1126560,
    bootedAt: NOW - 1126560 * 1000,
  });

  assert.equal(payload.cpu.available, true);
  assert.equal(payload.cpu.model, 'AMD EPYC 7763 64-Core Processor');
  assert.equal(payload.cpu.cores, 4);
  assert.equal(payload.cpu.speedMHz, 2445);
  assert.equal(payload.cpu.usage, 0);
  assert.deepEqual(payload.cpu.perCore, [0, 0, 0, 0]);
  assert.deepEqual(payload.cpu.loadAverage, [0.42, 0.38, 0.31]);
  assert.equal(payload.cpu.temperatureC, 68.5);

  assert.deepEqual(payload.memory, {
    available: true,
    totalBytes: 1_024_000,
    usedBytes: 409_600,
    availableBytes: 614_400,
    freeBytes: 102_400,
    buffersBytes: 51_200,
    cachedBytes: 204_800,
    swapTotalBytes: 512_000,
    swapUsedBytes: 102_400,
    usedPct: 0.4,
    swapUsedPct: 0.2,
  });

  assert.equal(payload.storage.available, true);
  assert.equal(payload.storage.items.length, 2);
  assert.deepEqual(payload.storage.items[0], {
    mount: '/',
    device: '/dev/sda1',
    filesystem: 'ext4',
    totalBytes: 4_096_000,
    usedBytes: 2_048_000,
    availableBytes: 1_638_400,
    usedPct: 0.5,
  });
  assert.deepEqual(payload.storage.items[1], {
    mount: '/data',
    device: '/dev/sdb1',
    filesystem: 'ext4',
    totalBytes: 8_192_000,
    usedBytes: 2_048_000,
    availableBytes: 4_096_000,
    usedPct: 0.25,
  });

  assert.equal(payload.network.available, true);
  assert.deepEqual(payload.network.interfaces, [
    {
      name: 'eth0',
      addresses: ['10.0.0.5'],
      state: 'up',
      rxBytes: 1000,
      txBytes: 2000,
    },
    {
      name: 'tailscale0',
      addresses: ['100.64.0.2', 'fd7a::2'],
      state: 'unknown',
      rxBytes: 500,
      txBytes: 1500,
    },
  ]);
  assert.deepEqual(payload.network.listeningPorts, [22, 443, 8080]);

  assert.deepEqual(payload.services, {
    available: true,
    running: 3,
    failed: 2,
    items: [
      { name: 'alpha.service', active: 'failed', sub: 'failed' },
      { name: 'broken.service', active: 'failed', sub: 'failed' },
      { name: 'cauce-bridge.service', active: 'active', sub: 'running' },
      { name: 'ssh.service', active: 'active', sub: 'running' },
      { name: 'cron.service', active: 'active', sub: 'running' },
    ],
  });

  assert.deepEqual(payload.processes, {
    available: true,
    total: 3,
    top: [
      { pid: 42, name: 'node', rssBytes: 250 * 4096 },
      { pid: 1, name: 'systemd', rssBytes: 100 * 4096 },
      { pid: 100, name: 'kworker/0:1', rssBytes: 10 * 4096 },
    ],
  });

  assert.equal(payload.bridge.pid, process.pid);
  assert.equal(payload.bridge.version, '1.0.0');
  assert.equal(payload.bridge.nodeVersion, process.version);
  assert.ok(Number.isInteger(payload.bridge.uptimeSeconds));
  assert.equal(typeof payload.bridge.rssBytes, 'number');
  assert.equal(payload.bridge.tokenProtected, true);

  assertNoForbiddenKeys(payload, 'system');
  const text = JSON.stringify(payload);
  assert.ok(!text.includes('OpenBSD Secure Shell server'));
  assert.ok(!text.includes('Broken unit'));
  assert.ok(!text.includes('token=abc'));
});

test('collectSystemInfo: CPU samples /proc/stat twice separated by sampleMs', async () => {
  const options = makeOptions();
  options.sampleMs = 20;
  let statCalls = 0;
  const baseRead = options.readFileImpl;
  options.readFileImpl = async (file, enc) => {
    if (file === '/proc/stat') {
      statCalls += 1;
      if (statCalls === 1) {
        return [
          'cpu  100 0 100 800 0 0 0 0',
          'cpu0 50 0 50 400 0 0 0 0',
          'cpu1 50 0 50 400 0 0 0 0',
        ].join('\n');
      }
      return [
        'cpu  150 0 150 900 0 0 0 0',
        'cpu0 75 0 75 450 0 0 0 0',
        'cpu1 50 0 50 400 0 0 0 0',
      ].join('\n');
    }
    return baseRead(file, enc);
  };

  const started = Date.now();
  const payload = await collectSystemInfo(options);
  const elapsed = Date.now() - started;

  assert.equal(statCalls, 2);
  assert.ok(elapsed >= 15, `expected sample delay, elapsed ${elapsed}ms`);
  assert.equal(payload.cpu.usage, 0.5);
  assert.deepEqual(payload.cpu.perCore, [0.5, 0]);
  assert.deepEqual(payload.cpu.loadAverage, [0.42, 0.38, 0.31]);
});

test('collectSystemInfo: host reboot marker and DMI fallback paths', async () => {
  const options = makeOptions({
    files: {
      '/sys/class/dmi/id/sys_vendor': new Error('missing'),
      '/sys/devices/virtual/dmi/id/sys_vendor': 'Acme Corp\n',
      '/sys/class/dmi/id/product_name': new Error('missing'),
      '/sys/devices/virtual/dmi/id/product_name': 'Acme VM\n',
    },
    existing: ['/run/reboot-required'],
  });
  const payload = await collectSystemInfo(options);
  assert.equal(payload.host.hardwareVendor, 'Acme Corp');
  assert.equal(payload.host.hardwareModel, 'Acme VM');
  assert.equal(payload.host.rebootRequired, true);
});

test('collectSystemInfo: memory fallback reports available:false with os totals', async () => {
  const options = makeOptions();
  options.readFileImpl = async (file) => {
    if (file === '/proc/meminfo') throw new Error('EACCES');
    return makeOptions().readFileImpl(file);
  };
  const payload = await collectSystemInfo(options);
  assert.equal(payload.memory.available, false);
  assert.equal(payload.memory.totalBytes, 16_000_000_000);
  assert.equal(payload.memory.availableBytes, 8_000_000_000);
  assert.equal(payload.memory.usedBytes, 8_000_000_000);
  assert.equal(payload.memory.usedPct, 0.5);
  assert.equal(payload.memory.swapUsedPct, 0);
});

test('collectSystemInfo: storage root first, filters pseudo/squashfs, caps at 6 and skips failed statfs', async () => {
  const mounts = [
    'proc /proc proc rw 0 0',
    '/dev/sda1 /mnt/a ext4 rw 0 0',
    '/dev/sdb1 /mnt/b xfs rw 0 0',
    '/dev/sda1 /mnt/a ext4 rw 0 0',
    '/dev/loop0 /snap/core squashfs ro 0 0',
    '/dev/sdc1 /mnt/c btrfs rw 0 0',
    '/dev/sdd1 /mnt/d ext4 rw 0 0',
    '/dev/sde1 /mnt/e ext4 rw 0 0',
    '/dev/sdf1 /mnt/f ext4 rw 0 0',
    '/dev/sdz1 /mnt/bad ext4 rw 0 0',
    '/dev/sr0 /media/cdrom iso9660 ro 0 0',
    '/dev/sda1 / ext4 rw 0 0',
  ];
  const statfs = {};
  for (const mount of [
    '/',
    '/mnt/a',
    '/mnt/b',
    '/mnt/c',
    '/mnt/d',
    '/mnt/e',
    '/mnt/f',
    '/mnt/bad',
    '/media/cdrom',
  ]) {
    statfs[mount] = { blocks: 100, bsize: 512, bfree: 50, bavail: 40 };
  }
  const options = makeOptions({
    files: { '/proc/mounts': mounts.join('\n') },
    statfs,
  });
  const payload = await collectSystemInfo(options);
  assert.equal(payload.storage.available, true);
  assert.equal(payload.storage.items[0].mount, '/');
  assert.equal(payload.storage.items[0].device, '/dev/sda1');
  assert.equal(payload.storage.items.length, 6);
  // /mnt/a shares /dev/sda1 with /, so it is skipped as a bind-mount duplicate.
  assert.deepEqual(
    payload.storage.items.map((item) => item.mount),
    ['/', '/mnt/b', '/mnt/c', '/mnt/d', '/mnt/e', '/mnt/f'],
  );
  assert.ok(!payload.storage.items.some((item) => item.mount === '/mnt/bad'));
});

test('collectSystemInfo: storage partial statfs failure and total failure', async () => {
  const options = makeOptions({
    files: {
      '/proc/mounts': [
        '/dev/sda1 / ext4 rw 0 0',
        '/dev/sdb1 /mnt/ok ext4 rw 0 0',
        '/dev/sdz1 /mnt/bad ext4 rw 0 0',
        '/dev/loop0 /snap squashfs ro 0 0',
      ].join('\n'),
    },
    statfs: {
      '/': { blocks: 100, bsize: 4096, bfree: 50, bavail: 40 },
      '/mnt/ok': { blocks: 200, bsize: 4096, bfree: 100, bavail: 100 },
      '/mnt/bad': new Error('EIO'),
    },
  });
  const partial = await collectSystemInfo(options);
  assert.equal(partial.storage.available, true);
  assert.deepEqual(
    partial.storage.items.map((item) => item.mount),
    ['/', '/mnt/ok'],
  );
  assert.equal(partial.storage.items[1].filesystem, 'ext4');

  const failing = makeOptions();
  failing.statfsImpl = async () => {
    throw new Error('EIO');
  };
  const none = await collectSystemInfo(failing);
  assert.deepEqual(none.storage, { available: false, items: [] });
});

test('collectSystemInfo: missing /proc/mounts keeps root with null device/filesystem', async () => {
  const options = makeOptions();
  const baseRead = options.readFileImpl;
  options.readFileImpl = async (file, enc) => {
    if (file === '/proc/mounts') throw new Error('ENOENT');
    return baseRead(file, enc);
  };
  const payload = await collectSystemInfo(options);
  assert.equal(payload.storage.available, true);
  assert.equal(payload.storage.items.length, 1);
  assert.deepEqual(payload.storage.items[0], {
    mount: '/',
    device: null,
    filesystem: null,
    totalBytes: 4_096_000,
    usedBytes: 2_048_000,
    availableBytes: 1_638_400,
    usedPct: 0.5,
  });
});

test('collectSystemInfo: network sorts by traffic, excludes lo, caps at 8 and caps ports at 40', async () => {
  const interfaces = { lo: [{ address: '127.0.0.1', family: 'IPv4', internal: false }] };
  const lines = [
    'Inter-| Receive | Transmit',
    ' face |bytes packets errs drop fifo frame compressed multicast|bytes packets errs drop fifo colls carrier compressed',
    'lo: 999999 1 0 0 0 0 0 0 999999 1 0 0 0 0 0 0',
  ];
  for (let i = 0; i < 10; i += 1) {
    const name = `eth${i}`;
    interfaces[name] = [
      { address: `10.0.0.${i + 1}`, family: 'IPv4', internal: false },
      { address: `10.0.0.${i + 1}`, family: 'IPv4', internal: false },
    ];
    lines.push(`${name}: ${(i + 1) * 100} 1 0 0 0 0 0 0 ${i * 100} 1 0 0 0 0 0 0`);
  }
  const tcpLines = [
    '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode',
  ];
  for (let port = 1; port <= 50; port += 1) {
    const hex = port.toString(16).toUpperCase().padStart(4, '0');
    tcpLines.push(
      `   0: 0100007F:${hex} 00000000:0000 0A 00000000:00000000 00:00000000 00000000 0 0 1`,
    );
  }
  const options = makeOptions({
    files: {
      '/proc/net/dev': lines.join('\n'),
      '/proc/net/tcp': tcpLines.join('\n'),
      '/proc/net/tcp6': '',
    },
    osInfo: { networkInterfaces: () => interfaces },
  });
  const baseRead = options.readFileImpl;
  options.readFileImpl = async (file, enc) => {
    if (file.startsWith('/sys/class/net/')) {
      if (file === '/sys/class/net/eth9/operstate') return 'up\n';
      throw new Error('ENOENT');
    }
    return baseRead(file, enc);
  };

  const payload = await collectSystemInfo(options);
  assert.equal(payload.network.available, true);
  assert.equal(payload.network.interfaces.length, 8);
  assert.equal(payload.network.interfaces[0].name, 'eth9');
  assert.equal(payload.network.interfaces[0].rxBytes, 1000);
  assert.equal(payload.network.interfaces[0].txBytes, 900);
  assert.equal(payload.network.interfaces[0].state, 'up');
  assert.deepEqual(payload.network.interfaces[0].addresses, ['10.0.0.10']);
  assert.equal(payload.network.interfaces[1].state, 'unknown');
  assert.ok(!payload.network.interfaces.some((item) => item.name === 'lo'));
  for (let i = 1; i < payload.network.interfaces.length; i += 1) {
    const prev = payload.network.interfaces[i - 1];
    const cur = payload.network.interfaces[i];
    assert.ok(prev.rxBytes + prev.txBytes >= cur.rxBytes + cur.txBytes);
  }
  assert.equal(payload.network.listeningPorts.length, 40);
  assert.deepEqual(
    payload.network.listeningPorts,
    Array.from({ length: 40 }, (_, i) => i + 1),
  );
});

test('collectSystemInfo: network keeps os interfaces with zero counters when /proc/net/dev fails', async () => {
  const options = makeOptions();
  const baseRead = options.readFileImpl;
  options.readFileImpl = async (file, enc) => {
    if (file.startsWith('/proc/net/')) throw new Error('ENOENT');
    if (file.startsWith('/sys/class/net/')) throw new Error('ENOENT');
    return baseRead(file, enc);
  };
  const payload = await collectSystemInfo(options);
  assert.equal(payload.network.available, true);
  assert.equal(payload.network.interfaces.length, 2);
  for (const iface of payload.network.interfaces) {
    assert.equal(iface.rxBytes, 0);
    assert.equal(iface.txBytes, 0);
    assert.equal(iface.state, 'unknown');
  }
  assert.deepEqual(payload.network.listeningPorts, []);
});

test('collectSystemInfo: services failed first, alphabetical, deduped and capped at 20', async () => {
  const runningLines = [];
  for (let i = 1; i <= 25; i += 1) {
    const name = `svc-${String(i).padStart(2, '0')}.service`;
    runningLines.push(`${name} loaded active running description ${i}`);
  }
  // Duplicate running line must not inflate counts or items.
  runningLines.push('svc-01.service loaded active running duplicate');
  const failedLines = [
    'zeta.service loaded failed failed zeta',
    '● beta.service loaded failed failed beta',
    'beta.service loaded failed failed duplicate',
  ];
  const calls = [];
  const options = makeOptions({
    runCommand: async (command, args, commandOptions) => {
      calls.push({ command, args, commandOptions });
      if (args.includes('--state=running')) return runningLines.join('\n');
      return failedLines.join('\n');
    },
  });

  const payload = await collectSystemInfo(options);
  assert.equal(payload.services.available, true);
  assert.equal(payload.services.running, 26);
  assert.equal(payload.services.failed, 3);
  assert.equal(payload.services.items.length, 20);
  assert.deepEqual(payload.services.items.slice(0, 2), [
    { name: 'beta.service', active: 'failed', sub: 'failed' },
    { name: 'zeta.service', active: 'failed', sub: 'failed' },
  ]);
  const runningItems = payload.services.items.slice(2);
  assert.equal(runningItems.length, 18);
  assert.deepEqual(
    runningItems.map((item) => item.name),
    Array.from({ length: 18 }, (_, i) => `svc-${String(i + 1).padStart(2, '0')}.service`),
  );
  for (const item of payload.services.items) {
    assert.deepEqual(Object.keys(item).sort(), ['active', 'name', 'sub']);
  }
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.equal(call.command, 'systemctl');
    assert.ok(call.args.includes('list-units'));
    assert.ok(call.args.includes('--type=service'));
    assert.ok(call.args.includes('--no-legend'));
    assert.ok(call.args.includes('--no-pager'));
    assert.ok(call.args.includes('--plain'));
    assert.ok(call.args.includes('--no-block'));
    assert.equal(call.commandOptions.timeout, 1500);
    assert.ok(!call.args.some((arg) => /description/i.test(arg)));
  }
  assertNoForbiddenKeys(payload.services, 'services');
});

test('collectSystemInfo: services unavailable when either systemctl call fails', async () => {
  const options = makeOptions({
    runCommand: async (command, args) => {
      if (args.includes('--state=failed')) throw new Error('systemctl missing');
      return 'ssh.service loaded active running ssh';
    },
  });
  const oneFails = await collectSystemInfo(options);
  assert.deepEqual(oneFails.services, { available: false, running: 0, failed: 0, items: [] });

  const syncThrow = makeOptions({
    runCommand: () => {
      throw new Error('ENOENT');
    },
  });
  const bothThrow = await collectSystemInfo(syncThrow);
  assert.deepEqual(bothThrow.services, {
    available: false,
    running: 0,
    failed: 0,
    items: [],
  });
});

test('collectSystemInfo: processes top 5 by RSS with custom pageSize, ignores non-numeric and unreadable comm', async () => {
  const files = {
    '/proc/1/comm': 'p1\n',
    '/proc/1/statm': '0 100 0 0 0 0 0\n',
    '/proc/2/comm': 'p2\n',
    '/proc/2/statm': '0 300 0 0 0 0 0\n',
    '/proc/3/comm': 'p3\n',
    '/proc/3/statm': '0 200 0 0 0 0 0\n',
    '/proc/4/comm': 'p4\n',
    '/proc/4/statm': '0 50 0 0 0 0 0\n',
    '/proc/5/comm': 'p5\n',
    '/proc/5/statm': '0 400 0 0 0 0 0\n',
    '/proc/6/comm': 'p6\n',
    '/proc/6/statm': '0 250 0 0 0 0 0\n',
    '/proc/7/comm': new Error('EACCES'),
    '/proc/7/statm': '0 999 0 0 0 0 0\n',
  };
  const options = makeOptions({
    files,
    dirs: {
      '/proc': ['1', '2', '3', '4', '5', '6', '7', 'self', 'net', 'mounts'],
    },
  });
  options.pageSize = 8192;
  const payload = await collectSystemInfo(options);
  assert.equal(payload.processes.available, true);
  assert.equal(payload.processes.total, 7);
  assert.deepEqual(payload.processes.top, [
    { pid: 5, name: 'p5', rssBytes: 400 * 8192 },
    { pid: 2, name: 'p2', rssBytes: 300 * 8192 },
    { pid: 6, name: 'p6', rssBytes: 250 * 8192 },
    { pid: 3, name: 'p3', rssBytes: 200 * 8192 },
    { pid: 1, name: 'p1', rssBytes: 100 * 8192 },
  ]);
  for (const proc of payload.processes.top) {
    assert.deepEqual(Object.keys(proc).sort(), ['name', 'pid', 'rssBytes']);
  }
});

test('collectSystemInfo: process read failure degrades to available:false', async () => {
  const options = makeOptions();
  const baseReadDir = options.readDirImpl;
  options.readDirImpl = async (dir) => {
    if (dir === '/proc') throw new Error('EACCES');
    return baseReadDir(dir);
  };
  const payload = await collectSystemInfo(options);
  assert.deepEqual(payload.processes, { available: false, total: 0, top: [] });
});

test('collectSystemInfo: all sources failing never throws and returns neutral contract', async () => {
  const boom = () => {
    throw new Error('boom');
  };
  const options = makeOptions({
    files: {
      '/sys/class/thermal/thermal_zone0/temp': new Error('boom'),
      '/sys/class/thermal/thermal_zone1/temp': new Error('boom'),
    },
    dirs: {
      '/sys/class/thermal': new Error('boom'),
      '/proc': new Error('boom'),
    },
    runCommand: async () => {
      throw new Error('ENOENT');
    },
    osInfo: {
      hostname: boom,
      platform: boom,
      release: boom,
      arch: boom,
      cpus: boom,
      uptime: boom,
      loadavg: boom,
      totalmem: boom,
      freemem: boom,
      networkInterfaces: boom,
    },
  });
  options.sampleMs = 10;
  options.readFileImpl = async () => {
    throw new Error('EACCES');
  };
  options.readDirImpl = async () => {
    throw new Error('EACCES');
  };
  options.statImpl = async () => {
    throw new Error('EACCES');
  };
  options.statfsImpl = async () => {
    throw new Error('EACCES');
  };

  const payload = await collectSystemInfo(options);
  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.generatedAt, NOW);
  assert.deepEqual(payload.source, { kind: 'system', label: 'VM local', privacy: 'local' });
  assert.equal(payload.host.distro, null);
  assert.equal(payload.host.kernel, null);
  assert.equal(payload.host.arch, null);
  assert.equal(payload.host.hardwareVendor, null);
  assert.equal(payload.host.hardwareModel, null);
  assert.equal(payload.host.timezone, 'Europe/Madrid');
  assert.equal(payload.host.rebootRequired, false);
  assert.deepEqual(payload.uptime, { seconds: 0, bootedAt: NOW });
  assert.deepEqual(payload.cpu, {
    available: false,
    model: null,
    cores: 0,
    speedMHz: null,
    usage: null,
    perCore: [],
    loadAverage: [0, 0, 0],
    temperatureC: null,
  });
  assert.deepEqual(payload.memory, {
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
  });
  assert.deepEqual(payload.storage, { available: false, items: [] });
  assert.deepEqual(payload.network, {
    available: false,
    interfaces: [],
    listeningPorts: [],
  });
  assert.deepEqual(payload.services, {
    available: false,
    running: 0,
    failed: 0,
    items: [],
  });
  assert.deepEqual(payload.processes, { available: false, total: 0, top: [] });
  assert.equal(payload.bridge.pid, process.pid);
  assert.equal(payload.bridge.tokenProtected, true);
  assertNoForbiddenKeys(payload, 'system');
});

test('createSystemCollector: reusable collector resolves now function each call and is lazy', async () => {
  let nowCalls = 0;
  const collect = createSystemCollector({
    ...makeOptions(),
    now: () => {
      nowCalls += 1;
      return NOW + nowCalls;
    },
  });
  assert.equal(nowCalls, 0);
  const first = await collect();
  assert.equal(first.generatedAt, NOW + 1);
  const second = await collect();
  assert.equal(second.generatedAt, NOW + 2);
  assert.equal(nowCalls, 2);
});

test('integration: real collector with sampleMs 20 returns contract shape', async () => {
  const before = Date.now();
  const payload = await collectSystemInfo({
    now: () => Date.now(),
    timezone: 'Europe/Madrid',
    tokenProtected: false,
    sampleMs: 20,
  });
  const after = Date.now();

  assert.equal(payload.schemaVersion, 1);
  assert.ok(payload.generatedAt >= before && payload.generatedAt <= after);
  assert.deepEqual(payload.source, { kind: 'system', label: 'VM local', privacy: 'local' });

  assert.equal(typeof payload.host.hostname, 'string');
  assert.ok(payload.host.platform);
  assert.equal(payload.host.timezone, 'Europe/Madrid');
  assert.equal(typeof payload.host.rebootRequired, 'boolean');
  assert.equal(typeof payload.uptime.seconds, 'number');
  assert.ok(payload.uptime.seconds > 0);
  assert.equal(payload.uptime.bootedAt, payload.generatedAt - payload.uptime.seconds * 1000);

  assert.equal(typeof payload.cpu.available, 'boolean');
  assert.ok(payload.cpu.cores > 0);
  assert.equal(payload.cpu.loadAverage.length, 3);
  if (payload.cpu.usage !== null) assertFractions(payload.cpu.usage, 'cpu.usage');
  for (const [i, core] of payload.cpu.perCore.entries()) {
    assertFractions(core, `cpu.perCore[${i}]`);
  }

  assert.equal(payload.memory.available, true);
  assert.ok(payload.memory.totalBytes > 0);
  assertFractions(payload.memory.usedPct, 'memory.usedPct');
  assertFractions(payload.memory.swapUsedPct, 'memory.swapUsedPct');

  assert.equal(payload.storage.available, true);
  assert.ok(Array.isArray(payload.storage.items));
  assert.ok(payload.storage.items.some((item) => item.mount === '/'));
  assert.equal(payload.storage.items[0].mount, '/');
  for (const item of payload.storage.items) {
    assertFractions(item.usedPct, `storage[${item.mount}].usedPct`);
    assert.ok(item.totalBytes >= 0);
  }

  assert.equal(typeof payload.network.available, 'boolean');
  assert.ok(Array.isArray(payload.network.interfaces));
  assert.ok(Array.isArray(payload.network.listeningPorts));
  for (const iface of payload.network.interfaces) {
    assert.notEqual(iface.name, 'lo');
    assert.ok(Array.isArray(iface.addresses));
    assert.equal(typeof iface.rxBytes, 'number');
    assert.equal(typeof iface.txBytes, 'number');
    assert.equal(typeof iface.state, 'string');
  }

  assert.equal(typeof payload.services.available, 'boolean');
  assert.ok(Array.isArray(payload.services.items));

  assert.equal(typeof payload.processes.available, 'boolean');
  assert.ok(payload.processes.total >= 1);
  assert.ok(payload.processes.top.length <= 5);

  assert.equal(payload.bridge.pid, process.pid);
  assert.equal(payload.bridge.version, '1.0.0');
  assert.equal(payload.bridge.nodeVersion, process.version);
  assert.equal(payload.bridge.tokenProtected, false);

  assertNoForbiddenKeys(payload, 'system');
});
