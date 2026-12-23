#!/usr/bin/env node
// Hub-side contract validator for Cauce demo fixtures.
// Usage: node tools/validate-fixtures.mjs [fixturesDir]
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2] ?? 'fixtures';
const ranges = ['today', '7d', '30d', 'all'];
const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);
const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= Math.max(1, Math.abs(a), Math.abs(b)) * tol;

const requiredSnapshot = ['schemaVersion', 'generatedAt', 'range', 'source', 'summary', 'deltas', 'series', 'hourly', 'weekly', 'heatmap', 'models', 'projects', 'tools', 'sessions', 'sessionTotal', 'active', 'insights'];
const requiredSummary = ['totalTokens', 'billableTokens', 'inputTokens', 'outputTokens', 'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens', 'cost', 'currency', 'sessions', 'subagentSessions', 'prompts', 'steps', 'toolCalls', 'toolSucceeded', 'toolFailed', 'toolSuccessRate', 'activeDays', 'streakDays', 'cacheHitRate', 'cacheLeverage', 'reasoningShare', 'tokensPerStep', 'tokensPerPrompt', 'medianFirstTokenMs', 'medianStepDurationMs', 'medianOutputSpeed', 'avgSessionTokens', 'maxSessionTokens', 'peakHour', 'peakWeekday', 'busyMinutes', 'tokensPerBusyMinute', 'estimatedCacheSavings'];
const requiredSession = ['id', 'title', 'agent', 'model', 'project', 'startedAt', 'updatedAt', 'durationMs', 'busyMs', 'prompts', 'steps', 'toolCalls', 'toolSucceeded', 'toolFailed', 'totalTokens', 'inputTokens', 'outputTokens', 'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens', 'cost', 'cacheHitRate', 'reasoningShare', 'avgFirstTokenMs', 'outputSpeed', 'status', 'parentID', 'isSubagent'];
const requiredModel = ['id', 'providerID', 'variant', 'name', 'shortName', 'isFree', 'steps', 'sessions', 'share', 'totalTokens', 'inputTokens', 'outputTokens', 'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens', 'cost', 'cacheHitRate', 'reasoningShare', 'tokensPerStep', 'avgFirstTokenMs', 'toolCalls', 'toolSuccessRate'];
const requiredTool = ['name', 'calls', 'succeeded', 'failed', 'successRate', 'share', 'avgDurationMs'];
const forbiddenKeys = new Set(['text', 'prompt', 'content', 'reasoningText', 'rawText', 'apiKey', 'password', 'authorization', 'secret', 'credential', 'accessToken', 'refreshToken']);

function checkKeys(obj, keys, where) {
  for (const k of keys) if (!(k in obj)) err(`${where}: missing key "${k}"`);
}
function scanForbidden(node, where) {
  if (Array.isArray(node)) return node.forEach((v, i) => scanForbidden(v, `${where}[${i}]`));
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (forbiddenKeys.has(k)) err(`${where}: forbidden key "${k}" (privacy)`);
      scanForbidden(v, `${where}.${k}`);
    }
  }
}

