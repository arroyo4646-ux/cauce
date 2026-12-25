// Cauce — es-ES formatting helpers (manual grouping so every browser agrees).

const MINUS = '−';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function groupInt(str) {
  return str.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function fmtInt(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  const num = Math.round(Number(n));
  const sign = num < 0 ? MINUS : '';
  return sign + groupInt(String(Math.abs(num)));
}

export function fmtDec(n, digits = 1) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  let value = Number(n);
  if (Math.abs(value) < 0.5 * 10 ** -digits) value = 0;
  const sign = value < 0 ? MINUS : '';
  const fixed = Math.abs(value).toFixed(digits);
  const [intPart, fracPart] = fixed.split('.');
  const grouped = groupInt(intPart);
  return sign + grouped + (fracPart != null ? `,${fracPart}` : '');
}

export function fmtPct(fraction, digits = 1) {
  if (fraction == null || !Number.isFinite(Number(fraction))) return '—';
  let fixed = (Number(fraction) * 100).toFixed(digits);
  if (digits > 0 && fixed.includes('.')) {
    fixed = fixed.replace(/\.?0+$/, '');
  }
  return `${fixed.replace('.', ',')} %`;
}

export function fmtTokens(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  const num = Number(n);
  const abs = Math.abs(num);
  const sign = num < 0 ? MINUS : '';
  if (abs >= 1e9) return `${sign}${fmtDec(abs / 1e9, abs >= 1e11 ? 0 : 2)} B`;
  if (abs >= 1e8) return `${sign}${fmtDec(abs / 1e6, 0)} M`;
  if (abs >= 1e6) return `${sign}${fmtDec(abs / 1e6, 1)} M`;
  if (abs >= 1e5) return `${sign}${fmtDec(abs / 1e3, 0)} mil`;
  if (abs >= 1e4) return `${sign}${fmtDec(abs / 1e3, 1)} mil`;
  return `${sign}${fmtInt(abs)}`;
}

export function fmtMoney(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  const num = Number(n);
  return `${num < 0 ? MINUS : ''}$${fmtDec(Math.abs(num), 2)}`;
}

export function fmtMs(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  if (n >= 1000) return `${fmtDec(n / 1000, 2)} s`;
  return `${fmtInt(n)} ms`;
}

export function fmtDuration(ms) {
  if (ms == null || !Number.isFinite(Number(ms))) return '—';
  if (ms < 1000) return `${fmtInt(ms)} ms`;
  if (ms < 60000) return `${fmtDec(ms / 1000, 1)} s`;
  const min = Math.floor(ms / 60000);
  const rest = Math.round((ms - min * 60000) / 1000);
  return rest ? `${min} min ${rest} s` : `${min} min`;
}

export function fmtSpeed(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  return `${fmtDec(n, 1)} tok/s`;
}

export function fmtLeverage(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  return `${fmtDec(n, 1)}×`;
}

export function fmtSignedPct(delta, digits = 1) {
  if (delta == null || !Number.isFinite(Number(delta))) return '—';
  const value = Number(delta) * 100;
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return '0 %';
  return `${value > 0 ? '+' : MINUS}${fmtDec(Math.abs(value), digits)} %`;
}

export function deltaTone(key, delta) {
  if (delta == null) return 'muted';
  const up = delta > 0;
  switch (key) {
    case 'cost':
    case 'medianFirstTokenMs':
    case 'medianStepDurationMs':
      return up ? 'bad' : 'good';
    case 'cacheHitRate':
      return up ? 'good' : 'bad';
    case 'totalTokens':
    case 'sessions':
    case 'prompts':
    case 'outputTokens':
      return up ? 'good' : 'neutral';
    case 'reasoningShare':
      return up ? 'warn' : 'neutral';
    default:
      return 'neutral';
  }
}

export function fmtBusy(minutes) {
  if (minutes == null || !Number.isFinite(Number(minutes))) return '—';
  const total = Math.max(0, Number(minutes));
  if (total < 60) return `${Math.round(total)} min`;
  const h = Math.floor(total / 60);
  const m = Math.round(total - h * 60);
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function fmtRelative(ms, ref) {
  if (ms == null || ref == null) return '—';
  const diff = Math.max(0, ref - ms);
  if (diff < 45000) return 'ahora mismo';
  const min = Math.round(diff / 60000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  const hours = Math.floor(diff / 3600000);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(diff / 86400000);
  if (days === 1) return 'ayer';
  if (days < 30) return `hace ${days} días`;
  const months = Math.floor(days / 30);
  if (months < 12) return `hace ${months} ${months === 1 ? 'mes' : 'meses'}`;
  const years = Math.floor(days / 365);
  return `hace ${years} ${years === 1 ? 'año' : 'años'}`;
}

export const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const WEEKDAYS_LONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function tzParts(ms, tz) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz || 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const out = {};
  for (const part of fmt.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') out[part.type] = part.value;
  }
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour) % 24,
    minute: Number(out.minute),
  };
}

