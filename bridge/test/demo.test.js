import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const FIXTURES = path.join(ROOT, 'fixtures');
const WEB_DATA = path.join(ROOT, 'web', 'data');
const IOS_DEMO = path.join(ROOT, 'ios', 'Cauce', 'Resources', 'Demo');
const ANCHOR = Date.parse('2026-12-23T22:40:00+01:00');
const FILE_NAMES = [
  'demo-today.json',
  'demo-7d.json',
  'demo-30d.json',
  'demo-all.json',
  'demo-session-details.json',
];

const TARGET_SHARES = {
  'deepseek-v4.1-flash': 0.38,
  'claude-haiku-5-5': 0.18,
  'gpt-6-luna': 0.14,
  'deepseek-v4-pro': 0.11,
  'qwen/qwen4-35b-a3b': 0.09,
  'muse-ember-1.1': 0.05,
  'beam-contributor': 0.03,
  'hy4-flash-free': 0.02,
};
const PROJECT_NAMES = [
  'botanica-api',
  'cauce-ios',
  'panel-kiosko',
  'estudio-cbn',
  'motor-rutas',
  'huerto-urbano',
  'radio-taller',
];
const TOOL_NAMES = new Set([
  'shell', 'read', 'edit', 'write', 'grep', 'glob', 'websearch', 'webfetch',
  'execute', 'subagent', 'task', 'patch', 'skill', 'question',
]);
const SNAPSHOT_KEYS = [
  'schemaVersion', 'generatedAt', 'range', 'source', 'summary', 'deltas', 'series',
  'hourly', 'weekly', 'heatmap', 'models', 'projects', 'tools', 'sessions',
  'sessionTotal', 'active', 'insights', 'limits',
];
const SUMMARY_KEYS = [
  'totalTokens', 'billableTokens', 'inputTokens', 'outputTokens', 'reasoningTokens',
  'cacheReadTokens', 'cacheWriteTokens', 'cost', 'currency', 'sessions',
  'subagentSessions', 'prompts', 'steps', 'toolCalls', 'toolSucceeded', 'toolFailed',
  'toolSuccessRate', 'activeDays', 'streakDays', 'cacheHitRate', 'cacheLeverage',
  'reasoningShare', 'tokensPerStep', 'tokensPerPrompt', 'medianFirstTokenMs',
  'medianStepDurationMs', 'medianOutputSpeed', 'avgSessionTokens', 'maxSessionTokens',
  'peakHour', 'peakWeekday', 'busyMinutes', 'tokensPerBusyMinute', 'estimatedCacheSavings',
];
const DELTA_KEYS = [
  'totalTokens', 'cost', 'sessions', 'prompts', 'outputTokens', 'cacheHitRate',
  'reasoningShare', 'medianFirstTokenMs', 'tokensPerPrompt',
];
const SERIES_POINT_KEYS = [
  't', 'label', 'totalTokens', 'inputTokens', 'outputTokens', 'reasoningTokens',
  'cacheReadTokens', 'cacheWriteTokens', 'cost', 'sessions', 'prompts', 'steps',
  'toolCalls', 'avgFirstTokenMs',
];
const MODEL_KEYS = [
  'id', 'providerID', 'variant', 'name', 'shortName', 'isFree', 'steps', 'sessions',
  'share', 'totalTokens', 'inputTokens', 'outputTokens', 'reasoningTokens',
  'cacheReadTokens', 'cacheWriteTokens', 'cost', 'cacheHitRate', 'reasoningShare',
  'tokensPerStep', 'avgFirstTokenMs', 'toolCalls', 'toolSuccessRate',
];
const SESSION_KEYS = [
  'id', 'title', 'agent', 'model', 'project', 'startedAt', 'updatedAt', 'durationMs',
  'busyMs', 'prompts', 'steps', 'toolCalls', 'toolSucceeded', 'toolFailed',
  'totalTokens', 'inputTokens', 'outputTokens', 'reasoningTokens', 'cacheReadTokens',
  'cacheWriteTokens', 'cost', 'cacheHitRate', 'reasoningShare', 'avgFirstTokenMs',
  'outputSpeed', 'status', 'parentID', 'isSubagent',
];
const STEP_KEYS = [
  'id', 'at', 'completedAt', 'agent', 'model', 'inputTokens', 'outputTokens',
  'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens', 'totalTokens', 'cost',
  'finish', 'firstTokenMs', 'durationMs', 'outputSpeed', 'toolCalls', 'toolNames',
];
const DETAIL_KEYS = ['schemaVersion', 'generatedAt', 'source', 'session', 'prompts', 'steps', 'tools'];

