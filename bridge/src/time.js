// Time-zone helpers built on Intl. All boundaries are computed from local
// calendar parts converted back to UTC, so DST changes never shift a day.

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

const formatterCache = new Map();
const partsCache = new Map();

function partsFormatter(tz) {
  let fmt = formatterCache.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(tz, fmt);
  }
  return fmt;
}

/** Returns the canonical IANA time zone or null when invalid. */
export function normalizeTimeZone(tz) {
  if (typeof tz !== 'string' || tz.trim() === '') return null;
  const candidate = tz.trim();
  try {
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return fmt.resolvedOptions().timeZone || candidate;
  } catch {
    return null;
  }
}

export function validateTimeZone(tz) {
  return normalizeTimeZone(tz) !== null;
}

export function defaultTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function positiveMod(n, m) {
  return ((n % m) + m) % m;
}

export function localParts(ms, tz) {
  const stamp = Number(ms);
  let cache = partsCache.get(tz);
  if (!cache) {
    cache = new Map();
    partsCache.set(tz, cache);
  }
  const hit = cache.get(stamp);
  if (hit) return hit;
  const date = new Date(stamp);
  const out = {};
  for (const part of partsFormatter(tz).formatToParts(date)) {
    if (part.type === 'year' || part.type === 'month' || part.type === 'day') {
      out[part.type] = Number(part.value);
    } else if (part.type === 'hour' || part.type === 'minute' || part.type === 'second') {
      out[part.type] = Number(part.value);
    }
  }
  // Intl can render midnight as 24 in some ICU versions; normalise defensively.
  if (out.hour === 24) out.hour = 0;
  out.ms = positiveMod(Math.trunc(stamp), 1000);
  // Keep the cache bounded for long-lived servers.
  if (cache.size > 50_000) cache.clear();
  cache.set(stamp, out);
  return out;
}

export function clearTimeCaches() {
  partsCache.clear();
}

function offsetAt(ms, tz) {
  const p = localParts(ms, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(ms / 1000) * 1000;
  return asUtc - truncated;
}

/**
 * Convert a local wall-clock date/time in `tz` to UTC milliseconds.
 * `month` is 1-based. Calendar overflow (e.g. day 0) is normalised.
 */
export function zonedTimeToUtc(year, month, day, hour = 0, minute = 0, second = 0, millis = 0, tz = 'UTC') {
  const base = Date.UTC(year, month - 1, day, hour, minute, second, millis);
  let guess = base;
  for (let i = 0; i < 4; i += 1) {
    const next = base - offsetAt(guess, tz);
    if (next === guess) return guess;
    guess = next;
  }
  return guess;
}

function shiftedDate(year, month, day, deltaDays) {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function startOfLocalDay(ms, tz) {
  const p = localParts(ms, tz);
  return zonedTimeToUtc(p.year, p.month, p.day, 0, 0, 0, 0, tz);
}

/** Local midnight `deltaDays` calendar days from the local date of `ms`. */
export function localDayStartWithOffset(ms, deltaDays, tz) {
  const p = localParts(ms, tz);
  const d = shiftedDate(p.year, p.month, p.day, deltaDays);
  return zonedTimeToUtc(d.year, d.month, d.day, 0, 0, 0, 0, tz);
}

/** Same local wall-clock time as `ms`, shifted by `deltaDays` calendar days. */
export function shiftLocalWallClock(ms, deltaDays, tz) {
  const p = localParts(ms, tz);
  const d = shiftedDate(p.year, p.month, p.day, deltaDays);
  return zonedTimeToUtc(d.year, d.month, d.day, p.hour, p.minute, p.second, p.ms, tz);
}

export function localHour(ms, tz) {
  return localParts(ms, tz).hour;
}

export function localWeekday(ms, tz) {
  const p = localParts(ms, tz);
  const dow = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  return (dow + 6) % 7; // Monday = 0 … Sunday = 6
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function localDateKey(ms, tz) {
  const p = localParts(ms, tz);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function dateKeyAddDays(key, deltaDays) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function dateKeyDayStart(key, tz) {
  const [y, m, d] = key.split('-').map(Number);
  return zonedTimeToUtc(y, m, d, 0, 0, 0, 0, tz);
}

export function formatHourLabel(hour) {
  return `${pad2(hour)}:00`;
}

const dayLabelFormatters = new Map();

export function formatDayLabel(ms, tz) {
  let fmt = dayLabelFormatters.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('es-ES', {
      timeZone: tz,
      day: 'numeric',
      month: 'short',
    });
    dayLabelFormatters.set(tz, fmt);
  }
  const parts = fmt.formatToParts(new Date(ms));
  const day = parts.find((p) => p.type === 'day')?.value ?? '';
  let month = parts.find((p) => p.type === 'month')?.value ?? '';
  month = month.replace(/\.$/, '').toLowerCase();
  return `${day} ${month}`.trim();
}

export const RANGE_KEYS = ['today', '7d', '30d', 'all'];

/**
 * Compute [from, to) for a range in `tz`, plus the previous equivalent window
 * used for deltas (null for `all`).
 */
export function rangeBoundaries(range, tz, now, earliest = null) {
  const to = now;
  let from;
  let bucket;
  let previous = null;
  let seriesCapDays = null;

  if (range === 'today') {
    from = startOfLocalDay(now, tz);
    bucket = 'hour';
    previous = {
      from: localDayStartWithOffset(now, -1, tz),
      to: shiftLocalWallClock(now, -1, tz),
    };
  } else if (range === '7d') {
    from = localDayStartWithOffset(now, -6, tz);
    bucket = 'day';
    previous = {
      from: localDayStartWithOffset(now, -13, tz),
      to: from,
    };
  } else if (range === '30d') {
    from = localDayStartWithOffset(now, -29, tz);
    bucket = 'day';
    previous = {
      from: localDayStartWithOffset(now, -59, tz),
      to: from,
    };
  } else if (range === 'all') {
    const anchor = earliest != null && Number.isFinite(earliest) ? Math.min(earliest, now) : now;
    from = startOfLocalDay(anchor, tz);
    bucket = 'day';
    seriesCapDays = 400;
  } else {
    throw new Error(`Unknown range: ${range}`);
  }

  return { from, to, bucket, previous, seriesCapDays };
}

export function daysBetweenLocalKeys(fromKey, toKey) {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

export const TIME_CONSTANTS = { HOUR_MS, DAY_MS };
