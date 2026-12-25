import type { DimensionValue } from 'react-native';
import {
  clamp,
  fmtDec,
  fmtInt,
  fmtPercent as fmtPercentBase,
  fmtRelative,
  fmtShortDate,
  fmtTime,
  partsInTz,
} from '../../format';
import { MONTHS_ES, WEEKDAYS_LONG } from '../../theme';
import type {
  SystemHostInfo,
  SystemInfo,
  SystemNetworkInterface,
  SystemServiceItem,
} from '../../types';

/**
 * Pure helpers for the Sistema screen (VM observability).
 * Everything here is deterministic and testable without React Native runtime.
 */

export type SystemTone = 'positive' | 'negative' | 'neutral' | 'amber';

function safeNonNegative(value: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

// --- Uptime -----------------------------------------------------------------------

export interface UptimeParts {
  days: number;
  hours: number;
  minutes: number;
  /** Hero figure: "13 días", "7 h 42 min", "42 min" or "<1 min". */
  primary: string;
  /** Remainder under the day figure ("7 h 42 min"); empty for sub-day uptimes. */
  secondary: string;
  /** Compact exact form: "13 d 7 h 42 min", "5 h 7 min", "<1 min". */
  exact: string;
}

/** Formats an uptime in seconds. Negative/NaN/Infinity values clamp to "<1 min". */
export function formatUptime(totalSeconds: number): UptimeParts {
  const seconds = Math.floor(safeNonNegative(totalSeconds));
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);

  if (seconds < 60) {
    return { days: 0, hours: 0, minutes: 0, primary: '<1 min', secondary: '', exact: '<1 min' };
  }

  if (days === 0) {
    let primary: string;
    if (hours === 0) primary = `${minutes} min`;
    else if (minutes === 0) primary = `${hours} h`;
    else primary = `${hours} h ${minutes} min`;
    return { days, hours, minutes, primary, secondary: '', exact: primary };
  }

  const dayLabel = `${days} ${days === 1 ? 'día' : 'días'}`;
  let secondary: string;
  if (hours > 0 && minutes > 0) secondary = `${hours} h ${minutes} min`;
  else if (hours > 0) secondary = `${hours} h`;
  else if (minutes > 0) secondary = `${minutes} min`;
  else secondary = '0 min';

  const exactBits = [`${days} d`];
  if (hours > 0) exactBits.push(`${hours} h`);
  if (minutes > 0) exactBits.push(`${minutes} min`);

  return {
    days,
    hours,
    minutes,
    primary: dayLabel,
    secondary,
    exact: exactBits.join(' '),
  };
}

// --- Bytes ------------------------------------------------------------------------

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const;

export interface FormatBytesOptions {
  /**
   * Maximum decimals for KB+ units. Defaults to 1 (readable in cards:
   * "42,3 MB", "1,5 KB", "16 GB"). Pass 0 for rounded whole units.
   */
  decimals?: number;
  /** Keep ",0" trailing zeros when true (e.g. "16,0 GB"). Defaults to false. */
  keepTrailingZero?: boolean;
}

function trimDecimals(text: string): string {
  if (!text.includes(',')) return text;
  return text.replace(/,?0+$/, '');
}

/**
 * Formats a byte count in es-ES using 1024-based KB/MB/GB/TB units.
 * Defaults: 1 decimal for KB+ with a trailing ",0" removed ("16 GB", "42,3 MB").
 * Non-finite values render "—"; negative values clamp to "0 B".
 */
