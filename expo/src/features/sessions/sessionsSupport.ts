import {
  clamp,
  dateKey,
  fmtDuration,
  fmtInt,
  fmtPercent,
  fmtRelative,
  fmtShortDate,
  fmtSpeed,
  fmtTime,
  fmtTokens,
  normalizeText,
  partsInTz,
} from '../../format';
import type { Palette } from '../../theme';
import type { RangeKey, SessionSummary, Snapshot, Step, ToolUsage } from '../../types';
import { rangeLabel } from '../../types';

/* ------------------------------------------------------------------ */
/* List: scope, query, models                                          */
/* ------------------------------------------------------------------ */

export type SessionScope = 'all' | 'main' | 'sub';

export const SCOPE_OPTIONS: readonly { key: SessionScope; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'main', label: 'Principales' },
  { key: 'sub', label: 'Subagentes' },
];

export interface ModelFilterChip {
  id: string;
  label: string;
}

/** Models with the same display name (provider variants/free tiers) share one chip. */
export function modelFilterKey(model: { id?: string; name?: string; shortName?: string } | null | undefined): string {
  return (model?.shortName || model?.name || model?.id || '—').trim();
}

export function countLabel(n: number, one: string, many: string): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `${fmtInt(safe)} ${safe === 1 ? one : many}`;
}

/** Accent-insensitive, lower-cased searchable representation of a session. */
export function sessionHaystack(session: SessionSummary): string {
  const model = session.model;
  return normalizeText(
    [
      session.title ?? '',
      session.project?.name ?? '',
      model?.name ?? '',
      model?.shortName ?? '',
      model?.id ?? '',
      session.agent ?? '',
      session.isSubagent ? 'subagente' : '',
    ].join(' '),
  );
}

