import { clamp, fmtCurrency, fmtDuration, fmtInt, fmtPercent, fmtSpeed } from '../../format';
import type { Palette } from '../../theme';
import type { SeriesPoint, Snapshot } from '../../types';

// --- El Cauce layers ---------------------------------------------------------------

export type CauceLayerKey =
  | 'cacheReadTokens'
  | 'cacheWriteTokens'
  | 'inputTokens'
  | 'reasoningTokens'
  | 'outputTokens';

export type CauceColorKey = 'tokenCache' | 'tokenCacheWrite' | 'tokenInput' | 'tokenReasoning' | 'tokenOutput';

export interface CauceLayerDef {
  key: CauceLayerKey;
  label: string;
  paletteKey: CauceColorKey;
}

/** Stacking order, bottom -> top. Also the legend order. */
export const CAUCE_LAYERS: CauceLayerDef[] = [
  { key: 'cacheReadTokens', label: 'Caché', paletteKey: 'tokenCache' },
  { key: 'cacheWriteTokens', label: 'Caché esc.', paletteKey: 'tokenCacheWrite' },
  { key: 'inputTokens', label: 'Entrada', paletteKey: 'tokenInput' },
  { key: 'reasoningTokens', label: 'Razonamiento', paletteKey: 'tokenReasoning' },
  { key: 'outputTokens', label: 'Salida', paletteKey: 'tokenOutput' },
];

/** Horizontal stacked strand order (same palette roles). */
export const STRAND_LAYERS: { key: CauceLayerKey; paletteKey: CauceColorKey }[] = [
  { key: 'cacheReadTokens', paletteKey: 'tokenCache' },
  { key: 'cacheWriteTokens', paletteKey: 'tokenCacheWrite' },
  { key: 'inputTokens', paletteKey: 'tokenInput' },
  { key: 'reasoningTokens', paletteKey: 'tokenReasoning' },
  { key: 'outputTokens', paletteKey: 'tokenOutput' },
];

export function layerColor(theme: Palette, layer: CauceLayerDef | { paletteKey: CauceColorKey }): string {
  return theme[layer.paletteKey];
}

export function cauceLayerValues(points: SeriesPoint[]): number[][] {
  return points.map((p) =>
    CAUCE_LAYERS.map((layer) => {
      const raw = Number(p[layer.key]);
      return Number.isFinite(raw) && raw > 0 ? raw : 0;
    }),
  );
}

export interface CauceStats {
  totals: number[];
  maxTotal: number;
  total: number;
  peakIndex: number;
  peakValue: number;
  latestIndex: number;
  cacheShare: number;
}

export function computeCauceStats(points: SeriesPoint[]): CauceStats {
  const values = cauceLayerValues(points);
  const totals = values.map((row) => row.reduce((sum, v) => sum + v, 0));
  let maxTotal = 1;
  let total = 0;
  let peakIndex = 0;
  let peakValue = 0;
  let latestIndex = -1;
  let cacheRead = 0;
  for (let i = 0; i < points.length; i += 1) {
    const t = totals[i] ?? 0;
    total += t;
    if (t > maxTotal) maxTotal = t;
    if (t > peakValue) {
      peakValue = t;
      peakIndex = i;
    }
    if (t > 0) latestIndex = i;
    const cr = Number(points[i]?.cacheReadTokens);
    if (Number.isFinite(cr) && cr > 0) cacheRead += cr;
  }
  return {
    totals,
    maxTotal,
    total,
    peakIndex,
    peakValue,
    latestIndex,
    cacheShare: total > 0 ? cacheRead / total : 0,
  };
}

/** Returns the stacked boundaries: boundaries[0] is the floor, boundaries[5] the top of the stack. */
export function buildBoundaries(values: number[][]): number[][] {
  const rows: number[][] = [values.map(() => 0)];
  for (let k = 0; k < CAUCE_LAYERS.length; k += 1) {
    const prev = rows[k] ?? [];
    rows.push(values.map((row, i) => (prev[i] ?? 0) + (row[k] ?? 0)));
  }
  return rows;
}

export function shortHourLabel(label: string | undefined, index: number): string {
  if (label) {
    const match = /^(\d{1,2})/.exec(label.trim());
    if (match) return match[1].padStart(2, '0');
  }
  return String(index).padStart(2, '0');
}

// --- Chart geometry ----------------------------------------------------------------