export function formatBytes(bytes: number, opts: FormatBytesOptions = {}): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return '—';
  const safe = Math.max(bytes, 0);
  const decimals = clamp(Math.trunc(opts.decimals ?? 1), 0, 4);
  const keepZero = opts.keepTrailingZero ?? false;

  if (safe < 1024) return `${fmtInt(Math.round(safe))} B`;

  let unitIdx = 0;
  let scaled = safe;
  while (scaled >= 1024 && unitIdx < BYTE_UNITS.length - 1) {
    scaled /= 1024;
    unitIdx += 1;
  }
  // Avoid rounding up to "1024 KB" instead of "1 MB".
  if (Number(scaled.toFixed(decimals)) >= 1024 && unitIdx < BYTE_UNITS.length - 1) {
    scaled /= 1024;
    unitIdx += 1;
  }
  const raw = fmtDec(scaled, decimals);
  return `${keepZero ? raw : trimDecimals(raw)} ${BYTE_UNITS[unitIdx]}`;
}

export function formatMemoryPair(usedBytes: number, totalBytes: number): string {
  return `${formatBytes(usedBytes)} de ${formatBytes(totalBytes)}`;
}

// --- Percentages and load ---------------------------------------------------------

/**
 * Formats a 0..1 fraction as a clamped percentage ("18,6 %" / "19 %").
 * Null, undefined and non-finite values render "—".
 */
export function formatPercent(fraction: number | null | undefined, decimals: 0 | 1 = 0): string {
  if (typeof fraction !== 'number' || !Number.isFinite(fraction)) return '—';
  return fmtPercentBase(clamp(fraction, 0, 1), decimals);
}

export function ratioFraction(
  value: number | null | undefined,
  total: number | null | undefined,
): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (typeof total !== 'number' || !Number.isFinite(total) || total <= 0) return null;
  return clamp(value / total, 0, 1);
}

export function ratioPct(
  value: number | null | undefined,
  total: number | null | undefined,
  decimals: 0 | 1 = 0,
): string {
  const fraction = ratioFraction(value, total);
  return fraction === null ? '—' : formatPercent(fraction, decimals);
}

/** Formats the three load averages ("0,42 · 0,38 · 0,31"). */
export function formatLoadAvg(loadAvg: readonly number[] | null | undefined): string {
  if (!Array.isArray(loadAvg) || loadAvg.length === 0) return '—';
  return loadAvg
    .slice(0, 3)
    .map((value) =>
      typeof value === 'number' && Number.isFinite(value) ? fmtDec(Math.max(value, 0), 2) : '—',
    )
    .join(' · ');
}

/** 1-minute load average divided by logical cores, clamped to 0..1; null if unusable. */
export function loadPerCore(
  load1: number | null | undefined,
  cores: number | null | undefined,
): number | null {
  if (typeof load1 !== 'number' || !Number.isFinite(load1)) return null;
  if (typeof cores !== 'number' || !Number.isFinite(cores) || cores <= 0) return null;
  return clamp(load1 / cores, 0, 1);
}

// --- Dates and times --------------------------------------------------------------