export function weekdayIndex(ms, tz) {
  const p = tzParts(ms, tz);
  const utc = Date.UTC(p.year, p.month - 1, p.day);
  return (new Date(utc).getUTCDay() + 6) % 7;
}

export function dateKey(ms, tz) {
  const p = tzParts(ms, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function monthKey(ms, tz) {
  const p = tzParts(ms, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}`;
}

export function dayOfMonth(ms, tz) {
  return tzParts(ms, tz).day;
}

export function daysInMonth(ms, tz) {
  const p = tzParts(ms, tz);
  return new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
}

export function daysBetweenKeys(a, b) {
  // a, b = YYYY-MM-DD ; returns b - a in calendar days
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

export function fmtTime(ms, tz) {
  if (ms == null) return '—';
  const p = tzParts(ms, tz);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

export function fmtDayMonth(ms, tz) {
  if (ms == null) return '—';
  const p = tzParts(ms, tz);
  return `${p.day} ${MONTHS_SHORT[p.month - 1]}`;
}

export function fmtDateLong(ms, tz) {
  if (ms == null) return '—';
  const p = tzParts(ms, tz);
  return `${WEEKDAYS_LONG[weekdayIndex(ms, tz)]}, ${p.day} ${MONTHS_SHORT[p.month - 1]}`;
}

export function fmtDateTimeLong(ms, tz) {
  if (ms == null) return '—';
  const p = tzParts(ms, tz);
  return `${WEEKDAYS_LONG[weekdayIndex(ms, tz)]}, ${p.day} ${MONTHS_SHORT[p.month - 1]} ${p.year} · ${fmtTime(ms, tz)}`;
}

export function fmtDateTime(ms, tz) {
  if (ms == null) return '—';
  return `${fmtDayMonth(ms, tz)} · ${fmtTime(ms, tz)}`;
}

export function fmtMonthName(ms, tz) {
  if (ms == null) return '—';
  const p = tzParts(ms, tz);
  return MONTHS_LONG[p.month - 1];
}

export function fmtRangeSpan(from, to, tz) {
  if (from == null || to == null) return '';
  const a = tzParts(from, tz);
  const b = tzParts(to, tz);
  if (a.year === b.year && a.month === b.month && a.day === b.day) {
    return `${b.day} ${MONTHS_SHORT[b.month - 1]}`;
  }
  if (a.year === b.year && a.month === b.month) {
    return `${a.day}–${b.day} ${MONTHS_SHORT[b.month - 1]}`;
  }
  if (a.year === b.year) {
    return `${a.day} ${MONTHS_SHORT[a.month - 1]}–${b.day} ${MONTHS_SHORT[b.month - 1]}`;
  }
  return `${a.day} ${MONTHS_SHORT[a.month - 1]} ${a.year}–${b.day} ${MONTHS_SHORT[b.month - 1]} ${b.year}`;
}

export function fmtCount(n, singular, plural) {
  if (n == null) return '—';
  return `${fmtInt(n)} ${n === 1 ? singular : plural}`;
}

export function finishLabel(finish) {
  switch (finish) {
    case 'tool-calls':
      return 'Herramientas';
    case 'stop':
      return 'Fin';
    case 'error':
      return 'Error';
    case 'length':
      return 'Límite de contexto';
    case 'content-filter':
      return 'Filtro de contenido';
    default:
      return 'Sin dato';
  }
}

export function statusLabel(status) {
  switch (status) {
    case 'active':
      return 'En curso';
    case 'completed':
      return 'Completada';
    case 'failed':
      return 'Fallida';
    case 'interrupted':
      return 'Interrumpida';
    default:
      return 'Completada';
  }
}

export function providerCaption(model) {
  if (!model) return '';
  const provider = model.providerID || '';
  const variant = model.variant && model.variant !== 'default' ? model.variant : '';
  return [provider, variant].filter(Boolean).join(' · ');
}

export function compactDateRange(snapshot) {
  const tz = snapshot?.range?.timezone || 'Europe/Madrid';
  return fmtRangeSpan(snapshot?.range?.from, snapshot?.range?.to, tz);
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
