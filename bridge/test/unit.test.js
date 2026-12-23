import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  computeSessionDetail,
  computeSnapshot,
  loadDatabaseData,
  sessionsAlias,
} from '../src/opencode.js';
import {
  dateKeyAddDays,
  formatDayLabel,
  formatHourLabel,
  localDateKey,
  localDayStartWithOffset,
  localHour,
  localWeekday,
  normalizeTimeZone,
  rangeBoundaries,
  shiftLocalWallClock,
  startOfLocalDay,
  zonedTimeToUtc,
} from '../src/time.js';
import { buildInsights, modelDisplay, makeModelRef, isFreeModel, fmtDecimal, fmtUSD } from '../src/format.js';
import { NOW, createSyntheticDb } from './helpers.js';

const MADRID = 'Europe/Madrid';
const NEW_YORK = 'America/New_York';

let tempDir;
let data;
let times;

function close(actual, expected, eps = 1e-5, msg = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg} expected ${expected}, got ${actual}`,
  );
}

before(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cauce-unit-'));
  const created = createSyntheticDb(tempDir);
  times = created.times;
  data = loadDatabaseData(created.dbPath);
});

after(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('timezone: local midnight boundaries in Madrid and New York', () => {
  assert.equal(startOfLocalDay(NOW, MADRID), Date.UTC(2026, 11, 22, 23, 0, 0));
  assert.equal(startOfLocalDay(NOW, NEW_YORK), Date.UTC(2026, 11, 23, 5, 0, 0));

  assert.equal(
    zonedTimeToUtc(2026, 12, 23, 22, 40, 0, 0, MADRID),
    NOW,
  );
  assert.equal(zonedTimeToUtc(2026, 7, 1, 0, 0, 0, 0, MADRID), Date.UTC(2026, 5, 30, 22, 0, 0));
  assert.equal(zonedTimeToUtc(2026, 7, 1, 0, 0, 0, 0, NEW_YORK), Date.UTC(2026, 6, 1, 4, 0, 0));

  // Spring-forward days keep calendar-weekday arithmetic correct.
  assert.equal(zonedTimeToUtc(2026, 3, 29, 0, 0, 0, 0, MADRID), Date.UTC(2026, 2, 28, 23, 0, 0));
  assert.equal(zonedTimeToUtc(2026, 3, 30, 0, 0, 0, 0, MADRID), Date.UTC(2026, 2, 29, 22, 0, 0));
  assert.equal(zonedTimeToUtc(2026, 3, 8, 0, 0, 0, 0, NEW_YORK), Date.UTC(2026, 2, 8, 5, 0, 0));
  assert.equal(zonedTimeToUtc(2026, 3, 9, 0, 0, 0, 0, NEW_YORK), Date.UTC(2026, 2, 9, 4, 0, 0));

  const noonMar30 = zonedTimeToUtc(2026, 3, 30, 12, 0, 0, 0, MADRID);
  assert.equal(localDayStartWithOffset(noonMar30, -1, MADRID), Date.UTC(2026, 2, 28, 23, 0, 0));
  assert.equal(localDateKey(noonMar30, MADRID), '2026-03-30');
  assert.equal(localHour(noonMar30, MADRID), 12);
  assert.equal(localWeekday(noonMar30, MADRID), 0); // Monday

  assert.equal(dateKeyAddDays('2026-03-01', -1), '2026-02-28');
  assert.equal(localDateKey(Date.UTC(2026, 11, 23, 21, 40), MADRID), '2026-12-23');
  assert.equal(localDateKey(Date.UTC(2026, 11, 23, 21, 40), NEW_YORK), '2026-12-23');

  assert.equal(normalizeTimeZone('Europe/Madrid'), 'Europe/Madrid');
  assert.equal(normalizeTimeZone('Not/AZone'), null);
  assert.equal(normalizeTimeZone(''), null);

  assert.equal(formatHourLabel(7), '07:00');
  assert.equal(formatDayLabel(Date.UTC(2026, 11, 23, 12), MADRID), '23 dic');
});

test('timezone: range boundaries and previous equivalent windows', () => {
  const todayMadrid = rangeBoundaries('today', MADRID, NOW);
  assert.equal(todayMadrid.from, Date.UTC(2026, 11, 22, 23, 0, 0));
  assert.equal(todayMadrid.to, NOW);
  assert.equal(todayMadrid.bucket, 'hour');
  assert.equal(todayMadrid.previous.from, Date.UTC(2026, 11, 21, 23, 0, 0));
  assert.equal(todayMadrid.previous.to, Date.UTC(2026, 11, 22, 21, 40, 0, 0));

  const weekMadrid = rangeBoundaries('7d', MADRID, NOW);
  assert.equal(weekMadrid.from, Date.UTC(2026, 11, 16, 23, 0, 0));
  assert.equal(weekMadrid.bucket, 'day');
  assert.equal(weekMadrid.previous.from, Date.UTC(2026, 11, 9, 23, 0, 0));
  assert.equal(weekMadrid.previous.to, weekMadrid.from);

  const monthMadrid = rangeBoundaries('30d', MADRID, NOW);
  assert.equal(monthMadrid.from, Date.UTC(2026, 10, 23, 23, 0, 0));
  assert.equal(monthMadrid.previous.to, monthMadrid.from);
  assert.equal(localDateKey(monthMadrid.previous.from, MADRID), '2026-10-25');
  assert.equal(localHour(monthMadrid.previous.from, MADRID), 0);

  const all = rangeBoundaries('all', MADRID, NOW, NOW - 10 * 86400000);
  assert.equal(all.from, startOfLocalDay(NOW - 10 * 86400000, MADRID));
  assert.equal(all.previous, null);
  assert.equal(all.seriesCapDays, 400);

  const todayNY = rangeBoundaries('today', NEW_YORK, NOW);
  assert.equal(todayNY.from, Date.UTC(2026, 11, 23, 5, 0, 0));
  assert.equal(todayNY.previous.from, Date.UTC(2026, 11, 22, 5, 0, 0));
  assert.equal(todayNY.previous.to, Date.UTC(2026, 11, 22, 21, 40, 0, 0));

  assert.equal(
    shiftLocalWallClock(NOW, -1, MADRID),
    Date.UTC(2026, 11, 22, 21, 40, 0, 0),
  );
  // DST fall-back: same wall clock one day earlier is 24h+1h apart in UTC.
  const afterFallBack = Date.UTC(2026, 9, 25, 12, 0, 0); // Oct 25 noon Madrid
  assert.equal(localDateKey(shiftLocalWallClock(afterFallBack, -1, MADRID), MADRID), '2026-10-24');
});

test('snapshot: token math, cache metrics, tools and medians (Europe/Madrid)', () => {
  const snap = computeSnapshot(data, { range: 'today', tz: MADRID, now: NOW, limit: 100 });
  const s = snap.summary;

  assert.equal(s.totalTokens, 18525);
  assert.equal(s.billableTokens, 4525);
  assert.equal(s.inputTokens, 3500);
  assert.equal(s.outputTokens, 350);
  assert.equal(s.reasoningTokens, 175);
  assert.equal(s.cacheReadTokens, 14000);
  assert.equal(s.cacheWriteTokens, 500);
  close(s.cost, 0.035);
  assert.equal(s.currency, 'USD');

  assert.equal(s.sessions, 1);
  assert.equal(s.subagentSessions, 1);
  assert.equal(s.prompts, 2);
  assert.equal(s.steps, 4);
  assert.equal(s.toolCalls, 4);
  assert.equal(s.toolSucceeded, 3);
  assert.equal(s.toolFailed, 1);
  close(s.toolSuccessRate, 0.75);
  assert.equal(s.activeDays, 1);
  assert.equal(s.streakDays, 2);

  close(s.cacheHitRate, 14000 / 18000);
  close(s.cacheLeverage, 3.5);
  close(s.reasoningShare, 175 / 525);
  close(s.tokensPerStep, 18525 / 4);
  close(s.tokensPerPrompt, 18525 / 2);
  assert.equal(s.medianFirstTokenMs, 400);
  assert.equal(s.medianStepDurationMs, 1250);
  close(s.medianOutputSpeed, 75);
  close(s.avgSessionTokens, 9262.5);
  assert.equal(s.maxSessionTokens, 13950);
  assert.equal(s.peakHour, 20);
  assert.equal(s.peakWeekday, 2); // Wednesday
  close(s.busyMinutes, (605500 + 6020) / 60000);
  close(s.tokensPerBusyMinute, 18525 / ((605500 + 6020) / 60000));
  // Live data has no verified price table, so no synthetic dollar saving is claimed.
  assert.equal(s.estimatedCacheSavings, null);

  assert.deepEqual(snap.range, {
    key: 'today',
    from: Date.UTC(2026, 11, 22, 23, 0, 0),
    to: NOW,
    timezone: MADRID,
  });
  assert.deepEqual(snap.source, { kind: 'opencode', label: 'OpenCode local', privacy: 'local' });
  assert.equal(snap.schemaVersion, 1);
  assert.equal(snap.generatedAt, NOW);
  assert.equal(snap.limits, null);
  assert.equal(snap.series.bucket, 'hour');
  assert.equal(snap.series.points.length, 24);
  assert.equal(snap.hourly.length, 24);
  assert.equal(snap.weekly.length, 7);
  assert.equal(snap.heatmap.length, 168);

  // Series, hourly, weekly and heatmap all reconcile with the summary.
  assert.equal(snap.series.points.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens);
  assert.equal(snap.hourly.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens);
  assert.equal(snap.weekly.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens);
  assert.equal(snap.heatmap.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens);
  assert.equal(snap.hourly.reduce((a, p) => a + p.prompts, 0), s.prompts);
  assert.equal(snap.weekly.reduce((a, p) => a + p.steps, 0), s.steps);
  assert.equal(snap.heatmap.reduce((a, p) => a + p.steps, 0), s.steps);
  assert.equal(snap.models.reduce((a, m) => a + m.totalTokens, 0), s.totalTokens);
  assert.equal(snap.projects.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens);
  assert.equal(snap.tools.reduce((a, t) => a + t.calls, 0), s.toolCalls);

  assert.equal(snap.series.points[20].totalTokens, 13950);
  assert.equal(snap.series.points[21].totalTokens, 4575);
  assert.equal(snap.series.points[23].totalTokens, 0);
  assert.equal(snap.series.points[20].label, '20:00');
  assert.equal(snap.hourly[20].totalTokens, 13950);
  assert.equal(snap.hourly[21].steps, 1);
  assert.equal(snap.weekly[2].totalTokens, 18525);
  assert.equal(snap.heatmap[2 * 24 + 20].totalTokens, 13950);

  // Models: flash workhorse, GPT subagent; running tool ignored.
  assert.equal(snap.models.length, 2);
  const flash = snap.models[0];
  assert.equal(flash.id, 'deepseek-v4.1-flash');
  assert.equal(flash.providerID, 'opencode-go');
  assert.equal(flash.variant, 'max');
  assert.equal(flash.name, 'DeepSeek V4.1 Flash');
  assert.equal(flash.shortName, 'V4.1 Flash');
  assert.equal(flash.isFree, false);
  assert.equal(flash.steps, 3);
  assert.equal(flash.sessions, 1);
  assert.equal(flash.totalTokens, 13950);
  close(flash.share, 13950 / 18525);
  close(flash.cacheHitRate, 10000 / 13500);
  close(flash.reasoningShare, 150 / 450);
  close(flash.tokensPerStep, 4650);
  assert.equal(flash.avgFirstTokenMs, 350);
  assert.equal(flash.toolCalls, 3);
  close(flash.toolSuccessRate, 2 / 3);

  const luna = snap.models[1];
  assert.equal(luna.id, 'gpt-6-luna');
  assert.equal(luna.totalTokens, 4575);
  assert.equal(luna.toolCalls, 1);
  assert.equal(luna.avgFirstTokenMs, 500);

  // Tools exclude the running grep part.
  assert.deepEqual(snap.tools.map((t) => t.name), ['edit', 'read', 'shell', 'webfetch']);
  assert.equal(snap.tools.reduce((a, t) => a + t.calls, 0), 4);
  const read = snap.tools.find((t) => t.name === 'read');
  assert.equal(read.failed, 1);
  assert.equal(read.successRate, 0);
  const shell = snap.tools.find((t) => t.name === 'shell');
  assert.equal(shell.avgDurationMs, 400);
  assert.equal(shell.share, 0.25);

  // Projects & sessions lists.
  assert.equal(snap.projects.length, 2);
  assert.equal(snap.projects[0].id, 'p1');
  assert.equal(snap.projects[0].name, 'botanica-api');
  assert.equal(snap.projects[0].sessions, 1);
  assert.equal(snap.projects[1].name, 'cauce-ios'); // fallback from worktree basename
  assert.equal(snap.sessionTotal, 2);
  assert.deepEqual(snap.sessions.map((x) => x.id), ['s2', 's1']);

  const s1 = snap.sessions[1];
  assert.equal(s1.title, 'Migrar checkout a Stripe');
  assert.equal(s1.agent, 'build');
  assert.equal(s1.status, 'completed');
  assert.equal(s1.isSubagent, false);
  assert.equal(s1.parentID, null);
  assert.equal(s1.steps, 3);
  assert.equal(s1.prompts, 1);
  assert.equal(s1.toolCalls, 3);
  assert.equal(s1.toolSucceeded, 2);
  assert.equal(s1.toolFailed, 1);
  assert.equal(s1.totalTokens, 13950);
  close(s1.cost, 0.03);
  close(s1.avgFirstTokenMs, 350);
  close(s1.outputSpeed, 112.5);
  assert.equal(s1.durationMs, 605500);
  assert.equal(s1.busyMs, 605500);
  assert.deepEqual(s1.project, { id: 'p1', name: 'botanica-api' });
  assert.deepEqual(s1.model, {
    id: 'deepseek-v4.1-flash',
    providerID: 'opencode-go',
    variant: 'max',
    name: 'DeepSeek V4.1 Flash',
    shortName: 'V4.1 Flash',
  });

  const s2 = snap.sessions[0];
  assert.equal(s2.isSubagent, true);
  assert.equal(s2.parentID, 's1');
  assert.equal(s2.totalTokens, 4575);
  assert.equal(s2.status, 'completed');

  // Insights: 3–5 Spanish items derived from the data.
  assert.ok(snap.insights.length >= 3 && snap.insights.length <= 5);
  assert.equal(new Set(snap.insights.map((i) => i.id)).size, snap.insights.length);
  for (const insight of snap.insights) {
    assert.ok(['positive', 'neutral', 'warning'].includes(insight.tone));
    assert.equal(typeof insight.title, 'string');
    assert.equal(typeof insight.detail, 'string');
    assert.equal(typeof insight.value, 'string');
  }
});

test('snapshot: timezone-aware hourly buckets in America/New_York', () => {
  const madrid = computeSnapshot(data, { range: 'today', tz: MADRID, now: NOW });
  const ny = computeSnapshot(data, { range: 'today', tz: NEW_YORK, now: NOW });
  assert.equal(madrid.summary.totalTokens, 18525);
  assert.equal(ny.summary.totalTokens, 18525);
  assert.equal(madrid.summary.peakHour, 20);
  assert.equal(ny.summary.peakHour, 14); // 20:00 Madrid = 14:00 New York
  assert.equal(ny.range.from, Date.UTC(2026, 11, 23, 5, 0, 0));
  assert.equal(ny.series.points.length, 24);
  assert.equal(ny.series.points[14].totalTokens, 13950);
  assert.equal(ny.series.points[15].totalTokens, 4575);
  assert.equal(ny.hourly[14].totalTokens, 13950);
  assert.equal(ny.summary.peakWeekday, 2);
});

test('snapshot: deltas vs previous equivalent window and all-range nulls', () => {
  const today = computeSnapshot(data, { range: 'today', tz: MADRID, now: NOW });
  close(today.deltas.totalTokens, (18525 - 6060) / 6060);
  close(today.deltas.cost, (0.035 - 0.012) / 0.012);
  assert.equal(today.deltas.sessions, 0);
  assert.equal(today.deltas.prompts, 1);
  assert.equal(today.deltas.outputTokens, 6);
  close(today.deltas.cacheHitRate, (14000 / 18000 - 5000 / 6000) / (5000 / 6000));
  close(today.deltas.reasoningShare, (175 / 525 - 10 / 60) / (10 / 60));
  close(today.deltas.medianFirstTokenMs, (400 - 200) / 200);
  close(today.deltas.tokensPerPrompt, (18525 / 2 - 6060) / 6060);

  const all = computeSnapshot(data, { range: 'all', tz: MADRID, now: NOW });
  for (const key of Object.keys(all.deltas)) assert.equal(all.deltas[key], null);
  assert.equal(all.summary.totalTokens, 18525 + 6060);
  assert.equal(all.summary.steps, 5);
  assert.equal(all.summary.prompts, 3);
  assert.equal(all.summary.sessions, 2);
  assert.equal(all.summary.subagentSessions, 1);
  assert.equal(all.summary.activeDays, 2);
  assert.equal(all.summary.streakDays, 2);
  assert.equal(all.range.from, Date.UTC(2026, 11, 21, 23, 0, 0));
  assert.equal(all.series.points.length, 2);
  assert.equal(all.series.points[0].label, '22 dic');
  assert.equal(all.series.points[1].label, '23 dic');
  assert.deepEqual(all.sessions.map((s) => s.id), ['s2', 's1', 's4']);

  const week = computeSnapshot(data, { range: '7d', tz: MADRID, now: NOW });
  assert.equal(week.series.points.length, 7);
  assert.equal(week.summary.totalTokens, 24585);
  assert.equal(week.summary.sessions, 2);
  assert.equal(week.summary.subagentSessions, 1);
  // Previous 7-day window is empty, so deltas are null rather than Infinity.
  assert.equal(week.deltas.totalTokens, null);

  const month = computeSnapshot(data, { range: '30d', tz: MADRID, now: NOW });
  assert.equal(month.series.points.length, 30);
  assert.equal(month.summary.totalTokens, 24585);
  assert.equal(month.series.points.reduce((a, p) => a + p.totalTokens, 0), 24585);
});

test('snapshot: limit caps sessions but keeps sessionTotal and whole-session summaries', () => {
  const snap = computeSnapshot(data, { range: 'today', tz: MADRID, now: NOW, limit: 1 });
  assert.equal(snap.sessionTotal, 2);
  assert.equal(snap.sessions.length, 1);
  assert.equal(snap.sessions[0].id, 's2');
  assert.equal(snap.sessions[0].totalTokens, 4575);
  assert.equal(snap.summary.avgSessionTokens, 9262.5);
  assert.equal(snap.summary.maxSessionTokens, 13950);

  const alias = sessionsAlias(snap);
  assert.deepEqual(Object.keys(alias).sort(), ['active', 'generatedAt', 'range', 'sessionTotal', 'sessions']);
  assert.equal(alias.sessionTotal, 2);
  assert.equal(alias.sessions.length, 1);
});

test('active sessions: live state independent of range, fallback columns and status', () => {
  for (const range of ['today', '7d', '30d', 'all']) {
    const snap = computeSnapshot(data, { range, tz: MADRID, now: NOW });
    assert.equal(snap.active.length, 1);
    const active = snap.active[0];
    assert.equal(active.id, 's3');
    assert.equal(active.status, 'active');
    assert.equal(active.totalTokens, 615);
    assert.equal(active.model.id, 'qwen/qwen4-35b-a3b');
    assert.equal(active.model.name, 'Qwen4 35B A3B');
    assert.equal(active.model.shortName, 'Qwen4 35B');
    assert.equal(active.steps, 0);
    assert.equal(active.prompts, 0);
    assert.equal(active.avgFirstTokenMs, null);
    assert.equal(active.outputSpeed, null);
    assert.equal(active.busyMs, 600000);
    assert.equal(active.isSubagent, false);
    assert.ok(!snap.sessions.some((s) => s.id === 's3')); // no message/part in range
  }
  // After the 30 minute live window s3 is no longer active.
  const later = computeSnapshot(data, { range: 'today', tz: MADRID, now: NOW + 31 * 60 * 1000 });
  assert.equal(later.active.length, 0);
  const s3 = computeSnapshot(data, { range: 'all', tz: MADRID, now: NOW + 31 * 60 * 1000 });
  assert.equal(s3.active.length, 0);
});

test('session detail: steps, error step, tools, prompts and summary consistency', () => {
  const detail = computeSessionDetail(data, 's1', { now: NOW, tz: MADRID });
  assert.ok(detail);
  assert.equal(detail.schemaVersion, 1);
  assert.equal(detail.generatedAt, NOW);
  assert.deepEqual(detail.source, { kind: 'opencode', label: 'OpenCode local', privacy: 'local' });
  assert.equal(detail.session.id, 's1');
  assert.equal(detail.session.totalTokens, 13950);
  assert.deepEqual(detail.prompts, [{ at: times.s1User }]);
  assert.equal(detail.steps.length, 3);
  assert.deepEqual(detail.steps.map((st) => st.id), ['a1', 'a2', 'a3']);
  assert.deepEqual(detail.steps.map((st) => st.finish), ['tool-calls', 'stop', 'error']);

  const [st1, st2, st3] = detail.steps;
  assert.equal(st1.at, times.a1Created);
  assert.equal(st1.completedAt, times.a1Created + 2050);
  assert.equal(st1.firstTokenMs, 300);
  assert.equal(st1.durationMs, 2000);
  close(st1.outputSpeed, 150 / 2);
  assert.equal(st1.totalTokens, 10650);
  assert.equal(st1.toolCalls, 2);
  assert.deepEqual(st1.toolNames, ['shell', 'read']);
  assert.equal(st1.model.name, 'DeepSeek V4.1 Flash');

  assert.equal(st2.completedAt, times.a2Created + 1500);
  assert.equal(st2.durationMs, 1500);
  assert.equal(st2.finish, 'stop');
  assert.equal(st2.totalTokens, 3300);
  assert.deepEqual(st2.toolNames, ['edit']);

  assert.equal(st3.totalTokens, 0);
  assert.equal(st3.finish, 'error');
  assert.equal(st3.firstTokenMs, null);
  assert.equal(st3.durationMs, 500);
  assert.equal(st3.outputSpeed, 0);
  assert.equal(st3.toolCalls, 0);
  assert.deepEqual(st3.toolNames, []);

  assert.equal(detail.steps.reduce((a, st) => a + st.totalTokens, 0), detail.session.totalTokens);
  assert.equal(detail.steps.reduce((a, st) => a + st.toolCalls, 0), detail.session.toolCalls);
  assert.deepEqual(detail.tools.map((t) => t.name), ['edit', 'read', 'shell']);
  assert.equal(detail.tools.find((t) => t.name === 'read').failed, 1);

  // Detail for a session without messages uses fallback columns.
  const detail3 = computeSessionDetail(data, 's3', { now: NOW, tz: MADRID });
  assert.equal(detail3.session.totalTokens, 615);
  assert.equal(detail3.steps.length, 0);
  assert.equal(detail3.prompts.length, 0);

  assert.equal(computeSessionDetail(data, 'missing', { now: NOW, tz: MADRID }), null);
});

test('format helpers: display names, fallbacks, free rule, es-ES formatting', () => {
  assert.deepEqual(modelDisplay('deepseek-v4.1-flash'), { name: 'DeepSeek V4.1 Flash', shortName: 'V4.1 Flash' });
  assert.deepEqual(modelDisplay('deepseek-v4.1-flash-fast'), { name: 'DeepSeek V4.1 Flash', shortName: 'V4.1 Flash' });
  assert.deepEqual(modelDisplay('claude-haiku-5-5'), { name: 'Claude Haiku 5.5', shortName: 'Haiku 5.5' });
  assert.deepEqual(modelDisplay('Qwen/Qwen3-Coder-480B-A35B-Instruct'), { name: 'Qwen3 Coder 480B', shortName: 'Qwen3 Coder' });
  assert.deepEqual(modelDisplay('some-new-model-v2'), { name: 'Some New Model V2', shortName: 'Some New Model V2' });

  const ref = makeModelRef({ id: 'deepseek-v4.1-flash-free', providerID: 'opencode' });
  assert.equal(ref.variant, 'default');
  assert.equal(ref.name, 'DeepSeek V4.1 Flash');
  assert.equal(isFreeModel(ref.id, ref.providerID), true);
  assert.equal(isFreeModel('hy4-flash-free', 'opencode-go'), true);
  assert.equal(isFreeModel('gpt-6-luna', 'opencode-go'), false);
  assert.equal(makeModelRef({ id: '' }), null);

  assert.equal(fmtDecimal(95.6, 0, 1), '95,6');
  assert.equal(fmtUSD(3.84), '$3,84');
});

test('insights: empty data is honest, populated data gives 3–5 supported items', () => {
  const empty = computeSnapshot(
    { sessions: [], projects: new Map(), userMessages: [], assistantMessages: [], toolParts: [], activity: [] },
    { range: 'today', tz: MADRID, now: NOW },
  );
  assert.equal(empty.summary.totalTokens, 0);
  assert.equal(empty.summary.peakHour, null);
  assert.equal(empty.summary.medianFirstTokenMs, null);
  assert.equal(empty.summary.estimatedCacheSavings, null);
  assert.equal(empty.summary.cacheHitRate, 0);
  assert.equal(empty.summary.tokensPerStep, 0);
  assert.equal(empty.sessions.length, 0);
  assert.equal(empty.active.length, 0);
  assert.equal(empty.series.points.length, 24);
  assert.equal(empty.insights.length, 1);
  assert.equal(empty.insights[0].id, 'empty');

  const snap = computeSnapshot(data, { range: 'today', tz: MADRID, now: NOW });
  const insights = buildInsights(snap);
  assert.ok(insights.length >= 3 && insights.length <= 5);
});
