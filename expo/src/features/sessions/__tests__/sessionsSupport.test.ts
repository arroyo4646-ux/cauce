/// <reference types="jest" />

import { getDemoDetail, getDemoSnapshot } from '../../../data/demo';
import { DARK } from '../../../theme';
import type { SessionSummary, Snapshot, Step, ToolUsage } from '../../../types';
import {
  SCOPE_OPTIONS,
  buildModelChips,
  compositionAriaLabel,
  compositionBarWeights,
  compositionRows,
  countLabel,
  filterSessions,
  groupSessionsByDay,
  isSubagentSession,
  maxStepTotal,
  modelFilterKey,
  nonNeg,
  offlineStripText,
  pulseBarTop,
  pulseGeometry,
  pulseIndexAt,
  pulseSegments,
  queryTokens,
  rangeSpanLabel,
  resolveDetailTimeZone,
  sessionDateRange,
  sessionHaystack,
  sessionsSubtitle,
  statusPalette,
  stepMetaBits,
  stepSpeedBits,
  stepTotal,
  tallestStepIndex,
  toolCaption,
  toolChipList,
  toolDisplay,
  toolSuccessRate,
} from '../sessionsSupport';

const allSnapshot = getDemoSnapshot('all');
const allSessions = allSnapshot.sessions;

function sessionWith(overrides: Partial<SessionSummary>): SessionSummary {
  return {
    ...allSessions[0],
    ...overrides,
  };
}