export function queryTokens(query: string): string[] {
  const normalized = normalizeText(query);
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

export function isSubagentSession(session: SessionSummary): boolean {
  return session.isSubagent || !!session.parentID;
}

/**
 * Filters sessions by scope, model and free-text tokens (all tokens must be
 * present in the haystack), sorted by updatedAt desc with id as tie-breaker.
 */
export function filterSessions(
  sessions: readonly SessionSummary[],
  tokens: readonly string[],
  scope: SessionScope,
  modelId: string | null,
): SessionSummary[] {
  const out: SessionSummary[] = [];
  for (const session of sessions) {
    if (scope === 'main' && (session.isSubagent || !!session.parentID)) continue;
    if (scope === 'sub' && !isSubagentSession(session)) continue;
    if (modelId && modelFilterKey(session.model) !== modelId) continue;
    if (tokens.length > 0) {
      const haystack = sessionHaystack(session);
      let matches = true;
      for (const token of tokens) {
        if (!haystack.includes(token)) {
          matches = false;
          break;
        }
      }
      if (!matches) continue;
    }
    out.push(session);
  }
  out.sort((a, b) => {
    const byTime = (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
    if (byTime !== 0 && Number.isFinite(byTime)) return byTime;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return out;
}

/** Top-5 unique model chips by display name, plus the active filter if it fell outside the top 5. */
export function buildModelChips(snapshot: Snapshot | undefined, selectedKey: string | null): ModelFilterChip[] {
  if (!snapshot) return [];
  const chips: ModelFilterChip[] = [];
  for (const model of snapshot.models ?? []) {
    const label = modelFilterKey(model);
    if (!label || chips.some((c) => c.id === label)) continue;
    chips.push({ id: label, label });
    if (chips.length === 5) break;
  }
  if (selectedKey && !chips.some((c) => c.id === selectedKey)) {
    chips.push({ id: selectedKey, label: selectedKey });
  }
  return chips;
}

/* ------------------------------------------------------------------ */
/* List: header + grouping                                             */
/* ------------------------------------------------------------------ */

/** e.g. "25 sep–23 dic" for the snapshot range, in the snapshot timezone. */
export function rangeSpanLabel(snapshot: Snapshot): string {
  const tz = snapshot.range.timezone || 'UTC';
  const to = fmtShortDate(snapshot.generatedAt, tz);
  if (snapshot.range.key === 'today') return to;
  const from = fmtShortDate(snapshot.range.from, tz);
  return from === to ? to : `${from}–${to}`;
}

export function sessionsSubtitle(
  snapshot: Snapshot | undefined,
  loading: boolean,
  range: RangeKey,
  error: string | undefined,
): string {
  if (!snapshot) {
    if (error && !loading) return `${rangeLabel(range)} · sin datos`;
    return 'Cargando sesiones…';
  }
  const total =
    Number.isFinite(snapshot.sessionTotal) && snapshot.sessionTotal >= 0
      ? snapshot.sessionTotal
      : (snapshot.sessions ?? []).length;
  return `${fmtInt(total)} ${total === 1 ? 'sesión' : 'sesiones'} · ${rangeSpanLabel(snapshot)}`;
}

export type SessionGroupKey = 'hoy' | 'ayer' | 'semana' | 'anteriores';

export interface SessionGroup {
  key: SessionGroupKey;
  label: string;
  items: SessionSummary[];
}

function dayNumber(ms: number, tz: string): number {
  const p = partsInTz(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day);
}

const DAY_MS = 86_400_000;

/**
 * Groups sessions relative to snapshot.generatedAt in the snapshot timezone:
 * Hoy (0), Ayer (1), Esta semana (2–6), Anteriores (>= 7). Keeps input order
 * (already sorted by updatedAt desc) inside each group and drops empty groups.
 */
export function groupSessionsByDay(sessions: readonly SessionSummary[], snapshot: Snapshot): SessionGroup[] {
  const tz = snapshot.range.timezone || 'UTC';
  const today = dayNumber(snapshot.generatedAt, tz);
  const hoy: SessionSummary[] = [];
  const ayer: SessionSummary[] = [];
  const semana: SessionSummary[] = [];
  const anteriores: SessionSummary[] = [];
  for (const session of sessions) {
    const diff = Math.round((today - dayNumber(session.updatedAt, tz)) / DAY_MS);
    if (diff <= 0) hoy.push(session);
    else if (diff === 1) ayer.push(session);
    else if (diff <= 6) semana.push(session);
    else anteriores.push(session);
  }
  const groups: SessionGroup[] = [
    { key: 'hoy', label: 'Hoy', items: hoy },
    { key: 'ayer', label: 'Ayer', items: ayer },
    { key: 'semana', label: 'Esta semana', items: semana },
    { key: 'anteriores', label: 'Anteriores', items: anteriores },
  ];
  return groups.filter((g) => g.items.length > 0);
}

export function offlineStripText(lastSyncAt: number | null, snapshot: Snapshot, now: number): string {
  const tz = snapshot.range.timezone || 'UTC';
  const since = lastSyncAt ?? snapshot.generatedAt;
  return `Sin conexión · últimos datos de ${fmtRelative(since, now, tz)}`;
}

/* ------------------------------------------------------------------ */
/* Detail: hero + composition                                          */
/* ------------------------------------------------------------------ */

export function nonNeg(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

export function resolveDetailTimeZone(...candidates: (string | null | undefined)[]): string {
  for (const tz of candidates) {
    if (typeof tz === 'string' && tz.trim().length > 0) return tz;
  }
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Same-day sessions read "23 dic · 21:12–21:40"; cross-day spans both dates. */
export function sessionDateRange(session: SessionSummary, tz: string): string {
  const { startedAt, updatedAt } = session;
  if (!Number.isFinite(startedAt) || !Number.isFinite(updatedAt)) return '—';
  const startTime = fmtTime(startedAt, tz);
  const endTime = fmtTime(updatedAt, tz);
  if (dateKey(startedAt, tz) === dateKey(updatedAt, tz)) {
    return startTime === endTime
      ? `${fmtShortDate(startedAt, tz)} · ${startTime}`
      : `${fmtShortDate(startedAt, tz)} · ${startTime}–${endTime}`;
  }
  return `${fmtShortDate(startedAt, tz)} ${startTime} – ${fmtShortDate(updatedAt, tz)} ${endTime}`;
}

export type CompositionKey = 'cacheRead' | 'cacheWrite' | 'input' | 'reasoning' | 'output';

export interface CompositionRow {
  key: CompositionKey;
  label: string;
  value: number;
  share: number;
  color: string;
}

/** Five token kinds in stacked-bar order (bottom/left → top/right). */
export function compositionRows(session: SessionSummary, theme: Palette): CompositionRow[] {
  const total = nonNeg(session.totalTokens);
  const denom = Math.max(total, 1);
  const raw: { key: CompositionKey; label: string; value: number; color: string }[] = [
    { key: 'cacheRead', label: 'Caché', value: nonNeg(session.cacheReadTokens), color: theme.tokenCache },
    { key: 'cacheWrite', label: 'Caché escritura', value: nonNeg(session.cacheWriteTokens), color: theme.tokenCacheWrite },
    { key: 'input', label: 'Entrada', value: nonNeg(session.inputTokens), color: theme.tokenInput },
    { key: 'reasoning', label: 'Razonamiento', value: nonNeg(session.reasoningTokens), color: theme.tokenReasoning },
    { key: 'output', label: 'Salida', value: nonNeg(session.outputTokens), color: theme.tokenOutput },
  ];
  return raw.map((row) => ({ ...row, share: row.value / denom }));
}

/** Positive rows with normalised flex weights summing to 1. */
export function compositionBarWeights(rows: readonly CompositionRow[]): { row: CompositionRow; weight: number }[] {
  const positive = rows.filter((r) => r.value > 0);
  const sum = positive.reduce((acc, r) => acc + r.value, 0);
  if (sum <= 0) return [];
  return positive.map((row) => ({ row, weight: row.value / sum }));
}

export function compositionAriaLabel(rows: readonly CompositionRow[]): string {
  return `Composición de tokens: ${rows.map((r) => `${r.label} ${fmtPercent(r.share, 1)}`).join(', ')}`;
}

/** Success rate for the session tools (0..1) or null when no tool ran. */
export function toolSuccessRate(session: SessionSummary): number | null {
  const calls = nonNeg(session.toolCalls);
  if (calls <= 0) return null;
  const ok = nonNeg(session.toolSucceeded);
  const failed = nonNeg(session.toolFailed);
  const denom = ok + failed;
  if (denom <= 0) return 0;
  return clamp(ok / denom, 0, 1);
}

export function statusPalette(
  theme: Palette,
  tone: 'aqua' | 'amber' | 'coral' | 'muted',
): { color: string; bg: string } {
  switch (tone) {
    case 'aqua':
      return { color: theme.aqua, bg: theme.aquaSoft };
    case 'amber':
      return { color: theme.amber, bg: theme.amberSoft };
    case 'coral':
      return { color: theme.coral, bg: theme.coralSoft };
    default:
      return { color: theme.muted, bg: theme.panelFill };
  }
}

/* ------------------------------------------------------------------ */
/* Detail: tools                                                       */
/* ------------------------------------------------------------------ */

export interface ToolDisplay {
  name: string;
  calls: number;
  failed: number;
  rate: number;
  avgDurationMs: number | null;
}

export function toolDisplay(tool: ToolUsage): ToolDisplay {
  const calls = nonNeg(tool.calls);
  const failed = nonNeg(tool.failed);
  const succeeded = nonNeg(tool.succeeded);
  const rate = Number.isFinite(tool.successRate)
    ? clamp(tool.successRate, 0, 1)
    : calls > 0
      ? clamp(succeeded / calls, 0, 1)
      : 0;
  const avgDurationMs =
    typeof tool.avgDurationMs === 'number' && Number.isFinite(tool.avgDurationMs) ? tool.avgDurationMs : null;
  return { name: tool.name, calls, failed, rate, avgDurationMs };
}

export function toolCaption(tool: ToolDisplay): string {
  const bits: string[] = [`${fmtPercent(tool.rate, 1)} éxito`];
  if (tool.failed > 0) bits.push(countLabel(tool.failed, 'fallo', 'fallos'));
  else bits.push('sin fallos');
  if (tool.avgDurationMs !== null) bits.push(`media ${fmtDuration(tool.avgDurationMs)}`);
  return bits.join(' · ');
}

/* ------------------------------------------------------------------ */
/* Detail: steps / pulse chart                                         */
/* ------------------------------------------------------------------ */

export type StepTokenKey =
  | 'cacheReadTokens'
  | 'cacheWriteTokens'
  | 'inputTokens'
  | 'reasoningTokens'
  | 'outputTokens';

export type TokenColorKey =
  | 'tokenCache'
  | 'tokenCacheWrite'
  | 'tokenInput'
  | 'tokenReasoning'
  | 'tokenOutput';

export interface StepLayerDef {
  key: StepTokenKey;
  colorKey: TokenColorKey;
}

/** Bottom → top stacking order of the per-step bars. */
export const STEP_LAYERS: readonly StepLayerDef[] = [
  { key: 'cacheReadTokens', colorKey: 'tokenCache' },
  { key: 'cacheWriteTokens', colorKey: 'tokenCacheWrite' },
  { key: 'inputTokens', colorKey: 'tokenInput' },
  { key: 'reasoningTokens', colorKey: 'tokenReasoning' },
  { key: 'outputTokens', colorKey: 'tokenOutput' },
];

export function stepTotal(step: Step): number {
  const total = nonNeg(step.totalTokens);
  if (total > 0) return total;
  let sum = 0;
  for (const layer of STEP_LAYERS) sum += nonNeg(step[layer.key]);
  return sum;
}

export function maxStepTotal(steps: readonly Step[]): number {
  let max = 0;
  for (const step of steps) {
    const total = stepTotal(step);
    if (total > max) max = total;
  }
  return Math.max(max, 1);
}

/** Index of the tallest step (first on ties); 0 when there are no steps. */
export function tallestStepIndex(steps: readonly Step[]): number {
  let bestValue = -1;
  let bestIndex = 0;
  for (let i = 0; i < steps.length; i += 1) {
    const value = stepTotal(steps[i]);
    if (value > bestValue) {
      bestValue = value;
      bestIndex = i;
    }
  }
  return steps.length > 0 ? bestIndex : 0;
}

/* Pulse chart layout constants (logical px). */
export const PULSE_CHART_HEIGHT = 152;
export const PULSE_PLOT_TOP = 12;
export const PULSE_PLOT_BOTTOM = 8;
export const PULSE_BASE_Y = PULSE_CHART_HEIGHT - PULSE_PLOT_BOTTOM; // 144
export const PULSE_PLOT_HEIGHT = PULSE_BASE_Y - PULSE_PLOT_TOP; // 132

const PULSE_GAP = 2.5;
const PULSE_MIN_BAR = 2;
const PULSE_MAX_BAR = 28;
const PULSE_MIN_RAIL_GAP = 0.5;
const PULSE_DENSE_GAP = 0.5;

export interface PulseGeometry {
  barW: number;
  gap: number;
  offsetX: number;
}

/**
 * Bar width / gap / centering for `count` steps in `width` px.
 * Small counts cap bar width at 28 and center the cluster; crowded charts
 * (up to 200+ steps) shrink bars and gaps so everything still fits.
 */
export function pulseGeometry(width: number, count: number): PulseGeometry {
  if (!(width > 0) || !(count > 0)) return { barW: 0, gap: 0, offsetX: 0 };
  let gap = PULSE_GAP;
  let barW = (width - gap * (count - 1)) / count;
  if (barW < PULSE_MIN_BAR) {
    // Tighten the gap first so 2 px bars fit for as long as possible.
    gap = count > 1 ? Math.max(PULSE_MIN_RAIL_GAP, (width - PULSE_MIN_BAR * count) / (count - 1)) : 0;
    barW = (width - gap * (count - 1)) / count;
    if (barW < PULSE_MIN_BAR) {
      // Extremely many steps: hairline-thin bars sharing the width with a small gap.
      gap = count > 1 ? Math.min(PULSE_DENSE_GAP, (width * 0.18) / (count - 1)) : 0;
      barW = Math.max(0.01, (width - gap * (count - 1)) / count);
    }
  }
  barW = Math.min(barW, PULSE_MAX_BAR);
  const total = count * barW + (count - 1) * gap;
  return { barW, gap, offsetX: Math.max(0, (width - total) / 2) };
}

/** Nearest bar index for a locationX inside the chart wrapper. */
export function pulseIndexAt(x: number, width: number, count: number): number {
  if (count <= 0) return 0;
  const geo = pulseGeometry(width, count);
  if (geo.barW <= 0) return 0;
  const pitch = geo.barW + geo.gap;
  const idx = Math.round((x - geo.offsetX - geo.barW / 2) / pitch);
  return clamp(idx, 0, count - 1);
}

export interface PulseSegment {
  key: StepTokenKey;
  colorKey: TokenColorKey;
  y: number;
  height: number;
  isTop: boolean;
}

/**
 * Stacked segments of one step bar, positioned from the baseline upward.
 * Tiny non-zero layers keep a minimum visible thickness so the top colour
 * never disappears.
 */
export function pulseSegments(step: Step, fullHeight: number): PulseSegment[] {
  const total = stepTotal(step);
  if (total <= 0 || !(fullHeight > 0)) return [];
  const layers = STEP_LAYERS.map((layer) => ({ layer, value: nonNeg(step[layer.key]) })).filter((l) => l.value > 0);
  if (layers.length === 0) return [];
  const minSeg = Math.min(1.25, Math.max(0.6, fullHeight * 0.05));
  let cursor = PULSE_BASE_Y;
  const segments: PulseSegment[] = [];
  for (let i = 0; i < layers.length; i += 1) {
    const { layer, value } = layers[i];
    const height = Math.max((value / total) * fullHeight, minSeg);
    const y = cursor - height;
    segments.push({
      key: layer.key,
      colorKey: layer.colorKey,
      y,
      height,
      isTop: i === layers.length - 1,
    });
    cursor = y;
  }
  return segments;
}

/** Top y of a step bar (or the stub top for zero-token steps). */
export function pulseBarTop(segments: readonly PulseSegment[]): number {
  return segments.length > 0 ? segments[segments.length - 1].y : PULSE_BASE_Y - 2;
}

export function stepMetaBits(step: Step): string {
  const bits: string[] = [`${fmtTokens(stepTotal(step))} tokens`];
  if (typeof step.firstTokenMs === 'number' && Number.isFinite(step.firstTokenMs)) {
    bits.push(`TTFT ${fmtDuration(step.firstTokenMs)}`);
  }
  if (typeof step.outputSpeed === 'number' && Number.isFinite(step.outputSpeed)) {
    bits.push(fmtSpeed(step.outputSpeed));
  }
  return bits.join(' · ');
}

/** Compact "TTFT · speed" caption used in the chronology rows. */
export function stepSpeedBits(step: Step): string {
  const bits: string[] = [];
  if (typeof step.firstTokenMs === 'number' && Number.isFinite(step.firstTokenMs)) {
    bits.push(fmtDuration(step.firstTokenMs));
  }
  if (typeof step.outputSpeed === 'number' && Number.isFinite(step.outputSpeed)) {
    bits.push(fmtSpeed(step.outputSpeed));
  }
  return bits.join(' · ');
}

export interface ToolChipList {
  visible: string[];
  more: number;
}

export function toolChipList(names: readonly string[] | null | undefined, max = 3): ToolChipList {
  const list = Array.isArray(names) ? names.filter((n) => typeof n === 'string' && n.length > 0) : [];
  return { visible: list.slice(0, max), more: Math.max(0, list.length - max) };
}