const snaps = {};
for (const r of ranges) {
  const file = `demo-${r}.json`;
  if (!fs.existsSync(path.join(dir, file))) { err(`missing ${file}`); continue; }
  let s;
  try { s = read(file); } catch (e) { err(`${file}: invalid JSON ${e.message}`); continue; }
  snaps[r] = s;
  const where = file;
  checkKeys(s, requiredSnapshot, where);
  scanForbidden(s, where);
  if (s.schemaVersion !== 1) err(`${where}: schemaVersion must be 1`);
  if (s.range?.key !== r) err(`${where}: range.key is ${s.range?.key}, expected ${r}`);
  if (s.source?.kind !== 'demo') err(`${where}: source.kind must be "demo"`);
  if (s.source?.label !== 'Datos de ejemplo') warn(`${where}: source.label is "${s.source?.label}"`);
  checkKeys(s.summary ?? {}, requiredSummary, `${where}.summary`);
  const sm = s.summary ?? {};
  if (!near(sm.totalTokens, sm.inputTokens + sm.outputTokens + sm.reasoningTokens + sm.cacheReadTokens + sm.cacheWriteTokens)) err(`${where}: totalTokens != sum of kinds`);
  if (!near(sm.billableTokens, sm.inputTokens + sm.outputTokens + sm.reasoningTokens + sm.cacheWriteTokens)) err(`${where}: billableTokens mismatch`);
  if (sm.totalTokens > 0 && sm.cost <= 0) err(`${where}: demo cost must be > 0`);
  if (s.range?.from >= s.range?.to) err(`${where}: range from >= to`);

  const pts = s.series?.points ?? [];
  const expectedLen = r === 'today' ? 24 : r === '7d' ? 7 : r === '30d' ? 30 : null;
  if (s.series?.bucket !== (r === 'today' ? 'hour' : 'day')) err(`${where}: series.bucket wrong`);
  if (expectedLen !== null && pts.length !== expectedLen) err(`${where}: series length ${pts.length}, expected ${expectedLen}`);
  if (r === 'all' && (pts.length < 30 || pts.length > 400)) err(`${where}: all series length ${pts.length} out of range`);
  if (pts.some((p) => !isNum(p.totalTokens))) err(`${where}: series point missing totalTokens`);
  const seriesSum = pts.reduce((a, p) => a + (p.totalTokens ?? 0), 0);
  if (!near(seriesSum, sm.totalTokens, 1e-4)) err(`${where}: series sum ${seriesSum} != summary.totalTokens ${sm.totalTokens}`);
  for (const key of ['inputTokens', 'outputTokens', 'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens']) {
    const a = pts.reduce((x, p) => x + (p[key] ?? 0), 0);
    if (!near(a, sm[key], 1e-4)) err(`${where}: series ${key} sum ${a} != summary.${key} ${sm[key]}`);
  }
  if (s.hourly?.length !== 24) err(`${where}: hourly length ${s.hourly?.length}`);
  if (s.weekly?.length !== 7) err(`${where}: weekly length ${s.weekly?.length}`);
  if (s.heatmap?.length !== 168) err(`${where}: heatmap length ${s.heatmap?.length}`);
  if (new Set((s.hourly ?? []).map((h) => h.hour)).size !== 24) err(`${where}: hourly hours not unique 0..23`);
  if ((s.weekly ?? []).reduce((a, w) => a + w.totalTokens, 0) !== sm.totalTokens) warn(`${where}: weekly sum differs from totalTokens`);
  if ((s.heatmap ?? []).reduce((a, w) => a + w.totalTokens, 0) !== sm.totalTokens) warn(`${where}: heatmap sum differs from totalTokens`);
  if (s.models?.length !== 8) warn(`${where}: expected 8 models, got ${s.models?.length}`);
  s.models?.forEach((m, i) => { checkKeys(m, requiredModel, `${where}.models[${i}]`); if (!isNum(m.totalTokens)) err(`${where}.models[${i}]: totalTokens not numeric`); });
  const modelSum = (s.models ?? []).reduce((a, m) => a + m.totalTokens, 0);
  if (!near(modelSum, sm.totalTokens, 1e-4)) err(`${where}: models sum ${modelSum} != summary.totalTokens ${sm.totalTokens}`);
  if (!near((s.models ?? []).reduce((a, m) => a + m.share, 0), 1, 0.02)) err(`${where}: model shares do not sum to ~1`);
  if (s.projects?.length !== 7) warn(`${where}: expected 7 projects, got ${s.projects?.length}`);
  s.tools?.forEach((t, i) => checkKeys(t, requiredTool, `${where}.tools[${i}]`));
  const toolCallsSum = (s.tools ?? []).reduce((a, t) => a + t.calls, 0);
  if (toolCallsSum !== sm.toolCalls) warn(`${where}: tools calls ${toolCallsSum} != summary.toolCalls ${sm.toolCalls}`);
  if (!Array.isArray(s.insights) || s.insights.length < 3 || s.insights.length > 5) err(`${where}: insights length ${s.insights?.length} (need 3–5)`);
  s.insights?.forEach((ins, i) => checkKeys(ins, ['id', 'tone', 'title', 'detail', 'value'], `${where}.insights[${i}]`));
  if (!Array.isArray(s.active) || s.active.length !== 1) err(`${where}: active should contain exactly 1 demo live session, got ${s.active?.length}`);
  s.active?.forEach((a, i) => checkKeys(a, requiredSession, `${where}.active[${i}]`));
  if (!(s.sessions ?? []).some((x) => x.status === 'active')) err(`${where}: sessions list lacks the active session`);
  if (sm.cacheHitRate < 0.85 || sm.cacheHitRate > 0.98) warn(`${where}: cacheHitRate ${sm.cacheHitRate} outside 0.85–0.98`);
  s.sessions?.forEach((x, i) => checkKeys(x, requiredSession, `${where}.sessions[${i}]`));
}

