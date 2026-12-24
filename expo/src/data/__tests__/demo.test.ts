/// <reference types="jest" />

import {
  DEMO_IDS,
  getDemoDetail,
  getDemoDetails,
  getDemoSnapshot,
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
