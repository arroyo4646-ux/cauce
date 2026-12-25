/// <reference types="jest" />

import { getDemoSystemInfo } from '../../../data/demo';
import {
  buildSystemSubtitle,
  formatBootDate,
  formatBytes,
  formatFrequency,
  formatGeneratedAt,
  formatLoadAvg,
  formatMemoryPair,
  formatPercent,
  formatPorts,
  formatTemperature,
  formatUptime,
  hardwareLabel,
  hostSummary,
  interfaceLabel,
  interfaceState,
  loadPerCore,
  normalizePorts,
  pctWidth,
  ratioFraction,
  ratioPct,
  serviceLabel,
  serviceTone,
  storageTone,
  subtitleForSystem,
  usageTone,
} from '../SystemSupport';

const TZ = 'Europe/Madrid';
const DAY = 86_400;
const HOUR = 3_600;
const MINUTE = 60;

describe('formatUptime', () => {
  it('colapsa a "<1 min" valores menores de un minuto, negativos, NaN e infinitos', () => {
    for (const value of [0, 1, 59, -1, -500, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(formatUptime(value)).toEqual({
        days: 0,
        hours: 0,
        minutes: 0,
        primary: '<1 min',
        secondary: '',
        exact: '<1 min',
      });
    }
  });

  it('formatea minutos y horas con singular/plural correctos', () => {
    expect(formatUptime(60)).toEqual({
      days: 0,
      hours: 0,
      minutes: 1,
      primary: '1 min',
      secondary: '',
      exact: '1 min',
    });
    expect(formatUptime(59 * MINUTE + 59)).toMatchObject({ primary: '59 min', exact: '59 min' });
    expect(formatUptime(HOUR)).toMatchObject({
      days: 0,
      hours: 1,
      minutes: 0,
      primary: '1 h',
      exact: '1 h',
    });
    expect(formatUptime(HOUR + MINUTE)).toMatchObject({ primary: '1 h 1 min', exact: '1 h 1 min' });
    expect(formatUptime(7 * HOUR + 42 * MINUTE)).toMatchObject({
      primary: '7 h 42 min',
      secondary: '',
      exact: '7 h 42 min',
    });
    expect(formatUptime(23 * HOUR + 59 * MINUTE)).toMatchObject({ primary: '23 h 59 min' });
  });

  it('formatea días exactos, singulares y con resto de horas/minutos', () => {
    expect(formatUptime(DAY)).toEqual({
      days: 1,
      hours: 0,
      minutes: 0,
      primary: '1 día',
      secondary: '0 min',
      exact: '1 d',
    });
    expect(formatUptime(DAY + HOUR)).toMatchObject({
      primary: '1 día',
      secondary: '1 h',
      exact: '1 d 1 h',
    });
    expect(formatUptime(DAY + MINUTE)).toMatchObject({
      primary: '1 día',
      secondary: '1 min',
      exact: '1 d 1 min',
    });
    expect(formatUptime(2 * DAY)).toMatchObject({ primary: '2 días', exact: '2 d' });
  });

  it('usa días como cifra principal para 13 días y 7 h 42 min', () => {
    const seconds = 13 * DAY + 7 * HOUR + 42 * MINUTE;
    expect(formatUptime(seconds)).toEqual({
      days: 13,
      hours: 7,
      minutes: 42,
      primary: '13 días',
      secondary: '7 h 42 min',
      exact: '13 d 7 h 42 min',
    });
  });
});

describe('formatBytes y formatMemoryPair', () => {
  it('formatea bytes, KB, MB, GB y TB con coma decimal es-ES', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1023)).toBe('1023 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1,5 KB');
    expect(formatBytes(42.3 * 1024 ** 2)).toBe('42,3 MB');
    expect(formatBytes(16 * 1024 ** 3)).toBe('16 GB');
    expect(formatBytes(1.2 * 1024 ** 4)).toBe('1,2 TB');
  });

  it('respeta opciones de decimales y ceros finales, y promociona al llegar a 1024', () => {
    const sixteenGigabytes = 16 * 1024 ** 3;
    expect(formatBytes(sixteenGigabytes, { keepTrailingZero: true })).toBe('16,0 GB');
    expect(formatBytes(sixteenGigabytes, { decimals: 0 })).toBe('16 GB');
    expect(formatBytes(sixteenGigabytes, { decimals: 2, keepTrailingZero: true })).toBe('16,00 GB');
    expect(formatBytes(sixteenGigabytes, { decimals: 2 })).toBe('16 GB');
    expect(formatBytes(1024 * 1024 - 1)).toBe('1 MB');
    expect(formatBytes(1024 ** 5)).toBe('1 PB');
  });

  it('maneja NaN, infinitos y negativos de forma segura', () => {
    expect(formatBytes(Number.NaN)).toBe('—');
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('—');
    expect(formatBytes(-2048)).toBe('0 B');
  });

  it('formatMemoryPair compone usado y total', () => {
    expect(formatMemoryPair(6_871_947_674, 17_179_869_184)).toBe('6,4 GB de 16 GB');
    expect(formatMemoryPair(0, 2_147_483_648)).toBe('0 B de 2 GB');
    expect(formatMemoryPair(Number.NaN, 1024)).toBe('— de 1 KB');
  });
});