let snaps;
let details;
let rawFiles;

function close(actual, expected, eps, msg) {
  assert.ok(Math.abs(actual - expected) <= eps, `${msg || ''} expected ${expected}, got ${actual}`);
}

function sortedEqual(a, b) {
  assert.deepEqual(a.slice().sort(), b.slice().sort());
}

function assertKeys(obj, keys, label) {
  for (const key of keys) assert.ok(key in obj, `${label} missing key ${key}`);
}

function walkNumbers(value, trail, cb) {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `non-finite number at ${trail}`);
    cb(value, trail);
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkNumbers(item, `${trail}[${i}]`, cb));
    return;
  }
  for (const [key, child] of Object.entries(value)) walkNumbers(child, `${trail}.${key}`, cb);
}

function assertNoRawContent(value, trail = '$') {
  const forbiddenKeys = new Set([
    'text', 'content', 'reasoning', 'prompt', 'promptText', 'fileContents', 'files',
    'messages', 'raw', 'data', 'thinking', 'error', 'contentText', 'reasoningText',
  ]);
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertNoRawContent(item, `${trail}[${i}]`));
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    assert.ok(!forbiddenKeys.has(key), `forbidden content key "${key}" at ${trail}`);
    if (key === 'prompts' && Array.isArray(child)) {
      for (const entry of child) {
        assert.deepEqual(Object.keys(entry), ['at'], `prompt entry must only have at at ${trail}`);
        assert.equal(typeof entry.at, 'number');
      }
    }
    assertNoRawContent(child, `${trail}.${key}`);
  }
}

before(() => {
  snaps = {
    today: JSON.parse(fs.readFileSync(path.join(FIXTURES, 'demo-today.json'), 'utf8')),
    '7d': JSON.parse(fs.readFileSync(path.join(FIXTURES, 'demo-7d.json'), 'utf8')),
    '30d': JSON.parse(fs.readFileSync(path.join(FIXTURES, 'demo-30d.json'), 'utf8')),
    all: JSON.parse(fs.readFileSync(path.join(FIXTURES, 'demo-all.json'), 'utf8')),
  };
  details = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'demo-session-details.json'), 'utf8'));
  rawFiles = {};
  for (const name of FILE_NAMES) {
    rawFiles[name] = fs.readFileSync(path.join(FIXTURES, name), 'utf8');
  }
});

test('demo: all five fixtures exist, are copied to web and iOS, and are byte-identical', () => {
  for (const name of FILE_NAMES) {
    for (const dir of [FIXTURES, WEB_DATA, IOS_DEMO]) {
      assert.ok(fs.existsSync(path.join(dir, name)), `missing ${name} in ${dir}`);
    }
    const fixture = fs.readFileSync(path.join(FIXTURES, name));
    assert.ok(fixture.equals(fs.readFileSync(path.join(WEB_DATA, name))), `web copy differs for ${name}`);
    assert.ok(fixture.equals(fs.readFileSync(path.join(IOS_DEMO, name))), `ios copy differs for ${name}`);
  }
});

