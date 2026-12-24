/// <reference types="jest" />

import { getDemoSnapshot } from '../../../data/demo';
import { fmtCurrency, fmtDuration, fmtPercent, fmtSpeed } from '../../../format';
import { DARK, LIGHT } from '../../../theme';
import type { SeriesPoint, Snapshot } from '../../../types';
import {
  CAUCE_LAYERS,
  CHART_HEIGHT,
  STRAND_LAYERS,
  buildBoundaries,
  buildVitals,
  cauceLayerValues,
  cauceLayout,
  computeCauceStats,
  hourX,
  indexFromLocationX,
  latestSessionActivityAt,
  layerColor,
  layerGradientStops,
  layerStroke,
  mixHex,
  modelShortNameOf,
  monotonePath,
  projectNameOf,
  shortHourLabel,
  stackedAreaPath,
  valueY,
} from '../HomeSupport';

function seriesPoint(partial: Partial<SeriesPoint>): SeriesPoint {
  return {
    t: 0,
    label: '',
    totalTokens: 0,
    inputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    cost: 0,
    sessions: 0,
    prompts: 0,
    steps: 0,
    toolCalls: 0,
    avgFirstTokenMs: null,
    ...partial,
  };
}

describe('capas de El Cauce', () => {
  it('define las cinco capas en orden de apilado', () => {
    expect(CAUCE_LAYERS.map((l) => l.key)).toEqual([
      'cacheReadTokens',
      'cacheWriteTokens',
      'inputTokens',
      'reasoningTokens',
      'outputTokens',
    ]);
    expect(STRAND_LAYERS).toHaveLength(5);
    expect(layerColor(DARK, CAUCE_LAYERS[0])).toBe(DARK.tokenCache);
    expect(layerColor(LIGHT, STRAND_LAYERS[4])).toBe(LIGHT.tokenOutput);
  });

  it('cauceLayerValues sanea valores negativos o no finitos', () => {
    const rows = cauceLayerValues([
      seriesPoint({
        cacheReadTokens: 10,
        cacheWriteTokens: -5,
        inputTokens: Number.NaN,
        reasoningTokens: 3,
        outputTokens: 7,
      }),
    ]);
    expect(rows).toEqual([[10, 0, 0, 3, 7]]);
  });

  it('computeCauceStats calcula totales, pico, último activo y caché', () => {
    const points = [
      seriesPoint({ cacheReadTokens: 40, inputTokens: 10 }),
      seriesPoint({ cacheReadTokens: 0, inputTokens: 0 }),
      seriesPoint({ cacheReadTokens: 60, outputTokens: 40 }),
    ];
    const stats = computeCauceStats(points);
    expect(stats.totals).toEqual([50, 0, 100]);
    expect(stats.total).toBe(150);
    expect(stats.maxTotal).toBe(100);
    expect(stats.peakIndex).toBe(2);
    expect(stats.peakValue).toBe(100);
    expect(stats.latestIndex).toBe(2);
    expect(stats.cacheShare).toBeCloseTo(100 / 150, 5);

    const empty = computeCauceStats([]);
    expect(empty).toEqual({
      totals: [],
      maxTotal: 1,
      total: 0,
      peakIndex: 0,
      peakValue: 0,
      latestIndex: -1,
      cacheShare: 0,
    });
  });

  it('computeCauceStats coincide con los totales del snapshot demo', () => {
    const snapshot = getDemoSnapshot('all');
    const stats = computeCauceStats(snapshot.series.points);
    expect(stats.total).toBe(snapshot.summary.totalTokens);
    expect(stats.totals).toHaveLength(snapshot.series.points.length);
    expect(stats.peakValue).toBeGreaterThan(0);
    expect(stats.cacheShare).toBeGreaterThan(0);
    expect(stats.cacheShare).toBeLessThan(1);
  });

  it('buildBoundaries acumula capas desde la base', () => {
    const rows = buildBoundaries([
      [1, 2, 3, 4, 5],
      [10, 0, 0, 0, 0],
    ]);
    expect(rows).toHaveLength(6);
    expect(rows[0]).toEqual([0, 0]);
    expect(rows[1]).toEqual([1, 10]);
    expect(rows[5]).toEqual([15, 10]);
    expect(buildBoundaries([])).toEqual([[], [], [], [], [], []]);
  });

  it('shortHourLabel extrae la hora o usa el índice', () => {
    expect(shortHourLabel('09:00', 4)).toBe('09');
    expect(shortHourLabel('9 h', 4)).toBe('09');
    expect(shortHourLabel('hora', 4)).toBe('04');
    expect(shortHourLabel(undefined, 12)).toBe('12');
    expect(shortHourLabel('', 3)).toBe('03');
  });
});

