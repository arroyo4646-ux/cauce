/// <reference types="jest" />

import {
  DEMO_IDS,
  getDemoDetail,
  getDemoDetails,
  getDemoSnapshot,
  getDemoSystemInfo,
} from '../demo';
import type { RangeKey } from '../../types';

describe('datos demo', () => {
  it('existe un snapshot para cada rango con su rango y totales esperados', () => {
    const expected: { key: RangeKey; total: number; points: number; sessions: number; sessionTotal: number }[] = [
      { key: 'today', total: 22_000_000, points: 24, sessions: 11, sessionTotal: 11 },
      { key: '7d', total: 150_000_000, points: 7, sessions: 21, sessionTotal: 21 },
      { key: '30d', total: 620_000_000, points: 30, sessions: 39, sessionTotal: 39 },
      { key: 'all', total: 1_620_000_000, points: 90, sessions: 76, sessionTotal: 76 },
    ];
    for (const row of expected) {
      const snapshot = getDemoSnapshot(row.key);
      expect(snapshot.schemaVersion).toBe(1);
      expect(snapshot.range.key).toBe(row.key);
      expect(snapshot.range.timezone).toBe('Europe/Madrid');
      expect(snapshot.summary.totalTokens).toBe(row.total);
      expect(snapshot.series.points).toHaveLength(row.points);
      expect(snapshot.sessions).toHaveLength(row.sessions);
      expect(snapshot.sessionTotal).toBe(row.sessionTotal);
      expect(snapshot.models).toHaveLength(8);
      expect(snapshot.source.kind).toBe('demo');
      expect(snapshot.generatedAt).toBe(Date.UTC(2026, 11, 23, 21, 40));
    }
  });

  it('el total de sesiones coincide con las sesiones listadas y hay 2 subagentes', () => {
    const all = getDemoSnapshot('all');
    expect(all.sessions).toHaveLength(all.sessionTotal);
    const subs = all.sessions.filter((s) => s.isSubagent || s.parentID);
    expect(subs).toHaveLength(2);
    expect(subs).toHaveLength(all.summary.subagentSessions);
    expect(all.summary.sessions).toBe(all.sessions.length - subs.length);
    expect(all.sessions.some((s) => s.id === 'ses_demo_live')).toBe(true);
  });

  it('los detalles cubren todas las sesiones del snapshot global', () => {
    const all = getDemoSnapshot('all');
    const details = getDemoDetails();
    expect(DEMO_IDS).toHaveLength(76);
    expect(Object.keys(details)).toHaveLength(all.sessions.length);
    for (const session of all.sessions) {
      expect(details[session.id]).toBeDefined();
      expect(getDemoDetail(session.id)?.session.id).toBe(session.id);
    }
    expect(getDemoDetail('no-existe')).toBeNull();
  });

  it('cada sesión demo de hoy también existe en los detalles', () => {
    const ids = new Set(DEMO_IDS);
    for (const session of getDemoSnapshot('today').sessions) {
      expect(ids.has(session.id)).toBe(true);
    }
  });

  it('la suma de tokens de los pasos coincide con el total de la sesión', () => {
    for (const id of ['ses_demo_live', 'ses_demo_0001', 'ses_demo_0044']) {
      const detail = getDemoDetail(id);
      expect(detail).not.toBeNull();
      if (!detail) continue;
      const stepSum = detail.steps.reduce((sum, step) => sum + step.totalTokens, 0);
      expect(stepSum).toBe(detail.session.totalTokens);
      const layerSum = detail.steps.reduce(
        (sum, step) =>
          sum + step.inputTokens + step.outputTokens + step.reasoningTokens + step.cacheReadTokens + step.cacheWriteTokens,
        0,
      );
      expect(layerSum).toBe(detail.session.totalTokens);
    }
  });

  it('el detalle de la sesión live tiene pasos, prompts y herramientas', () => {
    const detail = getDemoDetail('ses_demo_live');
    expect(detail).not.toBeNull();
    if (!detail) return;
    expect(detail.schemaVersion).toBe(1);
    expect(detail.steps.length).toBeGreaterThan(0);
    expect(detail.prompts.length).toBeGreaterThan(0);
    expect(detail.tools.length).toBeGreaterThan(0);
    expect(detail.generatedAt).toBe(getDemoSnapshot('all').generatedAt);
  });
});

describe('getDemoSystemInfo', () => {
  it('devuelve una VM de ejemplo coherente con el contrato /api/system', () => {
    const info = getDemoSystemInfo();
    expect(info.schemaVersion).toBe(1);
    expect(info.source.kind).toBe('system');
    expect(info.host.hostname).toBe('t3-vm-demo');
    expect(info.host.distro).toContain('Ubuntu');
    expect(info.uptime.seconds).toBe(13 * 86400 + 7 * 3600 + 42 * 60);
    expect(info.uptime.bootedAt + info.uptime.seconds * 1000).toBe(info.generatedAt);
    expect(Math.floor(info.uptime.seconds / 86400)).toBe(13);
    expect(info.cpu.cores).toBe(4);
    expect(info.cpu.perCore).toHaveLength(4);
    expect(info.cpu.perCore.every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(info.cpu.loadAverage).toHaveLength(3);
    expect(info.cpu.usage).toBeCloseTo(
      info.cpu.perCore.reduce((a, b) => a + b, 0) / info.cpu.perCore.length,
      2,
    );
    expect(info.memory.usedBytes + info.memory.availableBytes).toBe(info.memory.totalBytes);
    expect(info.storage.items[0].mount).toBe('/');
    expect(info.storage.items[0].usedPct).toBeGreaterThan(0);
    expect(info.network.interfaces.length).toBeGreaterThanOrEqual(2);
    expect(info.network.listeningPorts).toEqual([...info.network.listeningPorts].sort((a, b) => a - b));
    const byteTotals = info.network.interfaces.map((i) => i.rxBytes + i.txBytes);
    expect(byteTotals).toEqual([...byteTotals].sort((a, b) => b - a));
    expect(info.services.items.length).toBeGreaterThanOrEqual(4);
    expect(info.services.items.some((s) => s.name === 'cauce-bridge.service')).toBe(true);
    expect(info.processes.top).toHaveLength(5);
    expect(info.bridge.tokenProtected).toBe(true);
  });
});
