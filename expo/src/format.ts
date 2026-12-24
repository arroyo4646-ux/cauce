import { MONTHS_ES, WEEKDAYS_LONG } from './theme';
import type { RangeKey, Snapshot } from './types';

const ES = 'es-ES';
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function fmtDec(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(ES, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function fmtInt(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(ES, { maximumFractionDigits: 0 }).format(Math.round(value));
}

export function fmtTokens(value: number, compact = true): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);
  if (!compact) return `${sign}${fmtInt(abs)}`;
  // Promote before formatting when rounding would produce "1000 mil" / "1000,0 M" / "1000,0 B".
  if (abs >= 999_950_000) {
    const scaled = abs / 1_000_000_000;
    return `${sign}${fmtDec(scaled, scaled >= 100 ? 1 : 2)} B`;
  }
  if (abs >= 999_500) {
    const scaled = abs / 1_000_000;
    return `${sign}${fmtDec(scaled, 1)} M`;
  }
  if (abs >= 1_000) {
    const scaled = abs / 1_000;
    return `${sign}${fmtDec(scaled, scaled >= 100 ? 0 : 1)} mil`;
  }
  return `${sign}${fmtInt(abs)}`;
}

export function fmtPercent(fraction: number, decimals = 1): string {
  if (!Number.isFinite(fraction)) return '—';
  return `${fmtDec(fraction * 100, decimals)} %`;
}

export function fmtCurrency(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);
  try {
    return `${sign}$${new Intl.NumberFormat(ES, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(abs)}`;
  } catch {
    return `${sign}$${abs.toFixed(2)}`;
  }
}

export function fmtSignedPercent(delta: number | null | undefined): string {
  if (delta === null || delta === undefined || !Number.isFinite(delta)) return '—';
  const pct = delta * 100;
  if (Math.abs(pct) < 0.05) return '0,0 %';
  const sign = pct > 0 ? '+' : '−';
  return `${sign}${fmtDec(Math.abs(pct), 1)} %`;
}

export function fmtDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${fmtInt(ms)} ms`;
  if (ms < 60_000) return `${fmtDec(ms / 1000, 1)} s`;
  const totalSec = Math.round(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  return seconds > 0 ? `${minutes} min ${seconds} s` : `${minutes} min`;
}

export function fmtSpeed(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${fmtDec(value, 1)} tok/s`;
}

export function fmtMinutes(minutes: number): string {
  if (!Number.isFinite(minutes)) return '—';
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

export function fmtLeverage(value: number): string {
  return `${fmtDec(value, 1)}×`;
}

// --- Timezone-aware date helpers -------------------------------------------------

interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = Monday .. 6 = Sunday
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(tz: string): Intl.DateTimeFormat {
  let f = partsFormatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatters.set(tz, f);
  }
  return f;
}

export function partsInTz(ms: number, tz: string): Parts {
  let safeTz = tz || 'UTC';
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = partsFormatter(safeTz).formatToParts(new Date(ms));
  } catch {
    safeTz = 'UTC';
    parts = partsFormatter(safeTz).formatToParts(new Date(ms));
  }
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  for (const p of parts) {
    if (p.type === 'year') year = Number(p.value);
    else if (p.type === 'month') month = Number(p.value);
    else if (p.type === 'day') day = Number(p.value);
    else if (p.type === 'hour') hour = Number(p.value);
    else if (p.type === 'minute') minute = Number(p.value);
  }
  if (hour === 24) hour = 0;
  const weekday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
  return { year, month, day, hour, minute, weekday };
}