export const CHART_HEIGHT = 212;
export const CHART_PAD = { left: 42, right: 10, top: 10, bottom: 24 } as const;

export interface CauceLayout {
  width: number;
  height: number;
  count: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  plotH: number;
  plotW: number;
}

export function cauceLayout(width: number, count: number, height = CHART_HEIGHT): CauceLayout {
  const safeWidth = Math.max(width, 180);
  const plotLeft = CHART_PAD.left;
  const plotRight = Math.max(plotLeft + 1, safeWidth - CHART_PAD.right);
  const plotTop = CHART_PAD.top;
  const plotBottom = Math.max(plotTop + 1, height - CHART_PAD.bottom);
  return {
    width: safeWidth,
    height,
    count,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    plotH: Math.max(1, plotBottom - plotTop),
    plotW: Math.max(1, plotRight - plotLeft),
  };
}

export function hourX(index: number, layout: CauceLayout): number {
  if (layout.count <= 1) return layout.plotLeft;
  const safe = clamp(index, 0, layout.count - 1);
  return layout.plotLeft + (safe / (layout.count - 1)) * layout.plotW;
}

export function valueY(value: number, maxValue: number, layout: CauceLayout): number {
  const safeMax = Math.max(maxValue, 1e-9);
  const safeValue = Number.isFinite(value) && value > 0 ? value : 0;
  return layout.plotBottom - (safeValue / safeMax) * layout.plotH * 0.93;
}

export function indexFromLocationX(locationX: number, layout: CauceLayout): number {
  if (layout.count <= 1) return 0;
  const rel = clamp((locationX - layout.plotLeft) / layout.plotW, 0, 1);
  return Math.round(rel * (layout.count - 1));
}

// --- Smooth (monotone cubic) SVG paths ---------------------------------------------

export interface Pt {
  x: number;
  y: number;
}

function fmtCoord(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

interface MonotoneCurve {
  start: string;
  segments: string[];
}

/**
 * Fritsch-Carlson monotone cubic interpolation, so stacked boundaries never overshoot
 * below the floor or above a layer's real value (flat zero hours stay flat).
 */
function monotoneCurve(points: Pt[]): MonotoneCurve {
  const n = points.length;
  if (n === 0) return { start: '', segments: [] };
  const first = points[0];
  const start = `M${fmtCoord(first.x)} ${fmtCoord(first.y)}`;
  if (n === 1) return { start, segments: [] };

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const deltaX = points[i + 1].x - points[i].x;
    dx.push(deltaX);
    slope.push(deltaX !== 0 ? (points[i + 1].y - points[i].y) / deltaX : 0);
  }

  const tangent: number[] = new Array<number>(n).fill(0);
  tangent[0] = slope[0] ?? 0;
  tangent[n - 1] = slope[n - 2] ?? 0;
  for (let i = 1; i < n - 1; i += 1) {
    const prev = slope[i - 1] ?? 0;
    const next = slope[i] ?? 0;
    if (prev === 0 || next === 0 || prev * next <= 0) {
      tangent[i] = 0;
    } else {
      const w1 = 2 * (dx[i] ?? 0) + (dx[i - 1] ?? 0);
      const w2 = (dx[i] ?? 0) + 2 * (dx[i - 1] ?? 0);
      tangent[i] = (w1 + w2) / (w1 / prev + w2 / next);
    }
  }

  const segments: string[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const d = dx[i] ?? 0;
    const c1x = p0.x + d / 3;
    const c1y = p0.y + (tangent[i] ?? 0) * (d / 3);
    const c2x = p1.x - d / 3;
    const c2y = p1.y - (tangent[i + 1] ?? 0) * (d / 3);
    segments.push(
      ` C${fmtCoord(c1x)} ${fmtCoord(c1y)} ${fmtCoord(c2x)} ${fmtCoord(c2y)} ${fmtCoord(p1.x)} ${fmtCoord(p1.y)}`,
    );
  }
  return { start, segments };
}

export function monotonePath(points: Pt[]): string {
  const curve = monotoneCurve(points);
  return `${curve.start}${curve.segments.join('')}`;
}

