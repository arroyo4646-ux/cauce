/// <reference types="jest" />

import {
  clamp,
  compactRangeLabel,
  computeMonthBudget,
  dateKey,
  fmtCurrency,
  fmtDateCaption,
  fmtDayAndTime,
  fmtDec,
  fmtDuration,
  fmtInt,
  fmtLeverage,
  fmtMinutes,
  fmtMonthYear,
  fmtPercent,
  fmtRelative,
  fmtShortDate,
  fmtSignedPercent,
  fmtSpeed,
  fmtTime,
  fmtTokens,
  fmtWeekdayLong,
  hourLabel,
  modelDisplayMeta,
  normalizeText,
  partsInTz,
  rangeChipLabels,
  rangeDateCaption,
  rangeHeaderLabel,
  weekdayLabel,
} from '../format';
import { getDemoSnapshot } from '../data/demo';

const TZ = 'Europe/Madrid';
// 2026-12-23 21:40 UTC = 22:40 in Madrid (Wednesday).
const NOW_MS = Date.UTC(2026, 11, 23, 21, 40, 0);

describe('fmtTokens', () => {
  it('compacta millones y miles de millones', () => {
    expect(fmtTokens(22_000_000)).toBe('22,0 M');
    expect(fmtTokens(1_620_000_000)).toBe('1,62 B');
    expect(fmtTokens(1_000_000_000)).toBe('1,00 B');
    expect(fmtTokens(150_000_000_000)).toBe('150,0 B');
    expect(fmtTokens(1_620_000_000, false)).toBe('1.620.000.000');
  });

  it('compacta miles y valores pequeños', () => {
    expect(fmtTokens(842_391)).toBe('842 mil');
    expect(fmtTokens(842.391)).toBe('842');
    expect(fmtTokens(12_345)).toBe('12,3 mil');
    expect(fmtTokens(1_500)).toBe('1,5 mil');
    expect(fmtTokens(999)).toBe('999');
    expect(fmtTokens(0)).toBe('0');
  });

  it('conserva el signo menos y maneja valores no finitos', () => {
    expect(fmtTokens(-1_500_000)).toBe('−1,5 M');
    expect(fmtTokens(-42)).toBe('−42');
    expect(fmtTokens(Number.NaN)).toBe('—');
    expect(fmtTokens(Number.POSITIVE_INFINITY)).toBe('—');
  });
});

describe('formateadores numéricos', () => {
  it('fmtPercent, fmtDec y fmtInt', () => {
    expect(fmtPercent(0.68663)).toBe('68,7 %');
    expect(fmtPercent(0.1234, 2)).toBe('12,34 %');
    expect(fmtPercent(Number.NaN)).toBe('—');
    expect(fmtDec(1234.5)).toBe('1234,5');
    expect(fmtDec(Number.NaN)).toBe('—');
    expect(fmtInt(12_345)).toBe('12.345');
    expect(fmtInt(1234)).toBe('1234');
    expect(fmtInt(Number.POSITIVE_INFINITY)).toBe('—');
  });

  it('fmtCurrency usa el formato es-ES y conserva el signo', () => {
    expect(fmtCurrency(3.912995)).toBe('$3,91');
    expect(fmtCurrency(12_345.5)).toBe('$12.345,50');
    expect(fmtCurrency(-3.5)).toBe('−$3,50');
    expect(fmtCurrency(Number.NaN)).toBe('—');
  });

  it('fmtSignedPercent redondea y muestra 0,0 % para deltas diminutos', () => {
    expect(fmtSignedPercent(0.034)).toBe('+3,4 %');
    expect(fmtSignedPercent(-0.0723)).toBe('−7,2 %');
    expect(fmtSignedPercent(0)).toBe('0,0 %');
    expect(fmtSignedPercent(0.0004)).toBe('0,0 %');
    expect(fmtSignedPercent(null)).toBe('—');
    expect(fmtSignedPercent(undefined)).toBe('—');
    expect(fmtSignedPercent(Number.NaN)).toBe('—');
  });

  it('fmtDuration elige la unidad adecuada', () => {
    expect(fmtDuration(null)).toBe('—');
    expect(fmtDuration(undefined)).toBe('—');
    expect(fmtDuration(Number.NaN)).toBe('—');
    expect(fmtDuration(950)).toBe('950 ms');
    expect(fmtDuration(1500)).toBe('1,5 s');
    expect(fmtDuration(65_000)).toBe('1 min 5 s');
    expect(fmtDuration(60_000)).toBe('1 min');
    expect(fmtDuration(3_600_000)).toBe('1 h');
    expect(fmtDuration(3_900_000)).toBe('1 h 5 min');
  });

  it('fmtSpeed, fmtMinutes y fmtLeverage', () => {
    expect(fmtSpeed(38.26)).toBe('38,3 tok/s');
    expect(fmtSpeed(null)).toBe('—');
    expect(fmtSpeed(undefined)).toBe('—');
    expect(fmtSpeed(Number.NaN)).toBe('—');
    expect(fmtMinutes(45)).toBe('45 min');
    expect(fmtMinutes(90)).toBe('1 h 30 min');
    expect(fmtMinutes(120)).toBe('2 h');
    expect(fmtMinutes(Number.NaN)).toBe('—');
    expect(fmtLeverage(3.25)).toBe('3,3×');
  });
});

