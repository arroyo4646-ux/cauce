import type { RangeKey, SessionDetail, Snapshot, SystemInfo } from '../types';
import todayJson from '../../assets/demo/demo-today.json';
import sevenJson from '../../assets/demo/demo-7d.json';
import thirtyJson from '../../assets/demo/demo-30d.json';
import allJson from '../../assets/demo/demo-all.json';
import detailsJson from '../../assets/demo/demo-session-details.json';

const DEMO_SNAPSHOTS: Record<RangeKey, Snapshot> = {
  today: todayJson as unknown as Snapshot,
  '7d': sevenJson as unknown as Snapshot,
  '30d': thirtyJson as unknown as Snapshot,
  all: allJson as unknown as Snapshot,
};

const DEMO_DETAILS = detailsJson as unknown as Record<string, SessionDetail>;

export function getDemoSnapshot(range: RangeKey): Snapshot {
  return DEMO_SNAPSHOTS[range];
}

export function getDemoDetail(id: string): SessionDetail | null {
  return DEMO_DETAILS[id] ?? null;
}

export function getDemoDetails(): Record<string, SessionDetail> {
  return DEMO_DETAILS;
}

export const DEMO_IDS = Object.keys(DEMO_DETAILS);

const DEMO_SYSTEM_GENERATED_AT = Date.UTC(2026, 11, 25, 12, 0, 0);
const DEMO_SYSTEM_UPTIME_SECONDS = 13 * 86_400 + 7 * 3_600 + 42 * 60;

/** Demo VM payload matching `GET /api/system` for the "Datos de ejemplo" mode. */
export function getDemoSystemInfo(): SystemInfo {
  return {
    schemaVersion: 1,
    generatedAt: DEMO_SYSTEM_GENERATED_AT,
    source: { kind: 'system', label: 'VM local', privacy: 'local' },
    host: {
      hostname: 't3-vm-demo',
      platform: 'linux',
      distro: 'Ubuntu 24.04.1 LTS',
      kernel: '6.8.0-45-generic',
      arch: 'x64',
      hardwareVendor: 'QEMU',
      hardwareModel: 'Standard PC (Q35 + ICH9, 2009)',
      timezone: 'Europe/Madrid',
      rebootRequired: false,
    },
    uptime: {
      seconds: DEMO_SYSTEM_UPTIME_SECONDS,
      bootedAt: DEMO_SYSTEM_GENERATED_AT - DEMO_SYSTEM_UPTIME_SECONDS * 1000,
    },
    cpu: {
      available: true,
      model: 'AMD EPYC 7763 64-Core Processor',
      cores: 4,
      speedMHz: 2445,
      usage: 0.186,
      perCore: [0.12, 0.21, 0.16, 0.25],
      loadAverage: [0.42, 0.38, 0.31],
      temperatureC: 43.5,
    },
    memory: {
      available: true,
      totalBytes: 17_179_869_184,
      usedBytes: 6_871_947_674,
      availableBytes: 10_307_921_510,
      freeBytes: 3_221_225_472,
      buffersBytes: 134_217_728,
      cachedBytes: 5_368_709_120,
      swapTotalBytes: 2_147_483_648,
      swapUsedBytes: 0,
      usedPct: 0.4,
      swapUsedPct: 0,
    },
    storage: {
      available: true,
      items: [
        {
          mount: '/',
          device: '/dev/sda1',
          filesystem: 'ext4',
          totalBytes: 68_719_476_736,
          usedBytes: 27_105_837_056,
          availableBytes: 38_405_406_720,
          usedPct: 0.39,
        },
      ],
    },
    network: {
      available: true,
      interfaces: [
        {
          name: 'eth0',
          addresses: ['2.28.38.64'],
          state: 'up',
          rxBytes: 1_204_889_331,
          txBytes: 3_482_119_204,
        },
        {
          name: 'tailscale0',
          addresses: ['100.103.195.33'],
          state: 'unknown',
          rxBytes: 512_004_119,
          txBytes: 483_212_442,
        },
      ],
      listeningPorts: [22, 443, 8787],
    },
    services: {
      available: true,
      running: 9,
      failed: 0,
      items: [
        { name: 'cauce-bridge.service', active: 'active', sub: 'running' },
        { name: 'cron.service', active: 'active', sub: 'running' },
        { name: 'ssh.service', active: 'active', sub: 'running' },
        { name: 'systemd-journald.service', active: 'active', sub: 'running' },
        { name: 'tailscaled.service', active: 'active', sub: 'running' },
      ],
    },
    processes: {
      available: true,
      total: 142,
      top: [
        { pid: 4821, name: 'node', rssBytes: 46_137_344 },
        { pid: 1024, name: 'tailscaled', rssBytes: 31_457_280 },
        { pid: 892, name: 'systemd-journald', rssBytes: 24_117_248 },
        { pid: 640, name: 'sshd', rssBytes: 12_582_912 },
        { pid: 318, name: 'systemd', rssBytes: 10_485_760 },
      ],
    },
    bridge: {
      pid: 4821,
      version: '1.0.0',
      nodeVersion: 'v22.24.0',
      uptimeSeconds: 18_420,
      rssBytes: 46_137_344,
      tokenProtected: true,
    },
  };
}