function resolveTimeZone(tz?: string | null): string {
  if (typeof tz === 'string' && tz.trim().length > 0) return tz.trim();
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Long es-ES boot date: "miércoles, 23 de diciembre de 2026 · 22:00". */
export function formatBootDate(bootedAt: number, tz?: string): string {
  if (typeof bootedAt !== 'number' || !Number.isFinite(bootedAt)) return '—';
  const zone = resolveTimeZone(tz);
  const p = partsInTz(bootedAt, zone);
  const weekday = WEEKDAYS_LONG[p.weekday].toLowerCase();
  const month = MONTHS_ES[p.month - 1];
  return `${weekday}, ${p.day} de ${month} de ${p.year} · ${fmtTime(bootedAt, zone)}`;
}

/** Short generation timestamp: "23 dic · 22:40". */
export function formatGeneratedAt(ts: number, tz?: string): string {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return '—';
  const zone = resolveTimeZone(tz);
  return `${fmtShortDate(ts, zone)} · ${fmtTime(ts, zone)}`;
}

// --- Ports ------------------------------------------------------------------------

/** Keeps finite integer ports in 1..65535, unique and ascending. */
export function normalizePorts(ports: readonly number[] | null | undefined): number[] {
  if (!Array.isArray(ports)) return [];
  const seen = new Set<number>();
  for (const raw of ports) {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    const port = Math.trunc(raw);
    if (port <= 0 || port > 65_535) continue;
    seen.add(port);
  }
  return Array.from(seen).sort((a, b) => a - b);
}

/** "22, 443 y 8787"; empty input reads "Sin puertos a la escucha". */
export function formatPorts(ports: readonly number[] | null | undefined): string {
  const list = normalizePorts(ports);
  if (list.length === 0) return 'Sin puertos a la escucha';
  if (list.length === 1) return String(list[0]);
  if (list.length === 2) return `${list[0]} y ${list[1]}`;
  return `${list.slice(0, -1).join(', ')} y ${list[list.length - 1]}`;
}

// --- Services ---------------------------------------------------------------------

export function serviceTone(
  item: Pick<SystemServiceItem, 'active' | 'sub'> | null | undefined,
): SystemTone {
  const active = (item?.active ?? '').toLowerCase().trim();
  const sub = (item?.sub ?? '').toLowerCase().trim();
  if (active === 'failed' || sub === 'failed') return 'negative';
  if (
    active === 'activating' ||
    active === 'deactivating' ||
    active === 'reloading' ||
    sub === 'activating' ||
    sub === 'deactivating' ||
    sub === 'reloading' ||
    sub === 'auto-restart'
  ) {
    return 'amber';
  }
  if (active === 'active' || sub === 'running') return 'positive';
  return 'neutral';
}

export function serviceLabel(
  item: Pick<SystemServiceItem, 'active' | 'sub'> | null | undefined,
): string {
  const active = (item?.active ?? '').toLowerCase().trim();
  const sub = (item?.sub ?? '').toLowerCase().trim();
  if (!active && !sub) return 'sin estado';
  if (active === 'failed' || sub === 'failed') return 'fallido';
  if (active === 'activating') return 'activando';
  if (active === 'deactivating') return 'desactivando';
  if (active === 'reloading') return 'recargando';
  if (active === 'active') return sub ? `activo · ${sub}` : 'activo';
  if (active === 'inactive' || active === 'dead') return 'inactivo';
  if (active) return sub && sub !== active ? `${active} · ${sub}` : active;
  return sub;
}

// --- Semantic tones ---------------------------------------------------------------

/** CPU / memory pressure: >85 % critical, >60 % warning, rest positive. */
export function usageTone(fraction: number | null | undefined): SystemTone {
  if (typeof fraction !== 'number' || !Number.isFinite(fraction)) return 'neutral';
  const f = clamp(fraction, 0, 1);
  if (f > 0.85) return 'negative';
  if (f > 0.6) return 'amber';
  return 'positive';
}

/** Disk usage: >90 % critical, >75 % warning, rest positive. */
export function storageTone(fraction: number | null | undefined): SystemTone {
  if (typeof fraction !== 'number' || !Number.isFinite(fraction)) return 'neutral';
  const f = clamp(fraction, 0, 1);
  if (f > 0.9) return 'negative';
  if (f > 0.75) return 'amber';
  return 'positive';
}

// --- Host, network and bridge helpers ---------------------------------------------

export function hardwareLabel(
  host: Pick<SystemHostInfo, 'hardwareVendor' | 'hardwareModel'> | null | undefined,
): string | null {
  if (!host) return null;
  const vendor = host.hardwareVendor?.trim() ?? '';
  const model = host.hardwareModel?.trim() ?? '';
  if (vendor && model) {
    return model.toLowerCase().includes(vendor.toLowerCase()) ? model : `${vendor} · ${model}`;
  }
  return model || vendor || null;
}

/** Compact identity line: "t3-vm · Ubuntu 24.04.1 LTS · 6.8.0-45-generic · x64". */
export function hostSummary(
  host: Pick<SystemHostInfo, 'hostname' | 'distro' | 'platform' | 'kernel' | 'arch'> | null | undefined,
): string {
  if (!host) return '—';
  const bits = [host.hostname, host.distro?.trim() || host.platform, host.kernel, host.arch].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0,
  );
  return bits.length > 0 ? bits.join(' · ') : '—';
}