describe('utilidades de texto', () => {
  it('clamp y normalizeText', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
    expect(normalizeText('  Sesión ÑOÑA  ')).toBe('sesion nona');
  });

  it('weekdayLabel, hourLabel y modelDisplayMeta', () => {
    expect(weekdayLabel(null)).toBe('—');
    expect(weekdayLabel(undefined)).toBe('—');
    expect(weekdayLabel(0)).toBe('Lunes');
    expect(weekdayLabel(6)).toBe('Domingo');
    expect(weekdayLabel(7)).toBe('Lunes');
    expect(weekdayLabel(-1)).toBe('Domingo');
    expect(hourLabel(7)).toBe('07:00');
    expect(hourLabel(24)).toBe('00:00');
    expect(hourLabel(-1)).toBe('23:00');
    expect(modelDisplayMeta({ providerID: 'opencode-go' })).toBe('opencode-go');
    expect(modelDisplayMeta({ providerID: 'opencode-go', variant: 'max' })).toBe('opencode-go · max');
    expect(modelDisplayMeta({ providerID: 'opencode', variant: 'default', isFree: true })).toBe(
      'opencode · default · gratis',
    );
  });
});

describe('fechas con zona horaria Europe/Madrid', () => {
  it('partsInTz y dateKey respetan la zona horaria', () => {
    expect(partsInTz(NOW_MS, TZ)).toEqual({
      year: 2026,
      month: 12,
      day: 23,
      hour: 22,
      minute: 40,
      weekday: 2,
    });
    expect(dateKey(NOW_MS, TZ)).toBe('2026-12-23');

    // 23:30 UTC ya es el día siguiente en Madrid.
    const lateUtc = Date.UTC(2026, 11, 23, 23, 30, 0);
    expect(dateKey(lateUtc, TZ)).toBe('2026-12-24');
    expect(dateKey(lateUtc, 'UTC')).toBe('2026-12-23');
  });

  it('partsInTz cae a UTC con zona vacía o inválida', () => {
    expect(partsInTz(NOW_MS, '')).toMatchObject({ hour: 21, minute: 40 });
    expect(partsInTz(NOW_MS, 'Marte/Olimpo')).toMatchObject({ year: 2026, hour: 21, minute: 40 });
  });

  it('fmtTime, fmtShortDate, fmtWeekdayLong y fmtDateCaption', () => {
    expect(fmtTime(NOW_MS, TZ)).toBe('22:40');
    expect(fmtShortDate(NOW_MS, TZ)).toBe('23 dic');
    expect(fmtWeekdayLong(NOW_MS, TZ)).toBe('Miércoles');
    expect(fmtDateCaption(NOW_MS, TZ)).toBe('miércoles, 23 dic');
    expect(fmtMonthYear(NOW_MS, TZ)).toBe('diciembre de 2026');
  });

  it('fmtDayAndTime usa Hoy, Ayer, día de la semana o fecha corta', () => {
    expect(fmtDayAndTime(Date.UTC(2026, 11, 23, 10, 5), TZ, NOW_MS)).toBe('Hoy · 11:05');
    expect(fmtDayAndTime(Date.UTC(2026, 11, 22, 10, 5), TZ, NOW_MS)).toBe('Ayer · 11:05');
    // 20 dic 2026 es domingo.
    expect(fmtDayAndTime(Date.UTC(2026, 11, 20, 10, 5), TZ, NOW_MS)).toBe('Domingo · 11:05');
    expect(fmtDayAndTime(Date.UTC(2026, 11, 13, 10, 5), TZ, NOW_MS)).toBe('13 dic · 11:05');
  });
});

