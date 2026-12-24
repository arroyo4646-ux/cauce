/// <reference types="jest" />

import { getDemoSnapshot } from '../../../data/demo';
import { DARK } from '../../../theme';
import type { HeatCell, HourlyPoint, WeeklyPoint } from '../../../types';
import {
  buildHeatGrid,
  computeHourlyStats,
  computeTide,
  heatCellFill,
  heatRamp,
  mixHex,
  normalizeHourly,
  pad2,
  pctWidth,
  tideBarColor,
  weeklyPeak,
} from '../InsightsSupport';

function hourlyPoint(hour: number, totalTokens: number, extra: Partial<HourlyPoint> = {}): HourlyPoint {
  return {
    hour,
    totalTokens,
    inputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    steps: 0,
    prompts: 0,
    ...extra,
  };
}

describe('helpers de formato y color', () => {
  it('pad2 y pctWidth', () => {
    expect(pad2(0)).toBe('00');
    expect(pad2(5)).toBe('05');
    expect(pad2(23)).toBe('23');
    expect(pad2(24)).toBe('00');
    expect(pad2(-1)).toBe('23');
    expect(pctWidth(0.5)).toBe('50%');
    expect(pctWidth(0)).toBe('0%');
    expect(pctWidth(1)).toBe('100%');
    expect(pctWidth(1.5)).toBe('100%');
    expect(pctWidth(-1)).toBe('0%');
    expect(pctWidth(Number.NaN)).toBe('0%');
  });

  it('mixHex interpola en RGB, limita y cae al destino si el hex es inválido', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#ff0000', '#0000ff', 0.5)).toBe('#800080');
    expect(mixHex('#000000', '#ffffff', -1)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 2)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', Number.NaN)).toBe('#000000');
    expect(mixHex('#zzzzzz', '#123456', 0.5)).toBe('#123456');
    expect(mixHex('#fff', '#000000', 0.5)).toBe('#000000');
  });

  it('tideBarColor aplica los umbrales discretos', () => {
    expect(tideBarColor(0, DARK)).toBe(DARK.teal);
    expect(tideBarColor(0.34, DARK)).toBe(DARK.teal);
    expect(tideBarColor(0.35, DARK)).toBe(DARK.aqua);
    expect(tideBarColor(0.61, DARK)).toBe(DARK.aqua);
    expect(tideBarColor(0.62, DARK)).toBe(DARK.amber);
    expect(tideBarColor(0.85, DARK)).toBe(DARK.amber);
    expect(tideBarColor(0.86, DARK)).toBe(DARK.coral);
    expect(tideBarColor(1, DARK)).toBe(DARK.coral);
    expect(tideBarColor(Number.NaN, DARK)).toBe(DARK.teal);
    expect(tideBarColor(5, DARK)).toBe(DARK.coral);
  });

  it('heatRamp recorre teal → aqua → amber → coral', () => {
    expect(heatRamp(0, DARK)).toBe(DARK.teal.toLowerCase());
    expect(heatRamp(0.5, DARK)).toBe(DARK.aqua.toLowerCase());
    expect(heatRamp(0.85, DARK)).toBe(DARK.amber.toLowerCase());
    expect(heatRamp(1, DARK)).toBe(DARK.coral.toLowerCase());
    expect(heatRamp(Number.NaN, DARK)).toBe(DARK.teal.toLowerCase());
    expect(heatRamp(-1, DARK)).toBe(DARK.teal.toLowerCase());
    expect(heatRamp(2, DARK)).toBe(DARK.coral.toLowerCase());
    expect(heatRamp(0.25, DARK)).toBe(mixHex(DARK.teal, DARK.aqua, 0.5));
  });

  it('heatCellFill usa el track para celdas vacías y opacidad creciente', () => {
    expect(heatCellFill(0, 100, DARK)).toEqual({ fill: DARK.track, fillOpacity: 1 });
    expect(heatCellFill(50, 0, DARK)).toEqual({ fill: DARK.track, fillOpacity: 1 });
    expect(heatCellFill(-5, 100, DARK)).toEqual({ fill: DARK.track, fillOpacity: 1 });

    const maxCell = heatCellFill(100, 100, DARK);
    expect(maxCell.fill).toBe(DARK.coral.toLowerCase());
    expect(maxCell.fillOpacity).toBe(1);

    const quarter = heatCellFill(25, 100, DARK);
    expect(quarter.fill).toBe(heatRamp(0.25, DARK));
    expect(quarter.fillOpacity).toBeCloseTo(0.45 + 0.55 * (0.25 * 2.2), 5);
  });
});