describe('filtros de sesiones', () => {
  it('expone las opciones de alcance', () => {
    expect(SCOPE_OPTIONS.map((o) => o.key)).toEqual(['all', 'main', 'sub']);
    expect(SCOPE_OPTIONS[2].label).toBe('Subagentes');
  });

  it('modelFilterKey usa shortName, name o id y agrupa variantes con el mismo nombre', () => {
    expect(modelFilterKey({ id: 'a', name: 'DeepSeek V4.1 Flash', shortName: 'V4.1 Flash' })).toBe('V4.1 Flash');
    expect(modelFilterKey({ id: 'a', name: 'DeepSeek V4.1 Flash' })).toBe('DeepSeek V4.1 Flash');
    expect(modelFilterKey({ id: 'deepseek-v4.1-flash' })).toBe('deepseek-v4.1-flash');
    expect(modelFilterKey(null)).toBe('—');
    expect(modelFilterKey(undefined)).toBe('—');

    // Dos modelos con distinto id/provider/variant pero mismo shortName comparten clave.
    const a = sessionWith({
      id: 's1',
      model: { id: 'm-provider-a', providerID: 'p1', variant: 'max', name: 'DeepSeek V4.1 Flash', shortName: 'V4.1 Flash' },
    });
    const b = sessionWith({
      id: 's2',
      model: { id: 'm-provider-b', providerID: 'p2', variant: 'free', name: 'DeepSeek V4.1 Flash', shortName: 'V4.1 Flash' },
    });
    expect(modelFilterKey(a.model)).toBe(modelFilterKey(b.model));
    const filtered = filterSessions([a, b], [], 'all', 'V4.1 Flash');
    expect(filtered.map((s) => s.id)).toEqual(['s1', 's2']);
  });

  it('sessionHaystack y queryTokens ignoran acentos y mayúsculas', () => {
    const session = sessionWith({
      title: 'Añadir validación del TOKEN',
      project: { id: 'p', name: 'Cauce iOS' },
      model: { id: 'hyde', providerID: 'p', name: 'HY4 Flash', shortName: 'HY4' },
      agent: 'build',
      isSubagent: false,
    });
    const haystack = sessionHaystack(session);
    expect(haystack).toContain('anadir validacion del token');
    expect(haystack).toContain('cauce ios');
    expect(haystack).toContain('hy4');
    expect(queryTokens('  Validación   TOKEN ')).toEqual(['validacion', 'token']);
    expect(queryTokens('   ')).toEqual([]);

    const sub = sessionWith({ title: 'x', isSubagent: true });
    expect(sessionHaystack(sub)).toContain('subagente');
  });

  it('filterSessions separa principales y subagentes', () => {
    const main = filterSessions(allSessions, [], 'main', null);
    const sub = filterSessions(allSessions, [], 'sub', null);
    const all = filterSessions(allSessions, [], 'all', null);

    expect(all).toHaveLength(allSessions.length);
    expect(main).toHaveLength(allSessions.length - 2);
    expect(sub.map((s) => s.id).sort()).toEqual(['ses_demo_0002', 'ses_demo_0004']);
    expect(main.every((s) => !isSubagentSession(s))).toBe(true);
    expect(sub.every((s) => isSubagentSession(s))).toBe(true);
  });

  it('isSubagentSession detecta isSubagent o parentID', () => {
    expect(isSubagentSession(sessionWith({ isSubagent: false, parentID: null }))).toBe(false);
    expect(isSubagentSession(sessionWith({ isSubagent: true, parentID: null }))).toBe(true);
    expect(isSubagentSession(sessionWith({ isSubagent: false, parentID: 'padre' }))).toBe(true);
  });

  it('filterSessions exige que aparezcan todos los tokens', () => {
    const filtered = filterSessions(allSessions, queryTokens('stripe'), 'all', null);
    expect(filtered.map((s) => s.id)).toEqual(['ses_demo_0003', 'ses_demo_0004']);

    const narrowed = filterSessions(allSessions, queryTokens('referencias stripe'), 'all', null);
    expect(narrowed.map((s) => s.id)).toEqual(['ses_demo_0004']);

    const noMatch = filterSessions(allSessions, queryTokens('inexistente'), 'all', null);
    expect(noMatch).toEqual([]);
  });

  it('filterSessions combina alcance, modelo y texto', () => {
    const gptSub = filterSessions(allSessions, queryTokens('stripe'), 'sub', 'GPT-6 Luna');
    expect(gptSub.map((s) => s.id)).toEqual(['ses_demo_0004']);

    const wrongModel = filterSessions(allSessions, [], 'all', 'HY4');
    expect(wrongModel.every((s) => modelFilterKey(s.model) === 'HY4')).toBe(true);
    expect(wrongModel.length).toBeGreaterThan(0);
  });

  it('filterSessions ordena por updatedAt descendente con id como desempate', () => {
    const a = sessionWith({ id: 'b', updatedAt: 1000, isSubagent: false, parentID: null });
    const b = sessionWith({ id: 'a', updatedAt: 1000, isSubagent: false, parentID: null });
    const c = sessionWith({ id: 'c', updatedAt: 2000, isSubagent: false, parentID: null });
    const sorted = filterSessions([a, b, c], [], 'all', null);
    expect(sorted.map((s) => s.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('buildModelChips', () => {
  it('deduplica por etiqueta y limita a los 5 primeros modelos', () => {
    const snapshot = {
      ...allSnapshot,
      models: [
        { ...allSnapshot.models[0], shortName: 'Repetido' },
        { ...allSnapshot.models[1], shortName: 'Repetido' },
        ...allSnapshot.models.slice(2),
      ],
    } as unknown as Snapshot;
    const chips = buildModelChips(snapshot, null);
    expect(chips).toHaveLength(5);
    const ids = chips.map((c) => c.id);
    expect(new Set(ids).size).toBe(5);
    expect(ids.filter((id) => id === 'Repetido')).toHaveLength(1);
    expect(chips.every((c) => c.label === c.id)).toBe(true);
  });

  it('añade el modelo seleccionado aunque quede fuera del top 5', () => {
    const snapshot = allSnapshot;
    const beyondTop = snapshot.models[6];
    const key = modelFilterKey(beyondTop);
    const chips = buildModelChips(snapshot, key);
    expect(chips).toHaveLength(6);
    expect(chips[chips.length - 1]).toEqual({ id: key, label: key });

    const withinTop = buildModelChips(snapshot, modelFilterKey(snapshot.models[0]));
    expect(withinTop).toHaveLength(5);
  });

  it('devuelve vacío sin snapshot y tolera modelos sin etiqueta', () => {
    expect(buildModelChips(undefined, 'HY4')).toEqual([]);
    const empty = { ...allSnapshot, models: [] } as unknown as Snapshot;
    expect(buildModelChips(empty, 'HY4')).toEqual([{ id: 'HY4', label: 'HY4' }]);
  });
});

describe('cabecera y agrupación de sesiones', () => {
  it('countLabel singular/plural y valores no finitos', () => {
    expect(countLabel(1, 'sesión', 'sesiones')).toBe('1 sesión');
    expect(countLabel(25, 'sesión', 'sesiones')).toBe('25 sesiones');
    expect(countLabel(Number.NaN, 'fallo', 'fallos')).toBe('0 fallos');
  });

  it('rangeSpanLabel usa la zona horaria del snapshot', () => {
    expect(rangeSpanLabel(getDemoSnapshot('today'))).toBe('23 dic');
    expect(rangeSpanLabel(getDemoSnapshot('7d'))).toBe('17 dic–23 dic');
    expect(rangeSpanLabel(getDemoSnapshot('all'))).toBe('25 sep–23 dic');
  });

  it('sessionsSubtitle cubre carga, error, total y singular', () => {
    expect(sessionsSubtitle(undefined, true, '7d', undefined)).toBe('Cargando sesiones…');
    expect(sessionsSubtitle(undefined, false, '7d', 'boom')).toBe('7 días · sin datos');
    expect(sessionsSubtitle(getDemoSnapshot('all'), false, 'all', undefined)).toBe('76 sesiones · 25 sep–23 dic');
    const one = { ...allSnapshot, sessionTotal: 1, sessions: [allSessions[0]] } as Snapshot;
    expect(sessionsSubtitle(one, false, 'all', undefined)).toBe('1 sesión · 25 sep–23 dic');
    const fallback = { ...allSnapshot, sessionTotal: Number.NaN } as Snapshot;
    expect(sessionsSubtitle(fallback, false, 'all', undefined)).toContain(`${allSessions.length} sesiones`);
  });

  it('groupSessionsByDay agrupa Hoy, Ayer, Esta semana y Anteriores', () => {
    const snapshot = getDemoSnapshot('all');
    const tz = snapshot.range.timezone;
    const now = snapshot.generatedAt;
    const DAY = 86_400_000;
    const sessions = [
      sessionWith({ id: 'hoy', updatedAt: now }),
      sessionWith({ id: 'ayer', updatedAt: now - DAY }),
      sessionWith({ id: 'semana', updatedAt: now - 3 * DAY }),
      sessionWith({ id: 'antiguo', updatedAt: now - 10 * DAY }),
    ];
    const groups = groupSessionsByDay(sessions, snapshot);
    expect(groups.map((g) => g.key)).toEqual(['hoy', 'ayer', 'semana', 'anteriores']);
    expect(groups.map((g) => g.label)).toEqual(['Hoy', 'Ayer', 'Esta semana', 'Anteriores']);
    expect(groups.map((g) => g.items.map((s) => s.id))).toEqual([['hoy'], ['ayer'], ['semana'], ['antiguo']]);
    expect(tz).toBe('Europe/Madrid');

    // Los grupos vacíos se eliminan.
    const onlyToday = groupSessionsByDay([sessionWith({ id: 'hoy', updatedAt: now })], snapshot);
    expect(onlyToday.map((g) => g.key)).toEqual(['hoy']);
  });

  it('offlineStripText usa lastSyncAt o el generatedAt del snapshot', () => {
    const snapshot = getDemoSnapshot('all');
    const now = snapshot.generatedAt + 5 * 60_000;
    expect(offlineStripText(null, snapshot, now)).toBe('Sin conexión · últimos datos de hace 5 min');
    expect(offlineStripText(now - 2 * 60_000, snapshot, now)).toBe('Sin conexión · últimos datos de hace 2 min');
  });
});

describe('detalle: composición, herramientas y pasos', () => {
  it('nonNeg y resolveDetailTimeZone', () => {
    expect(nonNeg(5)).toBe(5);
    expect(nonNeg(0)).toBe(0);
    expect(nonNeg(-2)).toBe(0);
    expect(nonNeg(null)).toBe(0);
    expect(nonNeg(Number.NaN)).toBe(0);
    expect(resolveDetailTimeZone(null, '  ', 'Europe/Madrid')).toBe('Europe/Madrid');
    expect(resolveDetailTimeZone(undefined, null)).toBeTruthy();
  });

  it('sessionDateRange distingue mismo día, mismo instante y cruce de día', () => {
    const tz = 'Europe/Madrid';
    const start = Date.UTC(2026, 11, 23, 20, 12);
    const end = Date.UTC(2026, 11, 23, 20, 40);
    expect(sessionDateRange(sessionWith({ startedAt: start, updatedAt: end }), tz)).toBe(
      '23 dic · 21:12–21:40',
    );
    expect(sessionDateRange(sessionWith({ startedAt: start, updatedAt: start }), tz)).toBe('23 dic · 21:12');
    expect(
      sessionDateRange(sessionWith({ startedAt: start, updatedAt: Date.UTC(2026, 11, 24, 10, 5) }), tz),
    ).toBe('23 dic 21:12 – 24 dic 11:05');
    expect(sessionDateRange(sessionWith({ startedAt: Number.NaN, updatedAt: end }), tz)).toBe('—');
  });

  it('compositionRows y compositionBarWeights normalizan pesos', () => {
    const session = sessionWith({
      totalTokens: 1000,
      cacheReadTokens: 500,
      cacheWriteTokens: 100,
      inputTokens: 100,
      reasoningTokens: 100,
      outputTokens: 200,
    });
    const rows = compositionRows(session, DARK);
    expect(rows.map((r) => r.key)).toEqual(['cacheRead', 'cacheWrite', 'input', 'reasoning', 'output']);
    expect(rows.map((r) => r.label)).toEqual(['Caché', 'Caché escritura', 'Entrada', 'Razonamiento', 'Salida']);
    expect(rows[0].share).toBeCloseTo(0.5, 5);
    expect(rows[0].color).toBe(DARK.tokenCache);
    expect(compositionAriaLabel(rows)).toContain('Caché 50,0 %');

    const weights = compositionBarWeights(rows);
    expect(weights).toHaveLength(5);
    expect(weights.reduce((sum, w) => sum + w.weight, 0)).toBeCloseTo(1, 5);

    const noTokens = sessionWith({
      totalTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      inputTokens: 0,
      reasoningTokens: 0,
      outputTokens: 0,
    });
    expect(compositionBarWeights(compositionRows(noTokens, DARK))).toEqual([]);
  });

  it('toolSuccessRate y statusPalette', () => {
    expect(toolSuccessRate(sessionWith({ toolCalls: 0, toolSucceeded: 0, toolFailed: 0 }))).toBeNull();
    expect(toolSuccessRate(sessionWith({ toolCalls: 4, toolSucceeded: 3, toolFailed: 1 }))).toBeCloseTo(0.75, 5);
    expect(toolSuccessRate(sessionWith({ toolCalls: 2, toolSucceeded: 0, toolFailed: 0 }))).toBe(0);

    expect(statusPalette(DARK, 'aqua')).toEqual({ color: DARK.aqua, bg: DARK.aquaSoft });
    expect(statusPalette(DARK, 'amber')).toEqual({ color: DARK.amber, bg: DARK.amberSoft });
    expect(statusPalette(DARK, 'coral')).toEqual({ color: DARK.coral, bg: DARK.coralSoft });
    expect(statusPalette(DARK, 'muted')).toEqual({ color: DARK.muted, bg: DARK.panelFill });
  });

  it('toolDisplay y toolCaption calculan tasa y duración', () => {
    const tool: ToolUsage = {
      name: 'shell',
      calls: 18,
      succeeded: 17,
      failed: 1,
      successRate: 17 / 18,
      share: 0.5,
      avgDurationMs: 1500,
    };
    const display = toolDisplay(tool);
    expect(display.name).toBe('shell');
    expect(display.calls).toBe(18);
    expect(display.failed).toBe(1);
    expect(display.rate).toBeCloseTo(17 / 18, 5);
    expect(display.avgDurationMs).toBe(1500);
    expect(toolCaption(display)).toBe('94,4 % éxito · 1 fallo · media 1,5 s');

    const fallback = toolDisplay({
      name: 'read',
      calls: 4,
      succeeded: 2,
      failed: 1,
      successRate: Number.NaN,
      share: 0,
      avgDurationMs: null,
    });
    expect(fallback.rate).toBeCloseTo(0.5, 5);
    expect(fallback.avgDurationMs).toBeNull();
    expect(toolCaption({ ...fallback, failed: 2 })).toBe('50,0 % éxito · 2 fallos');
    expect(toolCaption({ ...fallback, failed: 0 })).toBe('50,0 % éxito · sin fallos');
  });

  it('stepTotal, maxStepTotal y tallestStepIndex', () => {
    const steps = getDemoDetail('ses_demo_live')?.steps ?? [];
    expect(steps.length).toBeGreaterThan(0);
    const max = maxStepTotal(steps);
    expect(max).toBeGreaterThan(0);
    expect(stepTotal(steps[0])).toBe(steps[0].totalTokens);
    const tallest = tallestStepIndex(steps);
    expect(stepTotal(steps[tallest])).toBe(max);

    // Si totalTokens falta, suma las capas.
    const fallbackStep = {
      ...steps[0],
      totalTokens: 0,
      inputTokens: 1,
      outputTokens: 2,
      reasoningTokens: 3,
      cacheReadTokens: 4,
      cacheWriteTokens: 5,
    } as Step;
    expect(stepTotal(fallbackStep)).toBe(15);
    expect(maxStepTotal([fallbackStep, { ...fallbackStep, totalTokens: 20 }])).toBe(20);
    expect(tallestStepIndex([])).toBe(0);
  });

  it('pulseGeometry, pulseIndexAt, pulseSegments y pulseBarTop', () => {
    expect(pulseGeometry(0, 10)).toEqual({ barW: 0, gap: 0, offsetX: 0 });
    expect(pulseGeometry(300, 0)).toEqual({ barW: 0, gap: 0, offsetX: 0 });

    const sparse = pulseGeometry(300, 2);
    expect(sparse.barW).toBe(28);
    expect(sparse.gap).toBe(2.5);
    expect(sparse.offsetX).toBeCloseTo((300 - (2 * 28 + 2.5)) / 2, 5);

    const dense = pulseGeometry(300, 200);
    expect(dense.barW).toBeGreaterThan(0);
    expect(dense.barW).toBeLessThan(2);
    expect(dense.offsetX).toBeGreaterThanOrEqual(0);

    const idx = pulseIndexAt(300 - 10, 300, 2);
    expect(idx).toBe(1);
    expect(pulseIndexAt(0, 300, 2)).toBe(0);
    expect(pulseIndexAt(50, 300, 0)).toBe(0);

    const step = getDemoDetail('ses_demo_live')?.steps[0] as Step;
    const segments = pulseSegments(step, 100);
    expect(segments.length).toBeGreaterThan(0);
    expect(segments[segments.length - 1].isTop).toBe(true);
    expect(segments.filter((s) => s.isTop)).toHaveLength(1);
    expect(segments.every((s) => s.height > 0)).toBe(true);
    expect(pulseBarTop(segments)).toBe(segments[segments.length - 1].y);
    expect(pulseBarTop([])).toBe(142);
    expect(pulseSegments(step, 0)).toEqual([]);

    const zero = { ...step, totalTokens: 0, inputTokens: 0, outputTokens: 0, reasoningTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    expect(pulseSegments(zero, 100)).toEqual([]);
  });

  it('stepMetaBits, stepSpeedBits y toolChipList', () => {
    const step = {
      totalTokens: 1500,
      firstTokenMs: 380,
      outputSpeed: 54.2,
      inputTokens: 0,
      outputTokens: 0,
      reasoningTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    } as Step;
    expect(stepMetaBits(step)).toBe('1,5 mil tokens · TTFT 380 ms · 54,2 tok/s');
    expect(stepSpeedBits(step)).toBe('380 ms · 54,2 tok/s');
    expect(stepMetaBits({ ...step, firstTokenMs: null, outputSpeed: null })).toBe('1,5 mil tokens');
    expect(stepSpeedBits({ ...step, firstTokenMs: null, outputSpeed: null })).toBe('');

    expect(toolChipList(['shell', 'read', 'edit', 'grep'])).toEqual({
      visible: ['shell', 'read', 'edit'],
      more: 1,
    });
    expect(toolChipList(['shell', '', 'read'], 5)).toEqual({ visible: ['shell', 'read'], more: 0 });
    expect(toolChipList(null)).toEqual({ visible: [], more: 0 });
  });
});