describe('porcentajes y carga', () => {
  it('formatPercent redondea con 0 o 1 decimal y limita a 0..1', () => {
    expect(formatPercent(0.186, 1)).toBe('18,6 %');
    expect(formatPercent(0.186, 0)).toBe('19 %');
    expect(formatPercent(0.186)).toBe('19 %');
    expect(formatPercent(0)).toBe('0 %');
    expect(formatPercent(1)).toBe('100 %');
    expect(formatPercent(1.4)).toBe('100 %');
    expect(formatPercent(-0.3)).toBe('0 %');
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(undefined)).toBe('—');
    expect(formatPercent(Number.NaN, 1)).toBe('—');
  });

  it('ratioFraction y ratioPct protegen denominadores', () => {
    expect(ratioFraction(1, 4)).toBe(0.25);
    expect(ratioFraction(9, 4)).toBe(1);
    expect(ratioFraction(1, 0)).toBeNull();
    expect(ratioFraction(Number.NaN, 4)).toBeNull();
    expect(ratioFraction(1, Number.NaN)).toBeNull();
    expect(ratioPct(1, 4)).toBe('25 %');
    expect(ratioPct(1, 4, 1)).toBe('25,0 %');
    expect(ratioPct(1, 0)).toBe('—');
  });

  it('formatLoadAvg muestra tres cargas con dos decimales', () => {
    expect(formatLoadAvg([0.42, 0.38, 0.31])).toBe('0,42 · 0,38 · 0,31');
    expect(formatLoadAvg([-1, Number.NaN, 2])).toBe('0,00 · — · 2,00');
    expect(formatLoadAvg([0.5, 0.25])).toBe('0,50 · 0,25');
    expect(formatLoadAvg(null)).toBe('—');
    expect(formatLoadAvg([])).toBe('—');
  });

  it('loadPerCore divide por núcleos y limita la fracción a 0..1', () => {
    expect(loadPerCore(0.42, 4)).toBeCloseTo(0.105, 5);
    expect(loadPerCore(8, 4)).toBe(1);
    expect(loadPerCore(-2, 4)).toBe(0);
    expect(loadPerCore(1, 0)).toBeNull();
    expect(loadPerCore(null, 4)).toBeNull();
    expect(loadPerCore(Number.NaN, 4)).toBeNull();
    expect(loadPerCore(1, Number.NaN)).toBeNull();
  });
});

describe('fechas', () => {
  // 2026-12-23 21:00 UTC = miércoles 22:00 en Madrid.
  const BOOT = Date.UTC(2026, 11, 23, 21, 0, 0);
  const GENERATED = Date.UTC(2026, 11, 23, 21, 40, 0);

  it('formatBootDate produce una fecha larga es-ES estable en la zona indicada', () => {
    expect(formatBootDate(BOOT, TZ)).toBe('miércoles, 23 de diciembre de 2026 · 22:00');
    expect(formatBootDate(BOOT, 'UTC')).toBe('miércoles, 23 de diciembre de 2026 · 21:00');
    expect(formatBootDate(Number.NaN, TZ)).toBe('—');
  });

  it('formatGeneratedAt produce fecha corta y hora en la zona indicada', () => {
    expect(formatGeneratedAt(GENERATED, TZ)).toBe('23 dic · 22:40');
    expect(formatGeneratedAt(GENERATED, 'UTC')).toBe('23 dic · 21:40');
    expect(formatGeneratedAt(Number.POSITIVE_INFINITY, TZ)).toBe('—');
  });

  it('cruza correctamente el cambio de día con la zona horaria', () => {
    const lateUtc = Date.UTC(2026, 11, 23, 23, 30, 0);
    expect(formatGeneratedAt(lateUtc, TZ)).toBe('24 dic · 00:30');
    expect(formatBootDate(lateUtc, TZ)).toBe('jueves, 24 de diciembre de 2026 · 00:30');
  });
});