export function dateKey(ms: number, tz: string): string {
  const p = partsInTz(ms, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function two(n: number): string {
  return String(n).padStart(2, '0');
}

export function fmtTime(ms: number, tz: string): string {
  const p = partsInTz(ms, tz);
  return `${two(p.hour)}:${two(p.minute)}`;
}

export function fmtShortDate(ms: number, tz: string): string {
  const p = partsInTz(ms, tz);
  return `${p.day} ${MONTHS_SHORT[p.month - 1]}`;
}

export function fmtDayMonth(ms: number, tz: string): string {
  return fmtShortDate(ms, tz);
}

export function fmtWeekdayLong(ms: number, tz: string): string {
  const p = partsInTz(ms, tz);
  return WEEKDAYS_LONG[p.weekday];
}

export function fmtDateCaption(ms: number, tz: string): string {
  const p = partsInTz(ms, tz);
  return `${WEEKDAYS_LONG[p.weekday].toLowerCase()}, ${p.day} ${MONTHS_SHORT[p.month - 1]}`;
}

export function fmtMonthYear(ms: number, tz: string): string {
  const p = partsInTz(ms, tz);
  return `${MONTHS_ES[p.month - 1]} de ${p.year}`;
}

export function fmtDayAndTime(ms: number, tz: string, now: number): string {
  const p = partsInTz(ms, tz);
  const nowP = partsInTz(now, tz);
  // Calendar-day difference in the target zone: safe across 23 h / 25 h DST days.
  const dayNumber = (q: typeof p) => Math.round(Date.UTC(q.year, q.month - 1, q.day) / 86_400_000);
  const diffDays = dayNumber(nowP) - dayNumber(p);
  if (diffDays === 0) return `Hoy · ${fmtTime(ms, tz)}`;
  if (diffDays === 1) return `Ayer · ${fmtTime(ms, tz)}`;
  if (diffDays >= 2 && diffDays < 7) {
    return `${WEEKDAYS_LONG[p.weekday]} · ${fmtTime(ms, tz)}`;
  }
  return `${fmtShortDate(ms, tz)} · ${fmtTime(ms, tz)}`;
}

export function fmtRelative(ms: number, now: number, tz?: string): string {
  const diff = now - ms;
  if (!Number.isFinite(diff)) return '—';
  if (diff < 60_000) return 'ahora';
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `hace ${days} d`;
  return tz ? fmtShortDate(ms, tz) : `hace ${days} d`;
}

export function hourLabel(hour: number): string {
  return `${two(((hour % 24) + 24) % 24)}:00`;
}

export function rangeChipLabels(): { key: RangeKey; label: string }[] {
  return [
    { key: 'today', label: 'Hoy' },
    { key: '7d', label: '7 días' },
    { key: '30d', label: '30 días' },
    { key: 'all', label: 'Todo' },
  ];
}

export function rangeDateCaption(snapshot: Snapshot): string {
  const { key } = snapshot.range;
  const tz = snapshot.range.timezone;
  if (key === 'today') return `Hoy · ${fmtDateCaption(snapshot.generatedAt, tz)}`;
  if (key === '7d') return `7 días · ${fmtShortDate(snapshot.range.from, tz)}–${fmtShortDate(snapshot.generatedAt, tz)}`;
  if (key === '30d') return `30 días · ${fmtShortDate(snapshot.range.from, tz)}–${fmtShortDate(snapshot.generatedAt, tz)}`;
  return `Todo · ${fmtShortDate(snapshot.range.from, tz)}–${fmtShortDate(snapshot.generatedAt, tz)}`;
}

export function rangeHeaderLabel(key: RangeKey): string {
  switch (key) {
    case 'today':
      return 'Hoy';
    case '7d':
      return '7 días';
    case '30d':
      return '30 días';
    default:
      return 'Todo';
  }
}

// --- Monthly budget ---------------------------------------------------------------

export interface MonthBudget {
  monthLabel: string;
  shortMonth: string;
  year: number;
  month: number;
  mtd: number;
  goal: number;
  pct: number; // 0..1+ (may exceed 1)
  projection: number;
  pacePct: number; // (projection - goal) / goal
  remaining: number;
  elapsedDays: number;
  daysInMonth: number;
  dayOfMonth: number;
}

export function computeMonthBudget(snapshotAll: Snapshot | null | undefined, goalMillions: number): MonthBudget | null {
  if (!snapshotAll) return null;
  const tz = snapshotAll.range.timezone;
  const nowP = partsInTz(snapshotAll.generatedAt, tz);
  const safeGoalMillions = Number.isFinite(goalMillions) ? Math.max(goalMillions, 1) : 1;
  const goal = safeGoalMillions * 1_000_000;
  let mtd = 0;
  for (const point of snapshotAll.series.points) {
    const p = partsInTz(point.t, tz);
    if (p.year === nowP.year && p.month === nowP.month) mtd += point.totalTokens;
  }
  const daysInMonth = new Date(Date.UTC(nowP.year, nowP.month, 0)).getUTCDate();
  const dayOfMonth = clamp(nowP.day, 1, daysInMonth);
  // Include the fraction of the current day in the elapsed-days projection.
  const elapsedDays = clamp(dayOfMonth - 1 + (nowP.hour * 60 + nowP.minute) / 1440, 0.25, daysInMonth);
  const projection = (mtd / elapsedDays) * daysInMonth;
  return {
    monthLabel: `Marea de ${MONTHS_ES[nowP.month - 1]}`,
    shortMonth: MONTHS_ES[nowP.month - 1],
    year: nowP.year,
    month: nowP.month,
    mtd,
    goal,
    pct: mtd / goal,
    projection,
    pacePct: (projection - goal) / goal,
    remaining: Math.max(goal - mtd, 0),
    elapsedDays,
    daysInMonth,
    dayOfMonth,
  };
}

export function weekdayLabel(weekday: number | null | undefined): string {
  if (weekday === null || weekday === undefined) return '—';
  return WEEKDAYS_LONG[((weekday % 7) + 7) % 7];
}

export function modelDisplayMeta(model: { providerID: string; variant?: string | null; isFree?: boolean }): string {
  const parts = [model.providerID];
  if (model.variant) parts.push(model.variant);
  if (model.isFree) parts.push('gratis');
  return parts.join(' · ');
}

export function compactRangeLabel(range: RangeKey, snapshot?: Snapshot): string {
  if (range === 'today') return 'Hoy';
  if (range === '7d') return '7 días';
  if (range === '30d') return '30 días';
  return 'Todo';
}