test('demo: snapshot contract, ranges and fixed anchor', () => {
  const expectedRange = {
    today: { from: Date.UTC(2026, 11, 22, 23, 0, 0), bucket: 'hour', length: 24 },
    '7d': { from: Date.UTC(2026, 11, 16, 23, 0, 0), bucket: 'day', length: 7 },
    '30d': { from: Date.UTC(2026, 10, 23, 23, 0, 0), bucket: 'day', length: 30 },
    all: { from: Date.UTC(2026, 8, 24, 22, 0, 0), bucket: 'day', length: 90 },
  };
  for (const [key, snap] of Object.entries(snaps)) {
    sortedEqual(Object.keys(snap), SNAPSHOT_KEYS);
    assert.equal(snap.schemaVersion, 1);
    assert.equal(snap.generatedAt, ANCHOR);
    assert.equal(snap.range.key, key);
    assert.equal(snap.range.to, ANCHOR);
    assert.equal(snap.range.from, expectedRange[key].from);
    assert.equal(snap.range.timezone, 'Europe/Madrid');
    assert.deepEqual(snap.source, { kind: 'demo', label: 'Datos de ejemplo', privacy: 'local' });
    assert.equal(snap.limits, null);

    assertKeys(snap.summary, SUMMARY_KEYS, `${key}.summary`);
    assert.equal(Object.keys(snap.summary).length, SUMMARY_KEYS.length);
    assert.equal(snap.summary.currency, 'USD');
    assertKeys(snap.deltas, DELTA_KEYS, `${key}.deltas`);
    assert.equal(Object.keys(snap.deltas).length, DELTA_KEYS.length);

    assert.equal(snap.series.bucket, expectedRange[key].bucket);
    assert.equal(snap.series.points.length, expectedRange[key].length);
    assert.ok(snap.series.points.length <= 400);
    for (const point of snap.series.points) {
      sortedEqual(Object.keys(point), SERIES_POINT_KEYS);
    }
    if (key === 'today') {
      assert.deepEqual(snap.series.points.map((p) => p.label), Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`));
    } else {
      assert.equal(snap.series.points[snap.series.points.length - 1].label, '23 dic');
    }

    assert.equal(snap.hourly.length, 24);
    assert.deepEqual(snap.hourly.map((h) => h.hour), Array.from({ length: 24 }, (_, i) => i));
    assert.equal(snap.weekly.length, 7);
    assert.deepEqual(snap.weekly.map((w) => w.weekday), [0, 1, 2, 3, 4, 5, 6]);
    assert.equal(snap.heatmap.length, 168);
    assert.equal(new Set(snap.heatmap.map((c) => `${c.weekday}:${c.hour}`)).size, 168);
    for (const cell of snap.heatmap) {
      assert.ok(cell.weekday >= 0 && cell.weekday <= 6);
      assert.ok(cell.hour >= 0 && cell.hour <= 23);
      assert.ok(cell.totalTokens >= 0 && cell.steps >= 0);
    }

    assert.ok(snap.insights.length >= 3 && snap.insights.length <= 5, `${key} insights count`);
    assert.equal(new Set(snap.insights.map((i) => i.id)).size, snap.insights.length);
    for (const insight of snap.insights) {
      sortedEqual(Object.keys(insight), ['id', 'tone', 'title', 'detail', 'value']);
      assert.ok(['positive', 'neutral', 'warning'].includes(insight.tone));
      assert.ok(insight.title.length > 3 && insight.detail.length > 5);
      assert.equal(typeof insight.value, 'string');
    }

    // Every session summary has the full contract shape.
    for (const session of [...snap.sessions, ...snap.active]) {
      sortedEqual(Object.keys(session), SESSION_KEYS);
      sortedEqual(Object.keys(session.model), ['id', 'providerID', 'variant', 'name', 'shortName']);
      sortedEqual(Object.keys(session.project), ['id', 'name']);
      assert.ok(['active', 'completed', 'failed', 'interrupted'].includes(session.status));
      assert.equal(session.isSubagent, session.parentID !== null);
      assert.equal(session.durationMs, Math.max(0, session.updatedAt - session.startedAt));
      assert.equal(
        session.totalTokens,
        session.inputTokens + session.outputTokens + session.reasoningTokens +
          session.cacheReadTokens + session.cacheWriteTokens,
      );
      assert.ok(session.cacheHitRate >= 0 && session.cacheHitRate <= 1);
      assert.ok(session.reasoningShare >= 0 && session.reasoningShare <= 1);
      assert.ok(session.busyMs >= 0);
    }
    walkNumbers(snap, key, () => {});
  }
});

test('demo: target volumes, costs, model shares and projects', () => {
  const today = snaps.today.summary;
  const week = snaps['7d'].summary;
  const month = snaps['30d'].summary;
  const all = snaps.all.summary;

  assert.ok(today.totalTokens >= 16_000_000 && today.totalTokens <= 28_000_000, `today tokens ${today.totalTokens}`);
  assert.ok(week.totalTokens >= 120_000_000 && week.totalTokens <= 180_000_000, `7d tokens ${week.totalTokens}`);
  assert.ok(month.totalTokens >= 500_000_000 && month.totalTokens <= 720_000_000, `30d tokens ${month.totalTokens}`);
  assert.ok(all.totalTokens >= 1_400_000_000 && all.totalTokens <= 2_000_000_000, `all tokens ${all.totalTokens}`);

  assert.ok(today.cost >= 2 && today.cost <= 6, `today cost ${today.cost}`);
  assert.ok(week.cost >= 18 && week.cost <= 45, `7d cost ${week.cost}`);
  assert.ok(month.cost >= 70 && month.cost <= 180, `30d cost ${month.cost}`);
  assert.ok(all.cost > 0);

  for (const [key, snap] of Object.entries(snaps)) {
    const s = snap.summary;
    const cacheShare = s.cacheReadTokens / s.totalTokens;
    assert.ok(cacheShare >= 0.88 && cacheShare <= 0.96, `${key} cache share ${cacheShare}`);
    assert.equal(s.totalTokens, s.inputTokens + s.outputTokens + s.reasoningTokens + s.cacheReadTokens + s.cacheWriteTokens);
    assert.equal(s.billableTokens, s.inputTokens + s.outputTokens + s.reasoningTokens + s.cacheWriteTokens);
    close(s.cacheHitRate, s.cacheReadTokens / (s.inputTokens + s.cacheReadTokens + s.cacheWriteTokens), 1e-5, `${key} cacheHitRate`);
    close(s.cacheLeverage, s.cacheReadTokens / Math.max(1, s.inputTokens + s.cacheWriteTokens), 1e-4, `${key} leverage`);
    close(s.reasoningShare, s.reasoningTokens / (s.outputTokens + s.reasoningTokens), 1e-5, `${key} reasoningShare`);
    close(s.tokensPerStep, s.totalTokens / s.steps, 1e-4, `${key} tokensPerStep`);
    close(s.tokensPerPrompt, s.totalTokens / s.prompts, 1e-4, `${key} tokensPerPrompt`);
    assert.equal(s.toolCalls, s.toolSucceeded + s.toolFailed);
    close(s.toolSuccessRate, s.toolSucceeded / (s.toolSucceeded + s.toolFailed), 1e-5, `${key} toolSuccessRate`);
    assert.ok(s.medianFirstTokenMs !== null && s.medianFirstTokenMs > 0);
    assert.ok(s.medianStepDurationMs !== null && s.medianStepDurationMs > 0);
    assert.ok(s.medianOutputSpeed !== null && s.medianOutputSpeed > 0);
    assert.ok(s.estimatedCacheSavings !== null && s.estimatedCacheSavings > 0);
    assert.ok(s.streakDays >= 1);
    assert.ok(s.activeDays >= 1);

    // Model portfolio: 8 models with the requested approximate shares.
    assert.equal(snap.models.length, 8);
    sortedEqual(snap.models.map((m) => m.id), Object.keys(TARGET_SHARES));
    let shareSum = 0;
    let paid = 0;
    let freeWithOpenCode = 0;
    let tokenSum = 0;
    for (const model of snap.models) {
      sortedEqual(Object.keys(model), MODEL_KEYS);
      close(model.share, model.totalTokens / s.totalTokens, 1e-5, `${key} ${model.id} share`);
      close(model.share, TARGET_SHARES[model.id], 0.004, `${key} ${model.id} target share`);
      close(model.tokensPerStep, model.totalTokens / model.steps, 1e-4);
      assert.equal(model.isFree, model.providerID === 'opencode' || /free/i.test(model.id));
      if (model.cost > 0) paid += 1;
      if (model.providerID === 'opencode') freeWithOpenCode += 1;
      assert.ok(model.name.length > 2 && model.shortName.length > 1);
      shareSum += model.share;
      tokenSum += model.totalTokens;
    }
    close(shareSum, 1, 1e-4, `${key} model share sum`);
    assert.equal(tokenSum, s.totalTokens);
    assert.ok(paid >= 3, `${key} paid models`);
    assert.equal(freeWithOpenCode, 2, `${key} free opencode models`);
    for (let i = 1; i < snap.models.length; i += 1) {
      assert.ok(snap.models[i - 1].totalTokens >= snap.models[i].totalTokens);
    }
    assert.equal(snap.models[0].id, 'deepseek-v4.1-flash');

    // Projects: all seven developer names, sorted by tokens.
    sortedEqual(snap.projects.map((p) => p.name), PROJECT_NAMES);
    let projectShare = 0;
    let projectTokens = 0;
    for (const project of snap.projects) {
      sortedEqual(Object.keys(project), ['id', 'name', 'sessions', 'totalTokens', 'cost', 'share', 'lastActiveAt']);
      close(project.share, project.totalTokens / s.totalTokens, 1e-5);
      projectShare += project.share;
      projectTokens += project.totalTokens;
      assert.ok(project.lastActiveAt >= snap.range.from && project.lastActiveAt < snap.range.to);
    }
    close(projectShare, 1, 1e-4);
    assert.equal(projectTokens, s.totalTokens);
    for (let i = 1; i < snap.projects.length; i += 1) {
      assert.ok(snap.projects[i - 1].totalTokens >= snap.projects[i].totalTokens);
    }

    // Tools ledger.
    const toolCalls = snap.tools.reduce((a, t) => a + t.calls, 0);
    assert.equal(toolCalls, s.toolCalls);
    assert.ok(snap.tools.length >= 8);
    for (const tool of snap.tools) {
      sortedEqual(Object.keys(tool), ['name', 'calls', 'succeeded', 'failed', 'successRate', 'share', 'avgDurationMs']);
      assert.ok(TOOL_NAMES.has(tool.name), `unexpected tool ${tool.name}`);
      assert.equal(tool.calls, tool.succeeded + tool.failed);
      close(tool.successRate, tool.succeeded / tool.calls, 1e-5);
      close(tool.share, tool.calls / s.toolCalls, 1e-5);
      assert.ok(tool.avgDurationMs !== null && tool.avgDurationMs > 0);
    }
    for (let i = 1; i < snap.tools.length; i += 1) {
      assert.ok(snap.tools[i - 1].calls >= snap.tools[i].calls);
    }
  }
});

test('demo: series, hourly, weekly and heatmap reconcile and ranges nest', () => {
  for (const [key, snap] of Object.entries(snaps)) {
    const s = snap.summary;
    const points = snap.series.points;
    assert.equal(points.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens, `${key} series tokens`);
    close(points.reduce((a, p) => a + p.cost, 0), s.cost, 1e-4, `${key} series cost`);
    assert.equal(points.reduce((a, p) => a + p.steps, 0), s.steps, `${key} series steps`);
    assert.equal(points.reduce((a, p) => a + p.prompts, 0), s.prompts, `${key} series prompts`);
    assert.equal(points.reduce((a, p) => a + p.toolCalls, 0), s.toolCalls, `${key} series toolCalls`);
    assert.equal(points.reduce((a, p) => a + p.inputTokens + p.outputTokens + p.reasoningTokens + p.cacheReadTokens + p.cacheWriteTokens, 0), s.totalTokens);

    assert.equal(snap.hourly.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens, `${key} hourly tokens`);
    assert.equal(snap.hourly.reduce((a, p) => a + p.steps, 0), s.steps, `${key} hourly steps`);
    assert.equal(snap.hourly.reduce((a, p) => a + p.prompts, 0), s.prompts, `${key} hourly prompts`);
    assert.equal(snap.weekly.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens, `${key} weekly tokens`);
    assert.equal(snap.weekly.reduce((a, p) => a + p.steps, 0), s.steps, `${key} weekly steps`);
    assert.equal(snap.heatmap.reduce((a, p) => a + p.totalTokens, 0), s.totalTokens, `${key} heatmap tokens`);
    assert.equal(snap.heatmap.reduce((a, p) => a + p.steps, 0), s.steps, `${key} heatmap steps`);

    // Peak values tie back to the breakdowns.
    const peakHourValue = Math.max(...snap.hourly.map((h) => h.totalTokens));
    assert.equal(snap.hourly[s.peakHour].totalTokens, peakHourValue);
    const peakDayValue = Math.max(...snap.weekly.map((w) => w.totalTokens));
    assert.equal(snap.weekly[s.peakWeekday].totalTokens, peakDayValue);
  }

  // Today's rhythm: quiet 02–07, morning ramp, afternoon dip, evening peak at 22.
  const todayHourly = snaps.today.hourly;
  for (let h = 2; h <= 7; h += 1) assert.equal(todayHourly[h].totalTokens, 0, `hour ${h} should be quiet`);
  assert.equal(snaps.today.summary.peakHour, 22);
  assert.equal(snaps.today.summary.peakWeekday, 2); // Wednesday 23 Dec
  const peakSeriesPoint = snaps.today.series.points.reduce((best, p) => (p.totalTokens > best.totalTokens ? p : best));
  assert.equal(peakSeriesPoint.label, '22:00');
  assert.equal(snaps.today.series.points[23].totalTokens, 0);
  const morning = todayHourly.slice(8, 14).reduce((a, p) => a + p.totalTokens, 0);
  const afternoon = todayHourly.slice(14, 18).reduce((a, p) => a + p.totalTokens, 0);
  const evening = todayHourly.slice(18, 23).reduce((a, p) => a + p.totalTokens, 0);
  assert.ok(morning > 0 && evening > morning && morning > afternoon);

  // Session ids nest: today ⊆ 7d ⊆ 30d ⊆ all.
  const sets = {};
  for (const [key, snap] of Object.entries(snaps)) {
    sets[key] = new Set(snap.sessions.map((s) => s.id));
    assert.equal(snap.sessionTotal, snap.sessions.length, `${key} sessionTotal should equal listed sessions`);
    assert.ok(snap.sessions.length <= 100);
    for (let i = 1; i < snap.sessions.length; i += 1) {
      assert.ok(snap.sessions[i - 1].updatedAt >= snap.sessions[i].updatedAt, `${key} sessions sorted`);
    }
  }
  for (const id of sets.today) assert.ok(sets['7d'].has(id), `today session ${id} missing from 7d`);
  for (const id of sets['7d']) assert.ok(sets['30d'].has(id), `7d session ${id} missing from 30d`);
  for (const id of sets['30d']) assert.ok(sets.all.has(id), `30d session ${id} missing from all`);

  // Daily series nest exactly: last 7 / last 30 day buckets reconcile.
  const allPts = snaps.all.series.points;
  const monthPts = snaps['30d'].series.points;
  const weekPts = snaps['7d'].series.points;
  const sum = (arr, key) => arr.reduce((a, p) => a + p[key], 0);
  assert.equal(weekPts[weekPts.length - 1].totalTokens, snaps.today.summary.totalTokens);
  assert.equal(monthPts[monthPts.length - 1].totalTokens, snaps.today.summary.totalTokens);
  assert.equal(allPts[allPts.length - 1].totalTokens, snaps.today.summary.totalTokens);
  assert.equal(sum(monthPts.slice(-7), 'totalTokens'), snaps['7d'].summary.totalTokens);
  assert.equal(sum(allPts.slice(-30), 'totalTokens'), snaps['30d'].summary.totalTokens);
  assert.equal(sum(allPts.slice(-7), 'totalTokens'), snaps['7d'].summary.totalTokens);
  assert.equal(sum(monthPts.slice(-7), 'steps'), snaps['7d'].summary.steps);
  assert.equal(sum(allPts.slice(-30), 'steps'), snaps['30d'].summary.steps);
  close(sum(monthPts.slice(-7), 'cost'), snaps['7d'].summary.cost, 1e-4);
  close(sum(allPts.slice(-30), 'cost'), snaps['30d'].summary.cost, 1e-4);

  // Active session: exactly one, recent and active in every snapshot.
  for (const [key, snap] of Object.entries(snaps)) {
    assert.equal(snap.active.length, 1, `${key} active count`);
    const live = snap.active[0];
    assert.equal(live.id, 'ses_demo_live');
    assert.equal(live.status, 'active');
    assert.equal(live.isSubagent, false);
    assert.ok(live.updatedAt <= snap.generatedAt);
    assert.ok(snap.generatedAt - live.updatedAt <= 120_000);
    const listed = snap.sessions.find((s) => s.id === 'ses_demo_live');
    assert.ok(listed, `${key} live session should be listed`);
    assert.deepEqual(listed, live);
  }

  // Deltas: all-range null; today/7d/30d have real previous windows.
  for (const k of Object.keys(snaps.today.deltas)) {
    assert.equal(snaps.all.deltas[k], null, `all delta ${k}`);
    assert.notEqual(snaps.today.deltas[k], null, `today delta ${k}`);
    assert.notEqual(snaps['7d'].deltas[k], null, `7d delta ${k}`);
    assert.notEqual(snaps['30d'].deltas[k], null, `30d delta ${k}`);
  }
});

test('demo: session details cover every session and match summaries exactly', () => {
  const idsInSnapshots = new Set();
  const summaryById = new Map();
  for (const snap of Object.values(snaps)) {
    for (const session of [...snap.sessions, ...snap.active]) {
      idsInSnapshots.add(session.id);
      if (!summaryById.has(session.id)) summaryById.set(session.id, session);
    }
  }
  const detailIds = Object.keys(details);
  assert.ok(detailIds.length <= 80);
  assert.ok(detailIds.length >= idsInSnapshots.size);
  for (const id of idsInSnapshots) {
    assert.ok(details[id], `missing detail for ${id}`);
  }
  for (const id of snaps['30d'].sessions.map((s) => s.id)) assert.ok(details[id]);
  for (const id of snaps['7d'].sessions.map((s) => s.id)) assert.ok(details[id]);
  for (const id of snaps.today.sessions.map((s) => s.id)) assert.ok(details[id]);

  let maxSteps = 0;
  let largeSessions = 0;
  let errorSteps = 0;
  const finishValues = new Set();
  for (const [id, detail] of Object.entries(details)) {
    sortedEqual(Object.keys(detail), DETAIL_KEYS);
    assert.equal(detail.schemaVersion, 1);
    assert.equal(detail.generatedAt, ANCHOR);
    assert.deepEqual(detail.source, { kind: 'demo', label: 'Datos de ejemplo', privacy: 'local' });
    assert.equal(detail.session.id, id);
    assert.deepEqual(detail.session, summaryById.get(id), `summary mismatch for ${id}`);

    const session = detail.session;
    assert.ok(detail.steps.length >= 4 && detail.steps.length <= 48, `${id} steps ${detail.steps.length}`);
    assert.equal(detail.steps.length, session.steps, `${id} steps count`);
    maxSteps = Math.max(maxSteps, detail.steps.length);
    if (detail.steps.length >= 30) largeSessions += 1;

    assert.equal(detail.prompts.length, session.prompts, `${id} prompts count`);
    for (const entry of detail.prompts) {
      assert.deepEqual(Object.keys(entry), ['at']);
      assert.equal(typeof entry.at, 'number');
    }
    for (let i = 1; i < detail.prompts.length; i += 1) {
      assert.ok(detail.prompts[i - 1].at <= detail.prompts[i].at, `${id} prompts sorted`);
      assert.ok(detail.prompts[i].at <= detail.steps[detail.steps.length - 1].completedAt + 1000);
    }

    let stepTokenSum = 0;
    let stepToolSum = 0;
    for (let i = 0; i < detail.steps.length; i += 1) {
      const step = detail.steps[i];
      sortedEqual(Object.keys(step), STEP_KEYS);
      sortedEqual(Object.keys(step.model), ['id', 'providerID', 'variant', 'name', 'shortName']);
      assert.equal(typeof step.id, 'string');
      assert.equal(typeof step.completedAt, 'number');
      assert.ok(step.completedAt >= step.at, `${id} step ${i} completedAt before at`);
      assert.equal(typeof step.agent, 'string');
      assert.equal(
        step.totalTokens,
        step.inputTokens + step.outputTokens + step.reasoningTokens + step.cacheReadTokens + step.cacheWriteTokens,
      );
      assert.ok(step.totalTokens >= 0);
      assert.ok(step.cost >= 0);
      assert.ok(typeof step.finish === 'string' && step.finish.length > 0);
      finishValues.add(step.finish);
      assert.ok(step.firstTokenMs === null || step.firstTokenMs >= 0);
      assert.ok(step.durationMs === null || step.durationMs >= 0);
      assert.ok(step.outputSpeed === null || step.outputSpeed >= 0);
      if (step.finish === 'error') {
        errorSteps += 1;
        assert.equal(step.totalTokens, 0, 'error step should have zero tokens');
      }
      assert.ok(Array.isArray(step.toolNames));
      assert.equal(new Set(step.toolNames).size, step.toolNames.length, 'toolNames unique');
      for (const name of step.toolNames) assert.ok(TOOL_NAMES.has(name));
      if (step.durationMs && step.durationMs > 0) {
        close(step.outputSpeed, (step.outputTokens + step.reasoningTokens) / (step.durationMs / 1000), 1e-4);
      }
      if (i > 0) assert.ok(detail.steps[i - 1].at <= step.at, `${id} steps sorted`);
      stepTokenSum += step.totalTokens;
      stepToolSum += step.toolCalls;
    }
    assert.equal(stepTokenSum, session.totalTokens, `${id} step token sum`);
    assert.equal(stepToolSum, session.toolCalls, `${id} step tool sum`);
    assert.equal(detail.steps.filter((s) => s.finish === 'error').length <= 1, true);

    const toolCalls = detail.tools.reduce((a, t) => a + t.calls, 0);
    assert.equal(toolCalls, session.toolCalls, `${id} tool calls sum`);
    for (const tool of detail.tools) {
      sortedEqual(Object.keys(tool), ['name', 'calls', 'succeeded', 'failed', 'successRate', 'share', 'avgDurationMs']);
      assert.ok(TOOL_NAMES.has(tool.name));
      assert.equal(tool.calls, tool.succeeded + tool.failed);
      close(tool.successRate, tool.succeeded / tool.calls, 1e-5);
      if (session.toolCalls > 0) close(tool.share, tool.calls / session.toolCalls, 1e-5);
    }
    for (let i = 1; i < detail.tools.length; i += 1) {
      assert.ok(detail.tools[i - 1].calls >= detail.tools[i].calls);
    }
  }
  assert.ok(maxSteps >= 30 && largeSessions >= 2, 'expected a few larger sessions');
  assert.ok(errorSteps >= 1, 'expected error steps in details');
  assert.ok(finishValues.has('tool-calls') && finishValues.has('stop') && finishValues.has('error'));
});

test('demo: no prompt/message/file content or raw text keys in any fixture', () => {
  for (const snap of Object.values(snaps)) assertNoRawContent(snap, 'snapshot');
  assertNoRawContent(details, 'details');

  for (const [name, raw] of Object.entries(rawFiles)) {
    assert.ok(!/"text"\s*:/.test(raw), `${name} has text key`);
    assert.ok(!/"content"\s*:/.test(raw), `${name} has content key`);
    assert.ok(!/"reasoning"\s*:/.test(raw), `${name} has reasoning key`);
    assert.ok(!/"promptText"\s*:/.test(raw), `${name} has promptText key`);
    assert.ok(!/"fileContents"\s*:/.test(raw), `${name} has fileContents key`);
    assert.ok(!/"data"\s*:/.test(raw), `${name} has data key`);
    assert.ok(!/SECRET_/i.test(raw), `${name} contains sentinel-like secret`);
  }
});