describe('puertos', () => {
  it('normalizePorts filtra inválidos, deduplica y ordena', () => {
    expect(normalizePorts([8787, 22, 22, 443])).toEqual([22, 443, 8787]);
    expect(normalizePorts([0, -1, 65_536, 22.9, Number.NaN, 80])).toEqual([22, 80]);
    expect(normalizePorts(null)).toEqual([]);
  });

  it('formatPorts usa enumeración española y mensaje vacío', () => {
    expect(formatPorts([22, 443, 8787])).toBe('22, 443 y 8787');
    expect(formatPorts([8787, 22, 22])).toBe('22 y 8787');
    expect(formatPorts([443])).toBe('443');
    expect(formatPorts([])).toBe('Sin puertos a la escucha');
    expect(formatPorts(null)).toBe('Sin puertos a la escucha');
  });
});

describe('servicios y tonos semánticos', () => {
  it('serviceLabel y serviceTone describen los estados systemd', () => {
    expect(serviceLabel({ active: 'active', sub: 'running' })).toBe('activo · running');
    expect(serviceTone({ active: 'active', sub: 'running' })).toBe('positive');

    expect(serviceLabel({ active: 'failed', sub: 'failed' })).toBe('fallido');
    expect(serviceTone({ active: 'failed', sub: 'failed' })).toBe('negative');

    expect(serviceLabel({ active: 'active', sub: 'exited' })).toBe('activo · exited');
    expect(serviceTone({ active: 'active', sub: 'exited' })).toBe('positive');

    expect(serviceLabel({ active: 'activating', sub: 'start' })).toBe('activando');
    expect(serviceTone({ active: 'activating', sub: 'start' })).toBe('amber');

    expect(serviceLabel({ active: 'active', sub: 'auto-restart' })).toBe('activo · auto-restart');
    expect(serviceTone({ active: 'active', sub: 'auto-restart' })).toBe('amber');

    expect(serviceLabel({ active: 'inactive', sub: 'dead' })).toBe('inactivo');
    expect(serviceTone({ active: 'inactive', sub: 'dead' })).toBe('neutral');

    expect(serviceLabel(null)).toBe('sin estado');
    expect(serviceTone(null)).toBe('neutral');
  });

  it('usageTone usa umbrales 60 % y 85 %', () => {
    expect(usageTone(0.2)).toBe('positive');
    expect(usageTone(0.6)).toBe('positive');
    expect(usageTone(0.61)).toBe('amber');
    expect(usageTone(0.85)).toBe('amber');
    expect(usageTone(0.86)).toBe('negative');
    expect(usageTone(1)).toBe('negative');
    expect(usageTone(null)).toBe('neutral');
    expect(usageTone(Number.NaN)).toBe('neutral');
  });

  it('storageTone usa umbrales 75 % y 90 %', () => {
    expect(storageTone(0.5)).toBe('positive');
    expect(storageTone(0.75)).toBe('positive');
    expect(storageTone(0.76)).toBe('amber');
    expect(storageTone(0.9)).toBe('amber');
    expect(storageTone(0.91)).toBe('negative');
    expect(storageTone(undefined)).toBe('neutral');
  });
});