describe('geometría del gráfico', () => {
  it('cauceLayout respeta márgenes y un ancho mínimo de 180', () => {
    const narrow = cauceLayout(100, 24);
    expect(narrow.width).toBe(180);
    expect(narrow.plotLeft).toBe(42);
    expect(narrow.plotRight).toBe(170);
    expect(narrow.plotTop).toBe(10);
    expect(narrow.plotBottom).toBe(CHART_HEIGHT - 24);
    expect(narrow.plotW).toBe(128);
    expect(narrow.plotH).toBe(CHART_HEIGHT - 34);

    const wide = cauceLayout(400, 12);
    expect(wide.plotW).toBe(400 - 42 - 10);
    expect(wide.plotH).toBe(212 - 10 - 24);

    const tiny = cauceLayout(300, 12, 20);
    expect(tiny.plotBottom).toBe(11);
    expect(tiny.plotH).toBe(1);
  });

  it('hourX, valueY e indexFromLocationX convierten entre datos y píxeles', () => {
    const layout = cauceLayout(300, 5);
    expect(hourX(0, layout)).toBe(layout.plotLeft);
    expect(hourX(4, layout)).toBe(layout.plotRight);
    expect(hourX(99, layout)).toBe(layout.plotRight);
    expect(hourX(-2, layout)).toBe(layout.plotLeft);
    expect(hourX(2, cauceLayout(300, 1))).toBe(layout.plotLeft);

    expect(valueY(0, 100, layout)).toBe(layout.plotBottom);
    expect(valueY(-5, 100, layout)).toBe(layout.plotBottom);
    expect(valueY(100, 100, layout)).toBeCloseTo(layout.plotBottom - layout.plotH * 0.93, 5);
    expect(valueY(50, 100, layout)).toBeCloseTo(layout.plotBottom - layout.plotH * 0.465, 5);

    expect(indexFromLocationX(layout.plotLeft, layout)).toBe(0);
    expect(indexFromLocationX(layout.plotRight, layout)).toBe(4);
    expect(indexFromLocationX(layout.plotRight + 200, layout)).toBe(4);
    expect(indexFromLocationX(layout.plotLeft - 200, layout)).toBe(0);
    expect(indexFromLocationX((layout.plotLeft + layout.plotRight) / 2, layout)).toBe(2);
    expect(indexFromLocationX(123, cauceLayout(300, 1))).toBe(0);
  });

  it('monotonePath y stackedAreaPath generan trazados SVG estables', () => {
    expect(monotonePath([])).toBe('');
    expect(monotonePath([{ x: 1, y: 2 }])).toBe('M1 2');

    const flat = monotonePath([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
    ]);
    expect(flat).toBe('M0 0 C3.33 0 6.67 0 10 0 C13.33 0 16.67 0 20 0');
    expect(flat.match(/C/g)).toHaveLength(2);

    const line = monotonePath([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
    ]);
    expect(line).toBe('M0 0 C3.33 3.33 6.67 6.67 10 10');

    expect(stackedAreaPath([], [])).toBe('');
    const area = stackedAreaPath(
      [
        { x: 0, y: 10 },
        { x: 10, y: 10 },
      ],
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
    );
    expect(area.startsWith('M0 10')).toBe(true);
    expect(area.endsWith(' Z')).toBe(true);
    expect(area).toContain('L');
    expect(area.match(/C/g)).toHaveLength(2);
  });
});

