// Cauce — pure helpers for the Sistema screen (GET /api/system, schemaVersion 1).

import { fmtInt, fmtDec } from './format.js';

export const SYSTEM_INVALID_ERROR = 'El bridge no devolvió datos del sistema válidos.';

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Minimal structural guard for `GET /api/system` (schemaVersion 1). */
export function isSystemPayload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (value.schemaVersion !== 1) return false;
  if (!isFiniteNumber(value.generatedAt)) return false;
  if (!value.host || typeof value.host !== 'object' || typeof value.host.hostname !== 'string') return false;
  if (!value.uptime || typeof value.uptime !== 'object' || !isFiniteNumber(value.uptime.seconds)) return false;
  if (
    !value.cpu ||
    typeof value.cpu !== 'object' ||
    typeof value.cpu.available !== 'boolean' ||
    !Array.isArray(value.cpu.perCore) ||
    !Array.isArray(value.cpu.loadAverage)
  ) {
    return false;
  }
  if (!value.memory || typeof value.memory !== 'object' || typeof value.memory.available !== 'boolean') return false;
  if (!value.storage || typeof value.storage !== 'object' || !Array.isArray(value.storage.items)) return false;
  if (
    !value.network ||
    typeof value.network !== 'object' ||
    !Array.isArray(value.network.interfaces) ||
    !Array.isArray(value.network.listeningPorts)
  ) {
    return false;
  }
  if (
    !value.services ||
    typeof value.services !== 'object' ||
    typeof value.services.available !== 'boolean' ||
    !Array.isArray(value.services.items)
  ) {
    return false;
  }
  if (
    !value.processes ||
    typeof value.processes !== 'object' ||
    typeof value.processes.available !== 'boolean' ||
    !Array.isArray(value.processes.top)
  ) {
    return false;
  }
  if (
    !value.bridge ||
    typeof value.bridge !== 'object' ||
    !isFiniteNumber(value.bridge.pid) ||
    typeof value.bridge.version !== 'string'
  ) {
    return false;
  }
  return true;
}

function trimDecimals(text) {
  if (!text.includes(',')) return text;
  return text.replace(/0+$/, '').replace(/,$/, '');
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

/** es-ES byte size with decimal (1000-based) units: 16777216000 -> "16,8 GB". */
export function fmtBytes(bytes, digits = 1) {
  if (bytes == null || !Number.isFinite(Number(bytes))) return '—';
  const num = Number(bytes);
  const sign = num < 0 ? '−' : '';
  let value = Math.abs(num);
  if (value < 1000) return `${sign}${fmtInt(Math.round(value))} B`;
  let unit = 0;
  while (value >= 1000 && unit < BYTE_UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  if (Number(value.toFixed(digits)) >= 1000 && unit < BYTE_UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const text = trimDecimals(fmtDec(value, digits));
  return `${sign}${text} ${BYTE_UNITS[unit]}`;
}

/** CPU clock: 2445 -> "2,45 GHz", 800 -> "800 MHz". */
export function fmtSpeedMHz(mhz) {
  if (mhz == null || !Number.isFinite(Number(mhz))) return '—';
  const value = Number(mhz);
  if (value >= 1000) {
    const ghz = Math.round(value / 10) / 100;
    return `${trimDecimals(fmtDec(ghz, 2))} GHz`;
  }
  return `${fmtInt(value)} MHz`;
}

export function uptimeParts(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  return {
    total,
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/** Hero uptime: { big: '13', unit: 'días', detail: '7 h 42 min' }. */
export function fmtUptime(seconds) {
  const { days, hours, minutes, seconds: secs, total } = uptimeParts(seconds);
  if (!Number.isFinite(Number(seconds)) || seconds == null) {
    return { big: '—', unit: '', detail: '' };
  }
  if (days >= 1) {
    return {
      big: fmtInt(days),
      unit: days === 1 ? 'día' : 'días',
      detail: `${fmtInt(hours)} h ${fmtInt(minutes)} min`,
    };
  }
  if (hours >= 1) {
    return { big: fmtInt(hours), unit: 'h', detail: `${fmtInt(minutes)} min` };
  }
  if (minutes >= 1) {
    return { big: fmtInt(minutes), unit: 'min', detail: `${fmtInt(secs)} s` };
  }
  return { big: fmtInt(total), unit: 's', detail: '' };
}

/** Compact uptime for the bridge panel: 18420 -> "5 h 7 min". */
export function fmtUptimeCompact(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return '—';
  const { days, hours, minutes, seconds: secs } = uptimeParts(seconds);
  if (days >= 1) return hours > 0 ? `${fmtInt(days)} d ${fmtInt(hours)} h` : `${fmtInt(days)} d`;
  if (hours >= 1) return minutes > 0 ? `${fmtInt(hours)} h ${fmtInt(minutes)} min` : `${fmtInt(hours)} h`;
  if (minutes >= 1) return `${fmtInt(minutes)} min`;
  return `${fmtInt(secs)} s`;
}

function capitalize(text) {
  const value = String(text || '');
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** systemd unit state -> Spanish label + tone. */
export function serviceState(active, sub) {
  const a = String(active || '').toLowerCase();
  const s = String(sub || '').toLowerCase();
  if (a === 'failed' || s === 'failed') return { label: 'Fallido', tone: 'danger' };
  if (a === 'active') return { label: 'Activo', tone: 'ok' };
  if (a === 'activating') return { label: 'Iniciando', tone: 'warn' };
  if (a === 'deactivating') return { label: 'Deteniendo', tone: 'warn' };
  if (a === 'inactive') return { label: 'Inactivo', tone: 'muted' };
  if (!a) return { label: 'Desconocido', tone: 'muted' };
  return { label: capitalize(a), tone: 'muted' };
}

/** Network interface state -> Spanish label + tone. */
export function interfaceState(state) {
  const value = String(state || '').toLowerCase();
  if (value === 'up') return { label: 'Activa', tone: 'ok' };
  if (value === 'down') return { label: 'Caída', tone: 'danger' };
  if (!value || value === 'unknown') return { label: 'Sin estado', tone: 'muted' };
  return { label: capitalize(value), tone: 'muted' };
}

/** Failed units first, then by name (es collation). */
export function sortServices(items) {
  const list = Array.isArray(items) ? items.filter((item) => item && typeof item === 'object') : [];
  return list.slice().sort((a, b) => {
    const aFailed = serviceState(a.active, a.sub).tone === 'danger';
    const bFailed = serviceState(b.active, b.sub).tone === 'danger';
    if (aFailed !== bFailed) return aFailed ? -1 : 1;
    return String(a.name || '').localeCompare(String(b.name || ''), 'es', { sensitivity: 'base' });
  });
}

/** Top processes by RSS, descending. */
export function topProcesses(items, limit = 5) {
  const list = Array.isArray(items) ? items.filter((item) => item && typeof item === 'object') : [];
  return list
    .slice()
    .sort((a, b) => (Number(b.rssBytes) || 0) - (Number(a.rssBytes) || 0))
    .slice(0, Math.max(0, limit));
}

/** Usage threshold tone: '', 'warn' or 'danger'. */
export function usageTone(fraction) {
  if (fraction == null || !Number.isFinite(Number(fraction))) return '';
  const value = Number(fraction);
  if (value >= 0.85) return 'danger';
  if (value >= 0.7) return 'warn';
  return '';
}
