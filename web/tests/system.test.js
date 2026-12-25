import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  isSystemPayload,
  fmtBytes,
  fmtSpeedMHz,
  fmtUptime,
  fmtUptimeCompact,
  serviceState,
  interfaceState,
  sortServices,
  topProcesses,
  usageTone,
} from '../js/system.js';
import { fmtDateTimeLong } from '../js/format.js';

const demo = JSON.parse(readFileSync(new URL('../data/demo-system.json', import.meta.url), 'utf8'));

test('isSystemPayload accepts the bundled demo payload and matches schemaVersion 1', () => {
  assert.equal(demo.schemaVersion, 1);
  assert.equal(isSystemPayload(demo), true);
});

test('isSystemPayload rejects malformed payloads', () => {
  assert.equal(isSystemPayload(null), false);
  assert.equal(isSystemPayload([]), false);
  assert.equal(isSystemPayload({ ...demo, schemaVersion: 2 }), false);
  assert.equal(isSystemPayload({ ...demo, host: null }), false);
  assert.equal(isSystemPayload({ ...demo, uptime: {} }), false);
  assert.equal(isSystemPayload({ ...demo, cpu: { ...demo.cpu, loadAverage: null } }), false);
  assert.equal(isSystemPayload({ ...demo, memory: { ...demo.memory, available: 'yes' } }), false);
  assert.equal(isSystemPayload({ ...demo, storage: { ...demo.storage, items: null } }), false);
  assert.equal(isSystemPayload({ ...demo, network: { ...demo.network, listeningPorts: null } }), false);
  assert.equal(isSystemPayload({ ...demo, services: { ...demo.services, items: null } }), false);
  assert.equal(isSystemPayload({ ...demo, processes: { ...demo.processes, top: null } }), false);
  assert.equal(isSystemPayload({ ...demo, bridge: { ...demo.bridge, pid: null } }), false);
});

test('fmtBytes uses es-ES decimal units', () => {
  assert.equal(fmtBytes(16777216000), '16,8 GB');
  assert.equal(fmtBytes(54000000000), '54 GB');
  assert.equal(fmtBytes(268435456), '268,4 MB');
  assert.equal(fmtBytes(512004119), '512 MB');
  assert.equal(fmtBytes(999), '999 B');
  assert.equal(fmtBytes(0), '0 B');
  assert.equal(fmtBytes(999960), '1 MB');
  assert.equal(fmtBytes(1.5e12), '1,5 TB');
  assert.equal(fmtBytes(null), '—');
  assert.equal(fmtBytes(undefined), '—');
});

test('fmtSpeedMHz formats GHz and MHz', () => {
  assert.equal(fmtSpeedMHz(2445), '2,45 GHz');
  assert.equal(fmtSpeedMHz(3600), '3,6 GHz');
  assert.equal(fmtSpeedMHz(800), '800 MHz');
  assert.equal(fmtSpeedMHz(null), '—');
});

test('fmtUptime splits days, hours and minutes', () => {
  assert.deepEqual(fmtUptime(1150920), { big: '13', unit: 'días', detail: '7 h 42 min' });
  assert.deepEqual(fmtUptime(86400), { big: '1', unit: 'día', detail: '0 h 0 min' });
  assert.deepEqual(fmtUptime(5 * 3600 + 120), { big: '5', unit: 'h', detail: '2 min' });
  assert.deepEqual(fmtUptime(90), { big: '1', unit: 'min', detail: '30 s' });
  assert.deepEqual(fmtUptime(42), { big: '42', unit: 's', detail: '' });
  assert.equal(fmtUptime(null).big, '—');
});

test('fmtUptimeCompact formats bridge uptime', () => {
  assert.equal(fmtUptimeCompact(18420), '5 h 7 min');
  assert.equal(fmtUptimeCompact(1150920), '13 d 7 h');
  assert.equal(fmtUptimeCompact(7200), '2 h');
  assert.equal(fmtUptimeCompact(120), '2 min');
  assert.equal(fmtUptimeCompact(45), '45 s');
  assert.equal(fmtUptimeCompact(null), '—');
});

test('serviceState maps systemd states to Spanish labels and tones', () => {
  assert.deepEqual(serviceState('failed', 'failed'), { label: 'Fallido', tone: 'danger' });
  assert.deepEqual(serviceState('active', 'running'), { label: 'Activo', tone: 'ok' });
  assert.deepEqual(serviceState('inactive', 'dead'), { label: 'Inactivo', tone: 'muted' });
  assert.deepEqual(serviceState('activating', 'start'), { label: 'Iniciando', tone: 'warn' });
  assert.deepEqual(serviceState('', ''), { label: 'Desconocido', tone: 'muted' });
});

test('interfaceState maps link states', () => {
  assert.deepEqual(interfaceState('up'), { label: 'Activa', tone: 'ok' });
  assert.deepEqual(interfaceState('down'), { label: 'Caída', tone: 'danger' });
  assert.deepEqual(interfaceState('unknown'), { label: 'Sin estado', tone: 'muted' });
});

test('sortServices puts failed first then sorts by name without mutating input', () => {
  const input = [
    { name: 'tailscaled.service', active: 'active', sub: 'running' },
    { name: 'zeta.service', active: 'failed', sub: 'failed' },
    { name: 'cauce-bridge.service', active: 'active', sub: 'running' },
    { name: 'apt-daily.service', active: 'failed', sub: 'failed' },
    { name: 'cron.service', active: 'active', sub: 'running' },
  ];
  const snapshot = JSON.stringify(input);
  const sorted = sortServices(input);
  assert.deepEqual(
    sorted.map((item) => item.name),
    ['apt-daily.service', 'zeta.service', 'cauce-bridge.service', 'cron.service', 'tailscaled.service'],
  );
  assert.equal(JSON.stringify(input), snapshot);
});

test('topProcesses returns the 5 largest RSS processes descending', () => {
  const list = Array.from({ length: 8 }, (_, i) => ({ pid: i + 1, name: `p${i}`, rssBytes: (i + 1) * 100 }));
  const top = topProcesses(list, 5);
  assert.deepEqual(
    top.map((item) => item.pid),
    [8, 7, 6, 5, 4],
  );
  assert.deepEqual(topProcesses(null), []);
});

test('usageTone applies warn/danger thresholds', () => {
  assert.equal(usageTone(0.2), '');
  assert.equal(usageTone(0.7), 'warn');
  assert.equal(usageTone(0.85), 'danger');
  assert.equal(usageTone(null), '');
});

test('fmtDateTimeLong formats the demo boot time in Europe/Madrid', () => {
  assert.equal(fmtDateTimeLong(1797049080000, 'Europe/Madrid'), 'sábado, 12 dic 2026 · 05:18');
  assert.equal(fmtDateTimeLong(null, 'Europe/Madrid'), '—');
});