describe('colores y degradados', () => {
  it('mixHex del gráfico soporta hex de 3 y 6 dígitos y cae a "a" si falla', () => {
    expect(mixHex('#000', '#fff', 0.5)).toBe('#808080');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#ff0000', '#0000ff', 0.5)).toBe('#800080');
    expect(mixHex('#000000', '#ffffff', -1)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 2)).toBe('#ffffff');
    expect(mixHex('nope', '#ffffff', 0.5)).toBe('nope');
  });

  it('layerGradientStops y layerStroke dependen del modo', () => {
    const cache = CAUCE_LAYERS[0];
    const darkStops = layerGradientStops(DARK, cache);
    expect(darkStops.map((s) => s.offset)).toEqual([0, 0.52, 1]);
    expect(darkStops.map((s) => s.opacity)).toEqual([0.88, 0.58, 0.25]);
    expect(darkStops[1].color).toBe(DARK.tokenCache);
    expect(darkStops[2].color).toBe(DARK.bgMid);
    expect(darkStops[0].color).toBe(mixHex(DARK.tokenCache, '#D8FFF9', 0.24));

    const lightStops = layerGradientStops(LIGHT, cache);
    expect(lightStops[0].color).toBe(mixHex(LIGHT.tokenCache, '#D8FFF9', 0.05));

    const input = CAUCE_LAYERS[2];
    const inputStops = layerGradientStops(DARK, input);
    expect(inputStops.map((s) => s.offset)).toEqual([0, 0.55, 1]);
    expect(inputStops.map((s) => s.opacity)).toEqual([0.95, 0.8, 0.58]);
    expect(inputStops[0].color).toBe(mixHex(DARK.tokenInput, '#FFFFFF', 0.22));
    expect(inputStops[1].color).toBe(DARK.tokenInput);
    expect(inputStops[2].color).toBe(DARK.tokenInput);

    expect(layerStroke(DARK, input)).toEqual({
      color: mixHex(DARK.tokenInput, '#FFFFFF', 0.42),
      opacity: 0.92,
    });
    expect(layerStroke(LIGHT, input)).toEqual({
      color: mixHex(LIGHT.tokenInput, '#FFFFFF', 0.06),
      opacity: 0.86,
    });
  });
});

describe('vitales y helpers de sesión', () => {
  it('buildVitals arma las cinco tarjetas con los formateadores', () => {
    const snapshot = getDemoSnapshot('all');
    const vitals = buildVitals(DARK, snapshot);
    expect(vitals.map((v) => v.key)).toEqual(['cache', 'ttft', 'speed', 'cost', 'tools']);
    expect(vitals.map((v) => v.label)).toEqual(['Caché', 'TTFT', 'Salida', 'Coste', 'Herramientas']);
    expect(vitals[0].value).toBe(fmtPercent(snapshot.summary.cacheHitRate));
    expect(vitals[1].value).toBe(fmtDuration(snapshot.summary.medianFirstTokenMs));
    expect(vitals[2].value).toBe(fmtSpeed(snapshot.summary.medianOutputSpeed));
    expect(vitals[3].value).toBe(fmtCurrency(snapshot.summary.cost));
    expect(vitals[4].value).toBe(fmtPercent(snapshot.summary.toolSuccessRate));
    expect(vitals[4].caption).toBe(`éxito · ${snapshot.summary.toolCalls} llamadas`);
    expect(vitals.every((v) => v.width > 0 && v.color.length > 0)).toBe(true);
  });

  it('latestSessionActivityAt devuelve la sesión más reciente', () => {
    const snapshot = getDemoSnapshot('all');
    expect(latestSessionActivityAt(snapshot)).toBe(snapshot.sessions[0].updatedAt);
    const weird = {
      ...snapshot,
      sessions: [
        { ...snapshot.sessions[0], updatedAt: Number.NaN },
        { ...snapshot.sessions[0], updatedAt: 100 },
        { ...snapshot.sessions[0], updatedAt: 200 },
      ],
    } as Snapshot;
    expect(latestSessionActivityAt(weird)).toBe(200);
    expect(latestSessionActivityAt({ ...snapshot, sessions: [] } as Snapshot)).toBeNull();
  });

  it('projectNameOf y modelShortNameOf aplican valores por defecto', () => {
    expect(projectNameOf({ project: { name: '  cauce-ios  ' } })).toBe('cauce-ios');
    expect(projectNameOf({ project: { name: '   ' } })).toBe('Sin proyecto');
    expect(projectNameOf({ project: null })).toBe('Sin proyecto');
    expect(projectNameOf({})).toBe('Sin proyecto');

    expect(modelShortNameOf({ model: { shortName: ' V4.1 Flash ', name: 'DeepSeek V4.1 Flash' } })).toBe('V4.1 Flash');
    expect(modelShortNameOf({ model: { shortName: ' ', name: 'DeepSeek V4.1 Flash' } })).toBe('DeepSeek V4.1 Flash');
    expect(modelShortNameOf({ model: null })).toBe('Modelo');
  });
});