describe('host, red y subtítulos', () => {
  const demo = getDemoSystemInfo();

  it('hardwareLabel combina fabricante y modelo sin duplicarlos', () => {
    expect(hardwareLabel({ hardwareVendor: 'QEMU', hardwareModel: 'Standard PC' })).toBe(
      'QEMU · Standard PC',
    );
    expect(
      hardwareLabel({ hardwareVendor: 'QEMU', hardwareModel: 'QEMU Virtual Machine' }),
    ).toBe('QEMU Virtual Machine');
    expect(hardwareLabel({ hardwareVendor: null, hardwareModel: 'Custom Board' })).toBe(
      'Custom Board',
    );
    expect(hardwareLabel({ hardwareVendor: 'QEMU', hardwareModel: null })).toBe('QEMU');
    expect(hardwareLabel({ hardwareVendor: null, hardwareModel: '  ' })).toBeNull();
    expect(hardwareLabel(null)).toBeNull();
  });

  it('hostSummary compone identidad legible con los datos demo', () => {
    expect(hostSummary(demo.host)).toBe(
      't3-vm-demo · Ubuntu 24.04.1 LTS · 6.8.0-45-generic · x64',
    );
    expect(hostSummary(null)).toBe('—');
  });

  it('subtitleForSystem elige demo, host o servidor', () => {
    expect(subtitleForSystem(demo, true, '')).toBe(
      'Datos de ejemplo · t3-vm-demo · Ubuntu 24.04.1 LTS',
    );
    expect(subtitleForSystem(demo, false, 'http://192.168.1.42:8787')).toBe(
      't3-vm-demo · Ubuntu 24.04.1 LTS',
    );
    expect(subtitleForSystem(null, true, '')).toBe('Datos de ejemplo');
    expect(subtitleForSystem(null, false, 'http://192.168.1.42:8787/')).toBe(
      '192.168.1.42:8787',
    );
    expect(subtitleForSystem(null, false, '')).toBe('Bridge local');
  });

  it('buildSystemSubtitle cubre carga, error, demo, vivo y datos obsoletos', () => {
    const now = 1_800_000_000_000;
    expect(buildSystemSubtitle({ isDemo: false, updatedAt: null, now })).toBe(
      'Cargando estado del servidor…',
    );
    expect(
      buildSystemSubtitle({ isDemo: false, updatedAt: null, now, error: 'Sin red' }),
    ).toBe('Sin datos del servidor');
    expect(buildSystemSubtitle({ isDemo: true, updatedAt: now, now })).toBe(
      'Datos de ejemplo · VM local',
    );
    expect(
      buildSystemSubtitle({ isDemo: false, updatedAt: now - 20_000, now }),
    ).toBe('VM local · en vivo');
    expect(
      buildSystemSubtitle({ isDemo: false, updatedAt: now - 5 * MINUTE * 1000, now }),
    ).toBe('VM local · hace 5 min');
    expect(
      buildSystemSubtitle({
        isDemo: false,
        updatedAt: now - MINUTE * 1000,
        now,
        error: 'Sin conexión',
      }),
    ).toBe('Últimos datos disponibles · sin conexión');
  });

  it('interfaceState e interfaceLabel resumen interfaces de red', () => {
    expect(interfaceState('up')).toEqual({ label: 'Activa', tone: 'positive' });
    expect(interfaceState('down')).toEqual({ label: 'Inactiva', tone: 'neutral' });
    expect(interfaceState('unknown')).toEqual({ label: 'Desconocido', tone: 'neutral' });
    expect(interfaceState('')).toEqual({ label: 'Sin estado', tone: 'neutral' });

    expect(interfaceLabel({ name: 'eth0', addresses: ['2.28.38.64'] })).toBe('eth0 · 2.28.38.64');
    expect(interfaceLabel({ name: 'eth0', addresses: ['10.0.0.2', 'fe80::1'] })).toBe(
      'eth0 · 10.0.0.2, fe80::1',
    );
    expect(interfaceLabel({ name: 'eth0', addresses: [] })).toBe('eth0');
    expect(interfaceLabel(null)).toBe('Interfaz');
  });

  it('formatFrequency y formatTemperature formatean con unidades legibles', () => {
    expect(formatFrequency(2445)).toBe('2,45 GHz');
    expect(formatFrequency(3600)).toBe('3,6 GHz');
    expect(formatFrequency(800)).toBe('800 MHz');
    expect(formatFrequency(0)).toBe('—');
    expect(formatFrequency(null)).toBe('—');

    expect(formatTemperature(43.5)).toBe('43,5 °C');
    expect(formatTemperature(45)).toBe('45 °C');
    expect(formatTemperature(null)).toBe('—');
    expect(formatTemperature(Number.NaN)).toBe('—');
  });

  it('pctWidth devuelve porcentajes limitados para las barras', () => {
    expect(pctWidth(0.5)).toBe('50%');
    expect(pctWidth(1 / 3)).toBe('33.3%');
    expect(pctWidth(2)).toBe('100%');
    expect(pctWidth(-1)).toBe('0%');
    expect(pctWidth(Number.NaN)).toBe('0%');
    expect(pctWidth(null)).toBe('0%');
  });
});