export function subtitleForSystem(
  info: SystemInfo | null | undefined,
  isDemo: boolean,
  serverUrl: string,
): string {
  if (!info) {
    if (isDemo) return 'Datos de ejemplo';
    const server = serverUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
    return server || 'Bridge local';
  }
  const distro = info.host.distro?.trim() || info.host.platform;
  const base = [info.host.hostname, distro]
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
    .join(' · ');
  return isDemo ? `Datos de ejemplo · ${base || 'VM local'}` : base || 'Host local';
}

/** Header subtitle driven by load state, demo mode and stale-data errors. */
export function buildSystemSubtitle({
  isDemo,
  updatedAt,
  now,
  error,
}: {
  isDemo: boolean;
  updatedAt: number | null;
  now: number;
  error?: string;
}): string {
  const loaded = typeof updatedAt === 'number' && Number.isFinite(updatedAt);
  if (!loaded) {
    return error ? 'Sin datos del servidor' : 'Cargando estado del servidor…';
  }
  if (isDemo) return 'Datos de ejemplo · VM local';
  if (error) return 'Últimos datos disponibles · sin conexión';
  const safeNow = typeof now === 'number' && Number.isFinite(now) ? now : updatedAt;
  const relative = fmtRelative(updatedAt, safeNow);
  return relative === 'ahora' ? 'VM local · en vivo' : `VM local · ${relative}`;
}

export interface InterfaceStateInfo {
  label: string;
  tone: SystemTone;
}

export function interfaceState(state: string | null | undefined): InterfaceStateInfo {
  const value = (state ?? '').toLowerCase().trim();
  if (value === 'up') return { label: 'Activa', tone: 'positive' };
  if (value === 'down' || value === 'lowerlayerdown' || value === 'notpresent') {
    return { label: 'Inactiva', tone: 'neutral' };
  }
  if (value === 'dormant' || value === 'testing') return { label: 'En espera', tone: 'amber' };
  if (!value) return { label: 'Sin estado', tone: 'neutral' };
  return { label: 'Desconocido', tone: 'neutral' };
}

/** "eth0 · 2.28.38.64" (addresses joined with commas when several). */
export function interfaceLabel(
  iface: Pick<SystemNetworkInterface, 'name' | 'addresses'> | null | undefined,
): string {
  if (!iface) return 'Interfaz';
  const name = iface.name?.trim() || 'Interfaz';
  const addresses = Array.isArray(iface.addresses)
    ? iface.addresses
        .filter((address): address is string => typeof address === 'string')
        .map((address) => address.trim())
        .filter(Boolean)
    : [];
  return addresses.length > 0 ? `${name} · ${addresses.join(', ')}` : name;
}

export function formatFrequency(mhz: number | null | undefined): string {
  if (typeof mhz !== 'number' || !Number.isFinite(mhz) || mhz <= 0) return '—';
  if (mhz >= 1000) {
    const raw = fmtDec(mhz / 1000, 2);
    return `${trimDecimals(raw)} GHz`;
  }
  return `${fmtInt(Math.round(mhz))} MHz`;
}

export function formatTemperature(celsius: number | null | undefined): string {
  if (typeof celsius !== 'number' || !Number.isFinite(celsius)) return '—';
  return `${trimDecimals(fmtDec(celsius, 1))} °C`;
}

/** Clamped percentage width for local bar fills ("33.3%"). */
export function pctWidth(fraction: number | null | undefined): DimensionValue {
  const safe =
    typeof fraction === 'number' && Number.isFinite(fraction) ? clamp(fraction, 0, 1) : 0;
  return `${Math.round(safe * 1000) / 10}%` as DimensionValue;
}