// Cross-snapshot consistency.
const ids = Object.fromEntries(ranges.map((r) => [r, new Set((snaps[r]?.sessions ?? []).map((x) => x.id))]));
if (snaps.today && snaps['7d']) for (const id of ids.today) if (!ids['7d'].has(id)) err(`today session ${id} missing from 7d`);
if (snaps['7d'] && snaps['30d']) for (const id of ids['7d']) if (!ids['30d'].has(id)) err(`7d session ${id} missing from 30d`);
if (snaps['30d'] && snaps.all) for (const id of ids['30d']) if (!ids.all.has(id)) err(`30d session ${id} missing from all`);
if (snaps.today && snaps['7d'] && snaps.today.summary.totalTokens > snaps['7d'].summary.totalTokens) err('today total > 7d total');
if (snaps['7d'] && snaps['30d'] && snaps['7d'].summary.totalTokens > snaps['30d'].summary.totalTokens) err('7d total > 30d total');
if (snaps['30d'] && snaps.all && snaps['30d'].summary.totalTokens > snaps.all.summary.totalTokens) err('30d total > all total');
if (snaps.today && snaps['7d'] && !near(snaps.today.generatedAt, snaps['7d'].generatedAt, 0)) err('generatedAt differs between snapshots');

// Session details.
let details = {};
if (!fs.existsSync(path.join(dir, 'demo-session-details.json'))) err('missing demo-session-details.json');
else {
  details = read('demo-session-details.json');
  scanForbidden(details, 'details');
  const sessionsById = new Map();
  for (const r of ranges) for (const x of snaps[r]?.sessions ?? []) sessionsById.set(x.id, x);
  for (const r of ranges) for (const x of snaps[r]?.active ?? []) if (!sessionsById.has(x.id)) sessionsById.set(x.id, x);
  const requiredEvery = new Set([...(ids.today ?? []), ...(ids['7d'] ?? []), ...(ids['30d'] ?? [])]);
  for (const id of requiredEvery) if (!details[id]) err(`details missing for session ${id} (present in today/7d/30d)`);
  for (const x of ids.all ?? []) if (!details[x]) warn(`details missing for all-only session ${x}`);
  for (const [id, d] of Object.entries(details)) {
    const w = `details[${id}]`;
    checkKeys(d, ['schemaVersion', 'generatedAt', 'source', 'session', 'prompts', 'steps', 'tools'], w);
    const s = d.session ?? {};
    checkKeys(s, requiredSession, `${w}.session`);
    const ref = sessionsById.get(id);
    if (ref) {
      for (const k of ['totalTokens', 'inputTokens', 'outputTokens', 'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens', 'cost', 'steps', 'prompts', 'toolCalls', 'title', 'model', 'project']) {
        if (JSON.stringify(s[k]) !== JSON.stringify(ref[k])) {
          // model may carry variant null vs omitted; compare ids dynamically
          if (k === 'model' && s.model?.id === ref.model?.id && s.model?.providerID === ref.model?.providerID) continue;
          err(`${w}: session.${k} (${JSON.stringify(s[k])}) != snapshot (${JSON.stringify(ref[k])})`);
        }
      }
    }
    const steps = d.steps ?? [];
    if (steps.length !== s.steps) err(`${w}: steps.length ${steps.length} != session.steps ${s.steps}`);
    for (const k of ['inputTokens', 'outputTokens', 'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens', 'totalTokens']) {
      const sum = steps.reduce((a, st) => a + (st[k] ?? 0), 0);
      if (sum !== s[k]) err(`${w}: step ${k} sum ${sum} != session.${k} ${s[k]}`);
    }
    if (!Array.isArray(d.prompts) || d.prompts.length !== s.prompts) err(`${w}: prompts.length ${d.prompts?.length} != session.prompts ${s.prompts}`);
    steps.forEach((st, i) => checkKeys(st, ['id', 'at', 'completedAt', 'agent', 'model', 'inputTokens', 'outputTokens', 'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens', 'totalTokens', 'cost', 'finish', 'firstTokenMs', 'durationMs', 'outputSpeed', 'toolCalls', 'toolNames'], `${w}.steps[${i}]`));
    if (steps.some((st, i) => i > 0 && st.at < steps[i - 1].at)) err(`${w}: steps not chronological`);
  }
}

if (!errors.length && !warnings.length) console.log(`✓ Fixtures valid: ${ranges.length} snapshots, ${Object.keys(details).length} session details.`);
else {
  if (warnings.length) { console.log(`Warnings (${warnings.length}):`); warnings.slice(0, 25).forEach((w) => console.log('  ⚠', w)); }
  if (errors.length) { console.log(`Errors (${errors.length}):`); errors.slice(0, 50).forEach((e) => console.log('  ✗', e)); }
  if (!errors.length) console.log(`✓ Fixtures valid with warnings: ${ranges.length} snapshots, ${Object.keys(details).length} details.`);
}
process.exit(errors.length ? 1 : 0);