/** Closed band between a top boundary and a bottom boundary. */
export function stackedAreaPath(top: Pt[], bottom: Pt[]): string {
  if (top.length === 0 || bottom.length === 0) return '';
  const topCurve = monotoneCurve(top);
  const reversedBottom = [...bottom].reverse();
  const bottomCurve = monotoneCurve(reversedBottom);
  return `${topCurve.start}${topCurve.segments.join('')} ${bottomCurve.start.replace(/^M/, 'L')}${bottomCurve.segments.join('')} Z`;
}

// --- Color helpers -----------------------------------------------------------------

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? [r, g, b] : null;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? [r, g, b] : null;
  }
  return null;
}

function channelHex(value: number): string {
  const c = clamp(Math.round(value), 0, 255);
  return c.toString(16).padStart(2, '0');
}

export function mixHex(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (!pa || !pb) return a;
  const k = clamp(t, 0, 1);
  return `#${channelHex(pa[0] + (pb[0] - pa[0]) * k)}${channelHex(pa[1] + (pb[1] - pa[1]) * k)}${channelHex(pa[2] + (pb[2] - pa[2]) * k)}`;
}

export interface GradientStopDef {
  offset: number;
  color: string;
  opacity: number;
}

export function layerGradientStops(theme: Palette, layer: CauceLayerDef): GradientStopDef[] {
  const color = layerColor(theme, layer);
  if (layer.key === 'cacheReadTokens') {
    // Cache reads read like water: luminous teal at the surface fading into the ground.
    return [
      { offset: 0, color: mixHex(color, '#D8FFF9', theme.isDark ? 0.24 : 0.05), opacity: 0.88 },
      { offset: 0.52, color, opacity: 0.58 },
      { offset: 1, color: theme.bgMid, opacity: 0.25 },
    ];
  }
  return [
    { offset: 0, color: mixHex(color, '#FFFFFF', theme.isDark ? 0.22 : 0.08), opacity: 0.95 },
    { offset: 0.55, color, opacity: 0.8 },
    { offset: 1, color, opacity: 0.58 },
  ];
}

export function layerStroke(theme: Palette, layer: CauceLayerDef): { color: string; opacity: number } {
  const color = layerColor(theme, layer);
  return {
    color: mixHex(color, '#FFFFFF', theme.isDark ? 0.42 : 0.06),
    opacity: theme.isDark ? 0.92 : 0.86,
  };
}

// --- Vitals ------------------------------------------------------------------------

export interface VitalItem {
  key: string;
  label: string;
  value: string;
  caption: string;
  color: string;
  width: number;
}

export function buildVitals(theme: Palette, snapshot: Snapshot): VitalItem[] {
  const s = snapshot.summary;
  const calls = fmtInt(s.toolCalls);
  return [
    {
      key: 'cache',
      label: 'Caché',
      value: fmtPercent(s.cacheHitRate),
      caption: 'aciertos de caché',
      color: theme.tokenCache,
      width: 148,
    },
    {
      key: 'ttft',
      label: 'TTFT',
      value: fmtDuration(s.medianFirstTokenMs),
      caption: 'primer token',
      color: theme.sky,
      width: 136,
    },
    {
      key: 'speed',
      label: 'Salida',
      value: fmtSpeed(s.medianOutputSpeed),
      caption: 'velocidad media',
      color: theme.tokenOutput,
      width: 150,
    },
    {
      key: 'cost',
      label: 'Coste',
      value: fmtCurrency(s.cost),
      caption: 'hoy',
      color: theme.tokenReasoning,
      width: 134,
    },
    {
      key: 'tools',
      label: 'Herramientas',
      value: fmtPercent(s.toolSuccessRate),
      caption: `éxito · ${calls} llamadas`,
      color: theme.tokenInput,
      width: 152,
    },
  ];
}

// --- Session helpers ---------------------------------------------------------------

export function latestSessionActivityAt(snapshot: Snapshot): number | null {
  let latest: number | null = null;
  for (const session of snapshot.sessions) {
    if (!Number.isFinite(session.updatedAt)) continue;
    if (latest === null || session.updatedAt > latest) latest = session.updatedAt;
  }
  return latest;
}

export function projectNameOf(session: { project?: { name?: string } | null }): string {
  const name = session.project?.name?.trim();
  return name ? name : 'Sin proyecto';
}

export function modelShortNameOf(session: { model?: { shortName?: string; name?: string } | null }): string {
  const short = session.model?.shortName?.trim();
  if (short) return short;
  const full = session.model?.name?.trim();
  return full ? full : 'Modelo';
}