describe('normalizeHourly y computeTide', () => {
  it('normalizeHourly rellena 24 horas y suma duplicados ignorando inválidos', () => {
    const empty = normalizeHourly(null);
    expect(empty).toHaveLength(24);
    expect(empty[0]).toMatchObject({ hour: 0, totalTokens: 0, steps: 0, prompts: 0 });
    expect(empty[23].hour).toBe(23);

    const normalized = normalizeHourly([
      hourlyPoint(2, 10, { inputTokens: 3, steps: 1 }),
      hourlyPoint(2, 5, { inputTokens: 2, prompts: 4 }),
      hourlyPoint(24, 999),
      hourlyPoint(-1, 999),
      hourlyPoint(Number.NaN, 999),
      { ...hourlyPoint(5, 0), totalTokens: Number.NaN },
    ]);
    expect(normalized[2].totalTokens).toBe(15);
    expect(normalized[2].inputTokens).toBe(5);
    expect(normalized[2].steps).toBe(1);
    expect(normalized[2].prompts).toBe(4);
    expect(normalized[5].totalTokens).toBe(0);
  });

  it('computeTide calcula total, pico y ventana activa circular', () => {
    const stats = computeTide([
      hourlyPoint(9, 20),
      hourlyPoint(10, 100),
      hourlyPoint(11, 50),
    ]);
    expect(stats.total).toBe(170);
    expect(stats.peakHour).toBe(10);
    expect(stats.peakValue).toBe(100);
    expect(stats.activeStart).toBe(9);
    expect(stats.activeLabel).toBe('09–12 h');
    expect(stats.totals[10]).toBe(100);

    const wraparound = computeTide([
      hourlyPoint(23, 50),
      hourlyPoint(0, 50),
      hourlyPoint(1, 10),
    ]);
    expect(wraparound.activeStart).toBe(23);
    expect(wraparound.activeLabel).toBe('23–02 h');
  });

  it('computeTide prefiere el hint de pico en empate y valida el hint', () => {
    const hourly = [hourlyPoint(3, 100), hourlyPoint(5, 100)];
    expect(computeTide(hourly).peakHour).toBe(3);
    expect(computeTide(hourly, { peakHour: 5 }).peakHour).toBe(5);
    expect(computeTide(hourly, { peakHour: 4 }).peakHour).toBe(3);
    expect(computeTide(hourly, { peakHour: 24 }).peakHour).toBe(3);
    expect(computeTide(hourly, { peakHour: 3.5 }).peakHour).toBe(3);
  });

  it('computeTide sin actividad usa el total de resumen y devuelve pico nulo', () => {
    const stats = computeTide(undefined, { totalTokens: 420, peakHour: 4 });
    expect(stats.total).toBe(420);
    expect(stats.peakHour).toBeNull();
    expect(stats.peakValue).toBe(0);
    expect(stats.activeStart).toBeNull();
    expect(stats.activeLabel).toBe('—');
    expect(stats.hourly).toHaveLength(24);
  });

  it('computeHourlyStats con el snapshot demo coincide con el resumen', () => {
    const snapshot = getDemoSnapshot('all');
    const stats = computeHourlyStats(snapshot);
    expect(stats.total).toBe(snapshot.summary.totalTokens);
    expect(stats.totals).toHaveLength(24);
    expect(stats.peakHour).toBe(snapshot.summary.peakHour);
    expect(stats.peakValue).toBe(164_558_835);
    expect(stats.activeStart).not.toBeNull();
    expect(stats.activeLabel).toMatch(/^\d{2}–\d{2} h$/);
  });
});

describe('weeklyPeak y buildHeatGrid', () => {
  it('weeklyPeak elige el día con más tokens e ignora inválidos', () => {
    expect(weeklyPeak(null)).toBeNull();
    expect(weeklyPeak([])).toBeNull();
    const weekly: WeeklyPoint[] = [
      { weekday: 1, totalTokens: 10, steps: 1 },
      { weekday: 2, totalTokens: 30, steps: 1 },
      { weekday: 3, totalTokens: 30, steps: 1 },
      { weekday: 9, totalTokens: 999, steps: 1 },
    ];
    expect(weeklyPeak(weekly)).toBe(2);
    const snapshot = getDemoSnapshot('all');
    expect(weeklyPeak(snapshot.weekly)).toBe(4);
  });

  it('buildHeatGrid construye una malla 7×24 densa con máximo y pico', () => {
    const empty = buildHeatGrid(null);
    expect(empty.grid).toHaveLength(7);
    expect(empty.grid[0]).toHaveLength(24);
    expect(empty.grid[6][23]).toEqual({ weekday: 6, hour: 23, totalTokens: 0, steps: 0 });
    expect(empty.max).toBe(0);
    expect(empty.peak).toEqual({ weekday: 0, hour: 0, totalTokens: 0, steps: 0 });

    const cells: HeatCell[] = [
      { weekday: 0, hour: 1, totalTokens: 10, steps: 2 },
      { weekday: 0, hour: 1, totalTokens: 5, steps: 1 },
      { weekday: 4, hour: 15, totalTokens: 90, steps: 7 },
      { weekday: 8, hour: 2, totalTokens: 999, steps: 1 },
    ];
    const built = buildHeatGrid(cells);
    expect(built.grid[0][1].totalTokens).toBe(15);
    expect(built.grid[0][1].steps).toBe(3);
    expect(built.max).toBe(90);
    expect(built.peak).toEqual({ weekday: 4, hour: 15, totalTokens: 90, steps: 7 });

    const snapshot = getDemoSnapshot('all');
    const demoGrid = buildHeatGrid(snapshot.heatmap);
    expect(demoGrid.max).toBeGreaterThan(0);
    expect(demoGrid.grid.flat().reduce((sum, cell) => sum + cell.totalTokens, 0)).toBe(snapshot.summary.totalTokens);
  });
});
