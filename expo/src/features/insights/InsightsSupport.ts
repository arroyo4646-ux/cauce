import type { DimensionValue } from 'react-native';
import { clamp } from '../../format';
import type { Palette } from '../../theme';
import type { HeatCell, HourlyPoint, Snapshot, WeeklyPoint } from '../../types';

/**
 * Private helpers for the Análisis screen.
 * Kept inside the insights feature folder so the screen owns its math and colour ramps.
 */

export function pad2(value: number): string {
  return String(((Math.trunc(value) % 24) + 24) % 24).padStart(2, '0');
}

export function pctWidth(fraction: number): DimensionValue {
  const pct = clamp(Number.isFinite(fraction) ? fraction : 0, 0, 1) * 100;
  return `${pct}%` as DimensionValue;
}

function safeNum(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function parseHex(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const two = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${two(r)}${two(g)}${two(b)}`;
}

/** Linear RGB interpolation between two #rrggbb colours. Falls back to `b` if parsing fails. */
export function mixHex(a: string, b: string, t: number): string {
  const fraction = clamp(Number.isFinite(t) ? t : 0, 0, 1);
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) return b;
  return toHex(
    ca[0] + (cb[0] - ca[0]) * fraction,
    ca[1] + (cb[1] - ca[1]) * fraction,
    ca[2] + (cb[2] - ca[2]) * fraction,
  );
}

/** Discrete tide-clock spoke colour by normalised token value. */
export function tideBarColor(norm: number, theme: Palette): string {
  const t = clamp(Number.isFinite(norm) ? norm : 0, 0, 1);
  if (t < 0.35) return theme.teal;
  if (t < 0.62) return theme.aqua;
  if (t < 0.86) return theme.amber;
  return theme.coral;
}

/** Continuous teal → aqua → amber → coral ramp used by the heatmap. */
export function heatRamp(t: number, theme: Palette): string {
  const f = clamp(Number.isFinite(t) ? t : 0, 0, 1);
  if (f < 0.5) return mixHex(theme.teal, theme.aqua, f / 0.5);
  if (f < 0.85) return mixHex(theme.aqua, theme.amber, (f - 0.5) / 0.35);
  return mixHex(theme.amber, theme.coral, (f - 0.85) / 0.15);
}

/** Fill + opacity for one heatmap cell. Zero-token cells use the neutral track colour. */
export function heatCellFill(
  tokens: number,
  max: number,
  theme: Palette,
): { fill: string; fillOpacity: number } {
  if (!(tokens > 0) || !(max > 0)) {
    return { fill: theme.track, fillOpacity: 1 };
  }
  const t = clamp(tokens / max, 0, 1);
  const opacity = 0.45 + 0.55 * Math.min(1, t * 2.2);
  return { fill: heatRamp(t, theme), fillOpacity: clamp(opacity, 0, 1) };
}

export interface TideStats {
  hourly: HourlyPoint[];
  totals: number[];
  total: number;
  peakHour: number | null;
  peakValue: number;
  activeStart: number | null;
  activeLabel: string;
}

export function normalizeHourly(hourly: HourlyPoint[] | null | undefined): HourlyPoint[] {
  const out: HourlyPoint[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    totalTokens: 0,
    inputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    steps: 0,
    prompts: 0,
  }));
  if (!Array.isArray(hourly)) return out;
  for (const point of hourly) {
    if (!point) continue;
    const hour = Math.trunc(safeNum(point.hour));
    if (hour < 0 || hour > 23) continue;
    const target = out[hour];
    target.totalTokens += safeNum(point.totalTokens);
    target.inputTokens += safeNum(point.inputTokens);
    target.outputTokens += safeNum(point.outputTokens);
    target.reasoningTokens += safeNum(point.reasoningTokens);
    target.cacheReadTokens += safeNum(point.cacheReadTokens);
    target.cacheWriteTokens += safeNum(point.cacheWriteTokens);
    target.steps += safeNum(point.steps);
    target.prompts += safeNum(point.prompts);
  }
  return out;
}

/**
 * Computes the 24-hour tide stats. Peak hour prefers the summary hint on ties
 * (matching the web proof), and the active window is the best circular 3-hour span.
 */
export function computeTide(
  hourly: HourlyPoint[] | null | undefined,
  summary?: { peakHour?: number | null; totalTokens?: number } | null,
): TideStats {
  const normalized = normalizeHourly(hourly);
  const totals = normalized.map((h) => h.totalTokens);
  const sum = totals.reduce((acc, v) => acc + v, 0);
  const fallbackTotal = safeNum(summary?.totalTokens);
  const total = sum > 0 ? sum : Math.max(fallbackTotal, 0);

  let maxValue = 0;
  let maxHour = -1;
  for (let i = 0; i < 24; i += 1) {
    if ((totals[i] ?? 0) > maxValue) {
      maxValue = totals[i] ?? 0;
      maxHour = i;
    }
  }
  let peakHour: number | null = maxValue > 0 ? maxHour : null;
  const hint = summary?.peakHour;
  if (
    peakHour !== null &&
    hint !== null &&
    hint !== undefined &&
    Number.isInteger(hint) &&
    hint >= 0 &&
    hint < 24 &&
    (totals[hint] ?? 0) > 0 &&
    (totals[hint] ?? 0) >= maxValue
  ) {
    peakHour = hint;
  }
  const peakValue = peakHour === null ? 0 : totals[peakHour] ?? 0;

  let activeStart: number | null = null;
  let bestSum = 0;
  for (let start = 0; start < 24; start += 1) {
    const windowSum =
      (totals[start] ?? 0) +
      (totals[(start + 1) % 24] ?? 0) +
      (totals[(start + 2) % 24] ?? 0);
    if (windowSum > bestSum) {
      bestSum = windowSum;
      activeStart = start;
    }
  }
  if (bestSum <= 0) activeStart = null;
  const activeLabel =
    activeStart === null ? '—' : `${pad2(activeStart)}–${pad2((activeStart + 3) % 24)} h`;

  return {
    hourly: normalized,
    totals,
    total,
    peakHour,
    peakValue,
    activeStart,
    activeLabel,
  };
}

export function computeHourlyStats(snapshot: Snapshot): TideStats {
  return computeTide(snapshot.hourly, snapshot.summary);
}

export function weeklyPeak(weekly: WeeklyPoint[] | null | undefined): number | null {
  if (!Array.isArray(weekly)) return null;
  let best: number | null = null;
  let bestValue = 0;
  for (const entry of weekly) {
    if (!entry) continue;
    const weekday = Math.trunc(safeNum(entry.weekday));
    const value = safeNum(entry.totalTokens);
    if (weekday >= 0 && weekday <= 6 && value > bestValue) {
      bestValue = value;
      best = weekday;
    }
  }
  return best;
}

export interface HeatGrid {
  grid: HeatCell[][];
  max: number;
  peak: HeatCell;
}

/** Builds a dense 7 × 24 grid (0 = Monday … 6 = Sunday) plus max and peak cell. */
export function buildHeatGrid(heatmap: HeatCell[] | null | undefined): HeatGrid {
  const grid: HeatCell[][] = Array.from({ length: 7 }, (_, weekday) =>
    Array.from({ length: 24 }, (_, hour) => ({
      weekday,
      hour,
      totalTokens: 0,
      steps: 0,
    })),
  );
  if (Array.isArray(heatmap)) {
    for (const cell of heatmap) {
      if (!cell) continue;
      const weekday = Math.trunc(safeNum(cell.weekday));
      const hour = Math.trunc(safeNum(cell.hour));
      if (weekday < 0 || weekday > 6 || hour < 0 || hour > 23) continue;
      grid[weekday][hour].totalTokens += safeNum(cell.totalTokens);
      grid[weekday][hour].steps += safeNum(cell.steps);
    }
  }
  let max = 0;
  let peakWeekday = 0;
  let peakHour = 0;
  for (let weekday = 0; weekday < 7; weekday += 1) {
    for (let hour = 0; hour < 24; hour += 1) {
      const tokens = grid[weekday][hour].totalTokens;
      if (tokens > max) {
        max = tokens;
        peakWeekday = weekday;
        peakHour = hour;
      }
    }
  }
  return { grid, max, peak: grid[peakWeekday][peakHour] };
}