describe('fmtRelative', () => {
  it('nunca muestra "hace 0 min" y aplica los umbrales', () => {
    expect(fmtRelative(NOW_MS - 30_000, NOW_MS)).toBe('ahora');
    expect(fmtRelative(NOW_MS, NOW_MS)).toBe('ahora');
    expect(fmtRelative(NOW_MS + 5_000, NOW_MS)).toBe('ahora');
    expect(fmtRelative(NOW_MS - 60_000, NOW_MS)).toBe('hace 1 min');
    expect(fmtRelative(NOW_MS - 59 * 60_000, NOW_MS)).toBe('hace 59 min');
    expect(fmtRelative(NOW_MS - 60 * 60_000, NOW_MS)).toBe('hace 1 h');
    expect(fmtRelative(NOW_MS - 23 * 3_600_000, NOW_MS)).toBe('hace 23 h');
    expect(fmtRelative(NOW_MS - 24 * 3_600_000, NOW_MS)).toBe('hace 1 d');
    expect(fmtRelative(NOW_MS - 6 * 86_400_000, NOW_MS)).toBe('hace 6 d');
  });

  it('a partir de 7 días usa la fecha corta si hay zona y maneja NaN', () => {
    const sevenDaysAgo = NOW_MS - 7 * 86_400_000;
    expect(fmtRelative(sevenDaysAgo, NOW_MS)).toBe('hace 7 d');
    expect(fmtRelative(sevenDaysAgo, NOW_MS, TZ)).toBe('16 dic');
    expect(fmtRelative(Number.NaN, NOW_MS)).toBe('—');
  });
});

describe('etiquetas de rango', () => {
  it('rangeChipLabels, rangeHeaderLabel y compactRangeLabel', () => {
    expect(rangeChipLabels().map((r) => r.key)).toEqual(['today', '7d', '30d', 'all']);
    expect(rangeChipLabels()[1].label).toBe('7 días');
    expect(rangeHeaderLabel('today')).toBe('Hoy');
    expect(rangeHeaderLabel('all')).toBe('Todo');
    expect(compactRangeLabel('30d')).toBe('30 días');
  });

  it('rangeDateCaption usa la zona del snapshot', () => {
    expect(rangeDateCaption(getDemoSnapshot('today'))).toBe('Hoy · miércoles, 23 dic');
    expect(rangeDateCaption(getDemoSnapshot('7d'))).toBe('7 días · 17 dic–23 dic');
    expect(rangeDateCaption(getDemoSnapshot('30d'))).toBe('30 días · 24 nov–23 dic');
    expect(rangeDateCaption(getDemoSnapshot('all'))).toBe('Todo · 25 sep–23 dic');
  });
});

describe('computeMonthBudget', () => {
  it('calcula el presupuesto mensual con los datos demo reales', () => {
    const budget = computeMonthBudget(getDemoSnapshot('all'), 600);
    expect(budget).not.toBeNull();
    if (!budget) return;

    expect(budget.monthLabel).toBe('Marea de diciembre');
    expect(budget.shortMonth).toBe('diciembre');
    expect(budget.year).toBe(2026);
    expect(budget.month).toBe(12);
    expect(budget.mtd).toBe(411_979_102);
    expect(budget.goal).toBe(600_000_000);
    expect(budget.pct).toBeCloseTo(0.6866, 3);
    expect(fmtPercent(budget.pct)).toBe('68,7 %');
    expect(fmtTokens(budget.mtd)).toBe('412,0 M');
    expect(budget.dayOfMonth).toBe(23);
    expect(budget.daysInMonth).toBe(31);
    expect(budget.elapsedDays).toBeCloseTo(22.9444, 3);
    expect(budget.projection).toBeCloseTo(556_620_675.34, 0);
    expect(fmtTokens(budget.projection)).toBe('556,6 M');
    expect(budget.pacePct).toBeCloseTo(-0.0723, 3);
    expect(fmtSignedPercent(budget.pacePct)).toBe('−7,2 %');
    expect(budget.remaining).toBe(188_020_898);
  });

  it('devuelve null sin snapshot y maneja un mes sin actividad', () => {
    expect(computeMonthBudget(null, 600)).toBeNull();
    expect(computeMonthBudget(undefined, 600)).toBeNull();

    const base = getDemoSnapshot('all');
    const empty = { ...base, series: { ...base.series, points: [] } };
    const budget = computeMonthBudget(empty, 0);
    expect(budget).not.toBeNull();
    if (!budget) return;
    expect(budget.goal).toBe(1_000_000); // el objetivo mínimo es 1 M
    expect(budget.mtd).toBe(0);
    expect(budget.pct).toBe(0);
    expect(budget.projection).toBe(0);
    expect(budget.pacePct).toBe(-1);
    expect(budget.remaining).toBe(1_000_000);
  });
});
