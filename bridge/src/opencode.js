// Read-only OpenCode V2 ingestion and snapshot/detail aggregation.
// Pure aggregation functions take a normalised in-memory data set so the same
// code powers live requests and the deterministic demo generator.

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  dateKeyAddDays,
  dateKeyDayStart,
  daysBetweenLocalKeys,
  formatDayLabel,
  formatHourLabel,
  localDateKey,
  localHour,
  localWeekday,
  localParts,
  rangeBoundaries,
  zonedTimeToUtc,
} from './time.js';
import {
  SOURCE_OPENCODE,
  UNKNOWN_MODEL,
  buildInsights,
  cacheSavingsForStep,
  isFreeModel,
  makeModelRef,
  modelGroupKey,
} from './format.js';

export const DB_UNAVAILABLE_ERROR =
  'No se pudo leer la base de datos de OpenCode. Comprueba CAUCE_DB.';
const ACTIVE_WINDOW_MS = 30 * 60 * 1000;

// ---------------------------------------------------------------------------
// Small value helpers
// ---------------------------------------------------------------------------

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function nonEmptyString(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function r6(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 1e6) / 1e6;
}

function ratio(numerator, denominator) {
  if (!denominator || !Number.isFinite(denominator) || !Number.isFinite(numerator)) return 0;
  return r6(numerator / denominator);
}

function mean(values) {
  if (!values.length) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return r6(sum / values.length);
}

function median(values) {
  if (!values.length) return null;
  const arr = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(arr.length / 2);
  if (arr.length % 2 === 1) return r6(arr[mid]);
  return r6((arr[mid - 1] + arr[mid]) / 2);
}

function parseJsonObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parseModelObject(value) {
  let obj = value;
  if (typeof value === 'string') {
    const parsed = parseJsonObject(value.trim());
    if (parsed) obj = parsed;
    else {
      const id = value.trim();
      return id ? { id, providerID: '', variant: undefined } : null;
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  if (!id) return null;
  const providerID =
    typeof obj.providerID === 'string'
      ? obj.providerID
      : typeof obj.provider_id === 'string'
        ? obj.provider_id
        : '';
  const variant = typeof obj.variant === 'string' && obj.variant.trim() ? obj.variant.trim() : undefined;
  return { id, providerID, variant };
}

function emptyTokens() {
  return { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };
}

function tokensFrom(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const cache = obj.cache && typeof obj.cache === 'object' ? obj.cache : {};
  return {
    input: num(obj.input ?? obj.inputTokens),
    output: num(obj.output ?? obj.outputTokens),
    reasoning: num(obj.reasoning ?? obj.reasoningTokens),
    cacheRead: num(cache.read ?? obj.cacheRead ?? obj.cache_read ?? obj.cacheReadTokens),
    cacheWrite: num(cache.write ?? obj.cacheWrite ?? obj.cache_write ?? obj.cacheWriteTokens),
  };
}

function totalOf(tokens) {
  return (
    num(tokens.input) + num(tokens.output) + num(tokens.reasoning) + num(tokens.cacheRead) + num(tokens.cacheWrite)
  );
}

function addTokens(target, tokens) {
  target.inputTokens += tokens.input;
  target.outputTokens += tokens.output;
  target.reasoningTokens += tokens.reasoning;
  target.cacheReadTokens += tokens.cacheRead;
  target.cacheWriteTokens += tokens.cacheWrite;
  target.totalTokens += totalOf(tokens);
}

function cacheHitRateOf(tokens) {
  return ratio(tokens.cacheRead, tokens.input + tokens.cacheRead + tokens.cacheWrite);
}

function cacheLeverageOf(tokens) {
  return r6(tokens.cacheRead / Math.max(1, tokens.input + tokens.cacheWrite));
}

function reasoningShareOf(tokens) {
  return ratio(tokens.reasoning, tokens.output + tokens.reasoning);
}

function lowerBound(arr, value) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function hasAnyBetween(sortedTimes, from, to) {
  if (!sortedTimes || !sortedTimes.length) return false;
  const idx = lowerBound(sortedTimes, from);
  return idx < sortedTimes.length && sortedTimes[idx] < to;
}

// ---------------------------------------------------------------------------
// Database access (strictly read-only)
// ---------------------------------------------------------------------------

export function openDatabase(dbPath) {
  if (!fs.existsSync(dbPath)) throw new Error('DB_NOT_FOUND');
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 1000');
  } catch {
    // pragma is best-effort; reads still work if it is rejected
  }
  return db;
}

export function readHealth(dbPath, now = Date.now()) {
  const base = {
    ok: false,
    name: 'cauce-bridge',
    version: '1.0.0',
    time: now,
    opencode: { connected: false, dbPath, version: null },
  };
  let db = null;
  try {
    db = openDatabase(dbPath);
    const table = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'session_v2'")
      .get();
    if (!table) {
      return {
        ...base,
        error: 'La base de datos no parece ser de OpenCode. Comprueba CAUCE_DB.',
      };
    }
    const row = db
      .prepare(
        'SELECT version FROM session_v2 WHERE version IS NOT NULL ORDER BY time_updated DESC, time_created DESC LIMIT 1',
      )
      .get();
    const version = row && typeof row.version === 'string' && row.version.trim() ? row.version.trim() : null;
    return {
      ...base,
      ok: true,
      opencode: { connected: true, dbPath, version },
    };
  } catch (err) {
    const missing = err && err.message === 'DB_NOT_FOUND';
    return {
      ...base,
      error: missing
        ? 'No se encontró la base de datos de OpenCode. Comprueba que existe y que CAUCE_DB apunta a la ruta correcta.'
        : 'No se pudo abrir la base de datos de OpenCode. Comprueba CAUCE_DB y sus permisos de lectura.',
    };
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  }
}

function selectOptional(db, sql) {
  try {
    return db.prepare(sql).all();
  } catch {
    return [];
  }
}

function projectNameFrom(project, projectId) {
  const explicit = project && nonEmptyString(project.name);
  if (explicit) return explicit;
  const worktree = project && typeof project.worktree === 'string' ? project.worktree.replace(/\/+$/, '') : '';
  if (worktree) {
    const base = path.basename(worktree);
    if (base) return base;
  }
  return projectId || 'Sin proyecto';
}

function extractSession(row) {
  const id = String(row.id);
  const parent = row.parent_id;
  return {
    id,
    projectId: row.project_id != null ? String(row.project_id) : '',
    parentId: parent != null && String(parent) !== '' ? String(parent) : null,
    title: nonEmptyString(row.title) ?? 'Sesión sin título',
    version: nonEmptyString(row.version),
    agent: nonEmptyString(row.agent),
    modelRaw: parseModelObject(row.model),
    colCost: num(row.cost),
    colTokens: {
      input: num(row.tokens_input),
      output: num(row.tokens_output),
      reasoning: num(row.tokens_reasoning),
      cacheRead: num(row.tokens_cache_read),
      cacheWrite: num(row.tokens_cache_write),
    },
    timeCreated: num(row.time_created),
    timeUpdated: num(row.time_updated),
    timeBusy: numOrNull(row.time_busy),
    timeIdle: numOrNull(row.time_idle),
    idleOutcome: nonEmptyString(row.idle_outcome),
  };
}

function extractAssistantStep(row) {
  const data = parseJsonObject(row.data) || {};
  const rawTokens = data.tokens && typeof data.tokens === 'object' ? data.tokens : null;
  const modelRaw = parseModelObject(data.model);
  const hasTokens = rawTokens !== null;
  const hasModel = modelRaw !== null;
  const finish = nonEmptyString(data.finish) ?? nonEmptyString(data.rawFinish) ?? 'unknown';
  if (!hasTokens && !hasModel && finish !== 'error') return null;

  const time = data.time && typeof data.time === 'object' ? data.time : {};
  const rowCreated = numOrNull(row.time_created);
  const createdAt = numOrNull(time.created) ?? rowCreated;
  const firstTokenAt = numOrNull(time.firstToken);
  const streamedAt = numOrNull(time.streamed);
  const completedAt = numOrNull(time.completed);
  const durationTarget = streamedAt ?? completedAt ?? createdAt;
  const durationMs =
    createdAt !== null && durationTarget !== null ? durationTarget - createdAt : null;

  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    seq: numOrNull(row.seq) ?? 0,
    at: createdAt ?? rowCreated ?? 0,
    createdAt,
    firstTokenAt,
    streamedAt,
    completedAt,
    firstTokenMs: createdAt !== null && firstTokenAt !== null ? firstTokenAt - createdAt : null,
    durationMs,
    agent: nonEmptyString(data.agent),
    modelRaw,
    tokens: tokensFrom(rawTokens),
    hasTokens,
    cost: num(data.cost),
    finish,
    rawFinish: nonEmptyString(data.rawFinish) ?? finish,
    hasModel,
  };
}

function extractToolPart(row) {
  const data = parseJsonObject(row.data);
  if (!data) return null;
  const state = data.state && typeof data.state === 'object' ? data.state : {};
  const status = typeof state.status === 'string' ? state.status : '';
  if (status !== 'completed' && status !== 'error') return null;
  const time = data.time && typeof data.time === 'object' ? data.time : state.time && typeof state.time === 'object' ? state.time : {};
  const rowCreated = numOrNull(row.time_created);
  const createdAt = numOrNull(time.created) ?? rowCreated;
  const endAt = numOrNull(time.completed) ?? numOrNull(time.ran);
  const durationMs = createdAt !== null && endAt !== null ? Math.max(0, endAt - createdAt) : null;
  return {
    sessionId: String(row.session_id),
    messageId: String(row.message_id),
    name: nonEmptyString(data.name) ?? 'desconocida',
    status,
    createdAt: createdAt ?? 0,
    durationMs,
    ordinal: numOrNull(row.ordinal) ?? 0,
  };
}

/**
 * Load all aggregate-relevant rows. Prompt/message text is never read for
 * user/system/compaction rows, and content/reasoning text is discarded for
 * assistant rows.
 */
export function loadData(db) {
  const sessionRows = db
    .prepare(
      `SELECT id, project_id, parent_id, title, version, agent, model, cost,
              tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write,
              time_created, time_updated, time_busy, time_idle, idle_outcome
       FROM session_v2`,
    )
    .all();
  const projectRows = selectOptional(db, 'SELECT id, name, worktree FROM project');
  const messageRows = db
    .prepare('SELECT session_id, type, time_created FROM session_message')
    .all();
  const assistantRows = db
    .prepare(
      `SELECT id, session_id, seq, time_created, data
       FROM session_message WHERE type = 'assistant'
       ORDER BY time_created, seq, id`,
    )
    .all();
  const partTimeRows = db.prepare('SELECT session_id, time_created FROM session_part').all();
  const toolRows = db
    .prepare(
      `SELECT session_id, message_id, ordinal, time_created, data
       FROM session_part WHERE type = 'tool'
       ORDER BY message_id, ordinal`,
    )
    .all();

  const projects = new Map();
  for (const row of projectRows) {
    const id = String(row.id);
    projects.set(id, { id, name: projectNameFrom(row, id) });
  }

  const sessions = sessionRows.map(extractSession);
  const userMessages = [];
  const activity = [];
  for (const row of messageRows) {
    const at = num(row.time_created);
    const sessionId = String(row.session_id);
    activity.push({ sessionId, at });
    if (row.type === 'user') userMessages.push({ sessionId, at });
  }
  for (const row of partTimeRows) {
    activity.push({ sessionId: String(row.session_id), at: num(row.time_created) });
  }

  const assistantMessages = [];
  for (const row of assistantRows) {
    const step = extractAssistantStep(row);
    if (step) assistantMessages.push(step);
  }

  const toolParts = [];
  for (const row of toolRows) {
    const tool = extractToolPart(row);
    if (tool) toolParts.push(tool);
  }

  return { sessions, projects, userMessages, assistantMessages, toolParts, activity };
}

export function loadDatabaseData(dbPath) {
  const db = openDatabase(dbPath);
  try {
    return loadData(db);
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

// ---------------------------------------------------------------------------
// Context & window filtering
// ---------------------------------------------------------------------------

export function buildContext(data, tz) {
  const sessionsById = new Map();
  const sessionSummaries = new Map();
  const stepsBySession = new Map();
  const userMessagesBySession = new Map();
  const toolsBySession = new Map();
  const activityBySession = new Map();
  const stepModelKeyByMessageId = new Map();

  const projects = data.projects instanceof Map ? data.projects : new Map();

  for (const session of data.sessions) {
    sessionsById.set(session.id, session);
    stepsBySession.set(session.id, []);
    userMessagesBySession.set(session.id, []);
    toolsBySession.set(session.id, []);
    activityBySession.set(session.id, []);
  }

  for (const message of data.userMessages) {
    const bucket = userMessagesBySession.get(message.sessionId);
    if (bucket) bucket.push(message.at);
  }
  for (const step of data.assistantMessages) {
    const bucket = stepsBySession.get(step.sessionId);
    if (bucket) bucket.push(step);
    const session = sessionsById.get(step.sessionId);
    const ref = stepModelRef(step, session);
    stepModelKeyByMessageId.set(step.id, modelGroupKey(ref));
  }
  for (const tool of data.toolParts) {
    const bucket = toolsBySession.get(tool.sessionId);
    if (bucket) bucket.push(tool);
  }
  for (const entry of data.activity) {
    const bucket = activityBySession.get(entry.sessionId);
    if (bucket) bucket.push(entry.at);
  }
  for (const times of activityBySession.values()) times.sort((a, b) => a - b);
  for (const messages of userMessagesBySession.values()) messages.sort((a, b) => a - b);
  for (const tools of toolsBySession.values()) tools.sort((a, b) => a.ordinal - b.ordinal);

  const allActivityDateKeys = new Set();
  for (const entry of data.activity) allActivityDateKeys.add(localDateKey(entry.at, tz));

  const ctx = {
    data,
    tz,
    projects,
    sessionsById,
    sessionSummaries,
    stepsBySession,
    userMessagesBySession,
    toolsBySession,
    activityBySession,
    stepModelKeyByMessageId,
    allActivityDateKeys,
    projectName(projectId) {
      const project = projects.get(projectId);
      if (project && nonEmptyString(project.name)) return project.name;
      return projectId || 'Sin proyecto';
    },
  };

  return ctx;
}

function stepModelRef(step, session) {
  return (
    (step && step.modelRaw ? makeModelRef(step.modelRaw) : null) ||
    (session && session.modelRaw ? makeModelRef(session.modelRaw) : null) ||
    { ...UNKNOWN_MODEL }
  );
}

function filterWindow(data, ctx, from, to) {
  const steps = data.assistantMessages.filter((s) => s.at >= from && s.at < to);
  const prompts = data.userMessages.filter((m) => m.at >= from && m.at < to);
  const tools = data.toolParts.filter((t) => t.createdAt >= from && t.createdAt < to);
  const activity = data.activity.filter((a) => a.at >= from && a.at < to);
  const matchingSessionIds = [];
  for (const session of data.sessions) {
    const times = ctx.activityBySession.get(session.id);
    if (hasAnyBetween(times, from, to)) matchingSessionIds.push(session.id);
  }
  return { steps, prompts, tools, activity, matchingSessionIds };
}

function computeStreakDays(dateKeys, now, tz) {
  let cursor = localDateKey(now, tz);
  if (!dateKeys.has(cursor)) cursor = dateKeyAddDays(cursor, -1);
  if (!dateKeys.has(cursor)) return 0;
  let count = 0;
  while (dateKeys.has(cursor)) {
    count += 1;
    cursor = dateKeyAddDays(cursor, -1);
    if (count > 200_000) break;
  }
  return count;
}

function stepModelCounts(steps, session) {
  const counts = new Map();
  for (const step of steps) {
    const ref = stepModelRef(step, session);
    const key = modelGroupKey(ref);
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
      existing.tokens += totalOf(step.tokens);
    } else {
      counts.set(key, { ref, count: 1, tokens: totalOf(step.tokens) });
    }
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Session summary
// ---------------------------------------------------------------------------

function buildSessionSummary(session, ctx, now) {
  const steps = ctx.stepsBySession.get(session.id) || [];
  const prompts = ctx.userMessagesBySession.get(session.id) || [];
  const tools = ctx.toolsBySession.get(session.id) || [];

  const hasTokenSteps = steps.some((s) => s.hasTokens);
  let tokens;
  let cost;
  if (hasTokenSteps) {
    tokens = emptyTokens();
    cost = 0;
    for (const step of steps) {
      tokens.input += step.tokens.input;
      tokens.output += step.tokens.output;
      tokens.reasoning += step.tokens.reasoning;
      tokens.cacheRead += step.tokens.cacheRead;
      tokens.cacheWrite += step.tokens.cacheWrite;
      cost += step.cost;
    }
  } else {
    tokens = { ...session.colTokens };
    cost = session.colCost;
  }

  const totalTokens = totalOf(tokens);
  const firstTokens = [];
  let durationSum = 0;
  let measuredOutReasoning = 0;
  let measuredDurationCount = 0;
  for (const step of steps) {
    if (step.firstTokenMs !== null && Number.isFinite(step.firstTokenMs)) {
      firstTokens.push(step.firstTokenMs);
    }
    if (step.durationMs !== null && Number.isFinite(step.durationMs) && step.durationMs > 0) {
      durationSum += step.durationMs;
      measuredOutReasoning += step.tokens.output + step.tokens.reasoning;
      measuredDurationCount += 1;
    }
  }

  const toolSucceeded = tools.filter((t) => t.status === 'completed').length;
  const toolFailed = tools.filter((t) => t.status === 'error').length;
  const toolCalls = toolSucceeded + toolFailed;

  const modelCounts = stepModelCounts(steps, session);
  let chosenModel = null;
  let chosenCount = -1;
  let chosenTokens = -1;
  for (const entry of modelCounts.values()) {
    if (
      entry.count > chosenCount ||
      (entry.count === chosenCount && entry.tokens > chosenTokens)
    ) {
      chosenModel = entry.ref;
      chosenCount = entry.count;
      chosenTokens = entry.tokens;
    }
  }
  if (!chosenModel) chosenModel = stepModelRef({ modelRaw: null }, session);

  const startedAt = session.timeCreated;
  const updatedAt = session.timeUpdated;
  const isActive = session.timeIdle === null && updatedAt >= now - ACTIVE_WINDOW_MS;
  let status;
  if (isActive) status = 'active';
  else if (session.idleOutcome === 'failed') status = 'failed';
  else if (session.idleOutcome === 'interrupted') status = 'interrupted';
  else status = 'completed';

  const busyMs =
    session.timeBusy !== null && session.timeBusy !== undefined
      ? Math.max(0, (session.timeIdle ?? now) - session.timeBusy)
      : 0;

  const projectId = session.projectId || '';
  const projectName = ctx.projectName(projectId);

  return {
    id: session.id,
    title: session.title,
    agent: session.agent ?? null,
    model: {
      id: chosenModel.id,
      providerID: chosenModel.providerID,
      variant: chosenModel.variant,
      name: chosenModel.name,
      shortName: chosenModel.shortName,
    },
    project: { id: projectId, name: projectName },
    startedAt,
    updatedAt,
    durationMs: Math.max(0, updatedAt - startedAt),
    busyMs,
    prompts: prompts.length,
    steps: steps.length,
    toolCalls,
    toolSucceeded,
    toolFailed,
    totalTokens,
    inputTokens: tokens.input,
    outputTokens: tokens.output,
    reasoningTokens: tokens.reasoning,
    cacheReadTokens: tokens.cacheRead,
    cacheWriteTokens: tokens.cacheWrite,
    cost: r6(cost),
    cacheHitRate: cacheHitRateOf(tokens),
    reasoningShare: reasoningShareOf(tokens),
    avgFirstTokenMs: mean(firstTokens),
    outputSpeed:
      measuredDurationCount > 0 && durationSum > 0
        ? r6(measuredOutReasoning / (durationSum / 1000))
        : null,
    status,
    parentID: session.parentId,
    isSubagent: session.parentId !== null,
  };
}

// ---------------------------------------------------------------------------
// Aggregates
// ---------------------------------------------------------------------------

function addStepToSummaryBucket(bucket, step) {
  addTokens(bucket, step.tokens);
  bucket.steps += 1;
}

function buildHourlyWeeklyHeatmap(steps, prompts, tz) {
  const hourly = [];
  for (let hour = 0; hour < 24; hour += 1) {
    hourly.push({
      hour,
      totalTokens: 0,
      inputTokens: 0,
      outputTokens: 0,
      reasoningTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      steps: 0,
      prompts: 0,
    });
  }
  const weekly = [];
  for (let weekday = 0; weekday < 7; weekday += 1) {
    weekly.push({ weekday, totalTokens: 0, steps: 0 });
  }
  const heatmap = [];
  for (let weekday = 0; weekday < 7; weekday += 1) {
    for (let hour = 0; hour < 24; hour += 1) {
      heatmap.push({ weekday, hour, totalTokens: 0, steps: 0 });
    }
  }

  for (const step of steps) {
    const hour = localHour(step.at, tz);
    const weekday = localWeekday(step.at, tz);
    const stepTotal = totalOf(step.tokens);
    addStepToSummaryBucket(hourly[hour], step);
    weekly[weekday].totalTokens += stepTotal;
    weekly[weekday].steps += 1;
    const cell = heatmap[weekday * 24 + hour];
    cell.totalTokens += stepTotal;
    cell.steps += 1;
  }
  for (const prompt of prompts) {
    const hour = localHour(prompt.at, tz);
    hourly[hour].prompts += 1;
  }
  return { hourly, weekly, heatmap };
}

function emptySeriesPoint(t, label) {
  return {
    t,
    label,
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
    _sessionSet: new Set(),
    _firstTokenSum: 0,
    _firstTokenCount: 0,
  };
}

function buildSeries({ bucket, from, to, now, tz, seriesCapDays, window }) {
  const points = [];
  const indexByKey = new Map();

  if (bucket === 'hour') {
    const p = localParts(now, tz);
    for (let hour = 0; hour < 24; hour += 1) {
      const t = zonedTimeToUtc(p.year, p.month, p.day, hour, 0, 0, 0, tz);
      const point = emptySeriesPoint(t, formatHourLabel(hour));
      points.push(point);
      indexByKey.set(hour, point);
    }
  } else {
    let startKey = localDateKey(from, tz);
    const endKey = localDateKey(now, tz);
    let dayCount = daysBetweenLocalKeys(startKey, endKey) + 1;
    if (dayCount < 1) dayCount = 1;
    if (seriesCapDays && dayCount > seriesCapDays) {
      startKey = dateKeyAddDays(endKey, -(seriesCapDays - 1));
      dayCount = seriesCapDays;
    }
    for (let i = 0; i < dayCount; i += 1) {
      const key = dateKeyAddDays(startKey, i);
      const t = dateKeyDayStart(key, tz);
      const point = emptySeriesPoint(t, formatDayLabel(t, tz));
      points.push(point);
      indexByKey.set(key, point);
    }
  }

  const keyOf = (at) => (bucket === 'hour' ? localHour(at, tz) : localDateKey(at, tz));

  for (const step of window.steps) {
    const point = indexByKey.get(keyOf(step.at));
    if (!point) continue;
    addTokens(point, step.tokens);
    point.cost += step.cost;
    point.steps += 1;
    if (step.firstTokenMs !== null && Number.isFinite(step.firstTokenMs)) {
      point._firstTokenSum += step.firstTokenMs;
      point._firstTokenCount += 1;
    }
  }
  for (const prompt of window.prompts) {
    const point = indexByKey.get(keyOf(prompt.at));
    if (point) point.prompts += 1;
  }
  for (const tool of window.tools) {
    const point = indexByKey.get(keyOf(tool.createdAt));
    if (point) point.toolCalls += 1;
  }
  for (const entry of window.activity) {
    const point = indexByKey.get(keyOf(entry.at));
    if (point) point._sessionSet.add(entry.sessionId);
  }

  const cleanPoints = points.map((p) => ({
    t: p.t,
    label: p.label,
    totalTokens: p.totalTokens,
    inputTokens: p.inputTokens,
    outputTokens: p.outputTokens,
    reasoningTokens: p.reasoningTokens,
    cacheReadTokens: p.cacheReadTokens,
    cacheWriteTokens: p.cacheWriteTokens,
    cost: r6(p.cost),
    sessions: p._sessionSet.size,
    prompts: p.prompts,
    steps: p.steps,
    toolCalls: p.toolCalls,
    avgFirstTokenMs:
      p._firstTokenCount > 0 ? r6(p._firstTokenSum / p._firstTokenCount) : null,
  }));

  return { bucket, points: cleanPoints };
}

function aggregateModels(window, ctx, summary) {
  const groups = new Map();
  for (const step of window.steps) {
    const session = ctx.sessionsById.get(step.sessionId);
    const ref = stepModelRef(step, session);
    const key = modelGroupKey(ref);
    let group = groups.get(key);
    if (!group) {
      group = {
        ref,
        steps: 0,
        tokens: emptyTokens(),
        totalTokens: 0,
        cost: 0,
        sessionIds: new Set(),
        firstTokens: [],
        toolCalls: 0,
        toolSucceeded: 0,
        toolFailed: 0,
      };
      groups.set(key, group);
    }
    group.steps += 1;
    group.tokens.input += step.tokens.input;
    group.tokens.output += step.tokens.output;
    group.tokens.reasoning += step.tokens.reasoning;
    group.tokens.cacheRead += step.tokens.cacheRead;
    group.tokens.cacheWrite += step.tokens.cacheWrite;
    group.totalTokens += totalOf(step.tokens);
    group.cost += step.cost;
    group.sessionIds.add(step.sessionId);
    if (step.firstTokenMs !== null && Number.isFinite(step.firstTokenMs)) {
      group.firstTokens.push(step.firstTokenMs);
    }
  }

  for (const tool of window.tools) {
    const key = ctx.stepModelKeyByMessageId.get(tool.messageId);
    if (!key) continue;
    const group = groups.get(key);
    if (!group) continue;
    group.toolCalls += 1;
    if (tool.status === 'completed') group.toolSucceeded += 1;
    else if (tool.status === 'error') group.toolFailed += 1;
  }

  const models = [];
  for (const group of groups.values()) {
    const ref = group.ref;
    const toolTotal = group.toolSucceeded + group.toolFailed;
    models.push({
      id: ref.id,
      providerID: ref.providerID,
      variant: ref.variant,
      name: ref.name,
      shortName: ref.shortName,
      isFree: isFreeModel(ref.id, ref.providerID),
      steps: group.steps,
      sessions: group.sessionIds.size,
      share: ratio(group.totalTokens, summary.totalTokens),
      totalTokens: group.totalTokens,
      inputTokens: group.tokens.input,
      outputTokens: group.tokens.output,
      reasoningTokens: group.tokens.reasoning,
      cacheReadTokens: group.tokens.cacheRead,
      cacheWriteTokens: group.tokens.cacheWrite,
      cost: r6(group.cost),
      cacheHitRate: cacheHitRateOf(group.tokens),
      reasoningShare: reasoningShareOf(group.tokens),
      tokensPerStep: ratio(group.totalTokens, group.steps),
      avgFirstTokenMs: mean(group.firstTokens),
      toolCalls: group.toolCalls,
      toolSuccessRate: ratio(group.toolSucceeded, toolTotal),
    });
  }
  models.sort(
    (a, b) =>
      b.totalTokens - a.totalTokens ||
      b.steps - a.steps ||
      a.id.localeCompare(b.id) ||
      a.providerID.localeCompare(b.providerID),
  );
  return models;
}

function aggregateTools(tools, totalCallsForShare) {
  const groups = new Map();
  for (const tool of tools) {
    let group = groups.get(tool.name);
    if (!group) {
      group = {
        name: tool.name,
        calls: 0,
        succeeded: 0,
        failed: 0,
        durationSum: 0,
        durationCount: 0,
      };
      groups.set(tool.name, group);
    }
    group.calls += 1;
    if (tool.status === 'completed') group.succeeded += 1;
    else if (tool.status === 'error') group.failed += 1;
    if (tool.durationMs !== null && Number.isFinite(tool.durationMs)) {
      group.durationSum += tool.durationMs;
      group.durationCount += 1;
    }
  }
  const result = [];
  for (const group of groups.values()) {
    result.push({
      name: group.name,
      calls: group.calls,
      succeeded: group.succeeded,
      failed: group.failed,
      successRate: ratio(group.succeeded, group.succeeded + group.failed),
      share: ratio(group.calls, totalCallsForShare),
      avgDurationMs: group.durationCount > 0 ? r6(group.durationSum / group.durationCount) : null,
    });
  }
  result.sort((a, b) => b.calls - a.calls || a.name.localeCompare(b.name));
  return result;
}

function aggregateProjects(window, ctx, summary) {
  const groups = new Map();
  for (const sessionId of window.matchingSessionIds) {
    const session = ctx.sessionsById.get(sessionId);
    if (!session) continue;
    const projectId = session.projectId || '';
    let group = groups.get(projectId);
    if (!group) {
      group = {
        id: projectId,
        name: ctx.projectName(projectId),
        sessions: 0,
        totalTokens: 0,
        cost: 0,
        lastActiveAt: 0,
      };
      groups.set(projectId, group);
    }
    group.sessions += 1;
  }
  for (const step of window.steps) {
    const session = ctx.sessionsById.get(step.sessionId);
    if (!session) continue;
    const group = groups.get(session.projectId || '');
    if (!group) continue;
    group.totalTokens += totalOf(step.tokens);
    group.cost += step.cost;
  }
  for (const entry of window.activity) {
    const session = ctx.sessionsById.get(entry.sessionId);
    if (!session) continue;
    const group = groups.get(session.projectId || '');
    if (group && entry.at > group.lastActiveAt) group.lastActiveAt = entry.at;
  }
  const projects = [];
  for (const group of groups.values()) {
    projects.push({
      id: group.id,
      name: group.name,
      sessions: group.sessions,
      totalTokens: group.totalTokens,
      cost: r6(group.cost),
      share: ratio(group.totalTokens, summary.totalTokens),
      lastActiveAt: group.lastActiveAt,
    });
  }
  projects.sort(
    (a, b) => b.totalTokens - a.totalTokens || b.sessions - a.sessions || a.name.localeCompare(b.name),
  );
  return projects;
}

function buildSummary(window, ctx, tz, now, hourly, weekly, summaries, withCachePricing = false) {
  const tokens = emptyTokens();
  let cost = 0;
  for (const step of window.steps) {
    tokens.input += step.tokens.input;
    tokens.output += step.tokens.output;
    tokens.reasoning += step.tokens.reasoning;
    tokens.cacheRead += step.tokens.cacheRead;
    tokens.cacheWrite += step.tokens.cacheWrite;
    cost += step.cost;
  }
  const totalTokens = totalOf(tokens);
  const billableTokens =
    tokens.input + tokens.output + tokens.reasoning + tokens.cacheWrite;

  const toolSucceeded = window.tools.filter((t) => t.status === 'completed').length;
  const toolFailed = window.tools.filter((t) => t.status === 'error').length;
  const toolCalls = toolSucceeded + toolFailed;
  const toolSuccessRate = ratio(toolSucceeded, toolSucceeded + toolFailed);

  let topLevelSessions = 0;
  let subagentSessions = 0;
  let activeSessionTokensSum = 0;
  let maxSessionTokens = 0;
  let busyMsSum = 0;
  for (const sessionId of window.matchingSessionIds) {
    const session = ctx.sessionsById.get(sessionId);
    const sessionSummary = summaries.get(sessionId);
    if (!session) continue;
    if (session.parentId !== null) subagentSessions += 1;
    else topLevelSessions += 1;
    if (sessionSummary) {
      activeSessionTokensSum += sessionSummary.totalTokens;
      if (sessionSummary.totalTokens > maxSessionTokens) maxSessionTokens = sessionSummary.totalTokens;
      busyMsSum += sessionSummary.busyMs;
    }
  }
  const matchingCount = window.matchingSessionIds.length;
  const avgSessionTokens = matchingCount > 0 ? r6(activeSessionTokensSum / matchingCount) : 0;

  const activeDayKeys = new Set();
  for (const entry of window.activity) activeDayKeys.add(localDateKey(entry.at, tz));
  const activeDays = activeDayKeys.size;
  const streakDays = computeStreakDays(ctx.allActivityDateKeys, now, tz);

  const firstTokenValues = [];
  const stepDurationValues = [];
  const outputSpeeds = [];
  let savingsTotal = 0;
  let pricedCacheTokens = 0;
  for (const step of window.steps) {
    if (step.firstTokenMs !== null && Number.isFinite(step.firstTokenMs)) {
      firstTokenValues.push(step.firstTokenMs);
    }
    if (step.durationMs !== null && Number.isFinite(step.durationMs) && step.durationMs > 0) {
      stepDurationValues.push(step.durationMs);
      const outReason = step.tokens.output + step.tokens.reasoning;
      if (outReason > 0) {
        outputSpeeds.push(outReason / (step.durationMs / 1000));
      }
    }
    // Synthetic pricing only applies to the demo dataset. Live OpenCode data has no
    // verified per-model price list here, so the saving is reported as null instead
    // of inventing a dollar figure.
    if (withCachePricing && step.tokens.cacheRead > 0) {
      const session = ctx.sessionsById.get(step.sessionId);
      const ref = stepModelRef(step, session);
      const saving = cacheSavingsForStep(ref.id, step.tokens.cacheRead);
      if (saving.priced) {
        pricedCacheTokens += step.tokens.cacheRead;
        savingsTotal += saving.amount;
      }
    }
  }

  const busyMinutesRaw = busyMsSum / 60_000;
  const busyMinutes = r6(busyMinutesRaw);
  const tokensPerBusyMinute = busyMinutesRaw > 0 ? r6(totalTokens / busyMinutesRaw) : 0;

  let peakHour = null;
  let peakHourTokens = 0;
  for (const point of hourly) {
    if (point.totalTokens > peakHourTokens) {
      peakHourTokens = point.totalTokens;
      peakHour = point.hour;
    }
  }
  let peakWeekday = null;
  let peakWeekdayTokens = 0;
  for (const point of weekly) {
    if (point.totalTokens > peakWeekdayTokens) {
      peakWeekdayTokens = point.totalTokens;
      peakWeekday = point.weekday;
    }
  }

  return {
    totalTokens,
    billableTokens,
    inputTokens: tokens.input,
    outputTokens: tokens.output,
    reasoningTokens: tokens.reasoning,
    cacheReadTokens: tokens.cacheRead,
    cacheWriteTokens: tokens.cacheWrite,
    cost: r6(cost),
    currency: 'USD',
    sessions: topLevelSessions,
    subagentSessions,
    prompts: window.prompts.length,
    steps: window.steps.length,
    toolCalls,
    toolSucceeded,
    toolFailed,
    toolSuccessRate,
    activeDays,
    streakDays,
    cacheHitRate: cacheHitRateOf(tokens),
    cacheLeverage: cacheLeverageOf(tokens),
    reasoningShare: reasoningShareOf(tokens),
    tokensPerStep: ratio(totalTokens, window.steps.length),
    tokensPerPrompt: ratio(totalTokens, window.prompts.length),
    medianFirstTokenMs: median(firstTokenValues),
    medianStepDurationMs: median(stepDurationValues),
    medianOutputSpeed: median(outputSpeeds),
    avgSessionTokens,
    maxSessionTokens,
    peakHour,
    peakWeekday,
    busyMinutes,
    tokensPerBusyMinute,
    estimatedCacheSavings: pricedCacheTokens > 0 ? r6(savingsTotal) : null,
  };
}

function deltaValue(current, previous) {
  if (current === null || current === undefined || previous === null || previous === undefined) return null;
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return r6((current - previous) / previous);
}

function buildDeltas(current, previous) {
  const keys = [
    'totalTokens',
    'cost',
    'sessions',
    'prompts',
    'outputTokens',
    'cacheHitRate',
    'reasoningShare',
    'medianFirstTokenMs',
    'tokensPerPrompt',
  ];
  const deltas = {};
  for (const key of keys) {
    deltas[key] = previous ? deltaValue(current[key], previous[key]) : null;
  }
  return deltas;
}

// ---------------------------------------------------------------------------
// Public pure API
// ---------------------------------------------------------------------------

export function computeSnapshot(data, options = {}) {
  const range = options.range ?? '7d';
  const tz = options.tz ?? 'UTC';
  const now = options.now ?? Date.now();
  const limit = options.limit ?? 100;
  const source = options.source ?? SOURCE_OPENCODE;
  // Demo pricing is synthetic and labelled as such; live snapshots keep savings null.
  const withCachePricing = source?.kind === 'demo' || options.cachePricing === true;

  const ctx = buildContext(data, tz);
  for (const session of data.sessions) {
    ctx.sessionSummaries.set(session.id, buildSessionSummary(session, ctx, now));
  }

  let earliest = null;
  for (const session of data.sessions) {
    if (earliest === null || session.timeCreated < earliest) earliest = session.timeCreated;
  }
  for (const entry of data.activity) {
    if (earliest === null || entry.at < earliest) earliest = entry.at;
  }

  const boundaries = rangeBoundaries(range, tz, now, earliest);
  const window = filterWindow(data, ctx, boundaries.from, boundaries.to);
  const { hourly, weekly, heatmap } = buildHourlyWeeklyHeatmap(
    window.steps,
    window.prompts,
    tz,
  );
  const summary = buildSummary(
    window,
    ctx,
    tz,
    now,
    hourly,
    weekly,
    ctx.sessionSummaries,
    withCachePricing,
  );
  const series = buildSeries({
    bucket: boundaries.bucket,
    from: boundaries.from,
    to: boundaries.to,
    now,
    tz,
    seriesCapDays: boundaries.seriesCapDays,
    window,
  });

  let previousSummary = null;
  if (boundaries.previous) {
    const previousWindow = filterWindow(
      data,
      ctx,
      boundaries.previous.from,
      boundaries.previous.to,
    );
    const previousBreakdowns = buildHourlyWeeklyHeatmap(
      previousWindow.steps,
      previousWindow.prompts,
      tz,
    );
    previousSummary = buildSummary(
      previousWindow,
      ctx,
      tz,
      now,
      previousBreakdowns.hourly,
      previousBreakdowns.weekly,
      ctx.sessionSummaries,
      withCachePricing,
    );
  }

  const models = aggregateModels(window, ctx, summary);
  const tools = aggregateTools(window.tools, summary.toolCalls);
  const projects = aggregateProjects(window, ctx, summary);

  const allMatchingSummaries = window.matchingSessionIds
    .map((id) => ctx.sessionSummaries.get(id))
    .filter(Boolean)
    .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
  const sessionTotal = allMatchingSummaries.length;
  const sessions = allMatchingSummaries.slice(0, limit);

  const active = Array.from(ctx.sessionSummaries.values())
    .filter((s) => s.status === 'active')
    .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id))
    .slice(0, 5);

  const insights = buildInsights({ summary, hourly, weekly, models, tools, projects, sessions });

  return {
    schemaVersion: 1,
    generatedAt: now,
    range: { key: range, from: boundaries.from, to: boundaries.to, timezone: tz },
    source: { ...source },
    summary,
    deltas: buildDeltas(summary, previousSummary),
    series,
    hourly,
    weekly,
    heatmap,
    models,
    projects,
    tools,
    sessions,
    sessionTotal,
    active,
    insights,
    limits: null,
  };
}

export function computeSessionDetail(data, sessionId, options = {}) {
  const now = options.now ?? Date.now();
  const tz = options.tz ?? 'UTC';
  const source = options.source ?? SOURCE_OPENCODE;
  const ctx = buildContext(data, tz);
  const session = ctx.sessionsById.get(sessionId);
  if (!session) return null;

  const summary = buildSessionSummary(session, ctx, now);
  const prompts = (ctx.userMessagesBySession.get(sessionId) || [])
    .slice()
    .sort((a, b) => a - b)
    .map((at) => ({ at }));

  const sessionTools = (ctx.toolsBySession.get(sessionId) || []).slice();
  const toolsByMessage = new Map();
  for (const tool of sessionTools) {
    let list = toolsByMessage.get(tool.messageId);
    if (!list) {
      list = [];
      toolsByMessage.set(tool.messageId, list);
    }
    list.push(tool);
  }

  const steps = (ctx.stepsBySession.get(sessionId) || [])
    .slice()
    .sort((a, b) => a.at - b.at || a.seq - b.seq || a.id.localeCompare(b.id))
    .map((step) => {
      const ref = stepModelRef(step, session);
      const tokens = step.tokens;
      const totalTokens = totalOf(tokens);
      const completedAt = step.completedAt ?? step.streamedAt ?? step.createdAt ?? step.at;
      const durationMs =
        step.durationMs !== null && Number.isFinite(step.durationMs) ? step.durationMs : null;
      const messageTools = toolsByMessage.get(step.id) || [];
      const toolNames = [];
      const seen = new Set();
      for (const tool of messageTools) {
        if (!seen.has(tool.name)) {
          seen.add(tool.name);
          toolNames.push(tool.name);
        }
      }
      return {
        id: step.id,
        at: step.at,
        completedAt,
        agent: step.agent ?? session.agent ?? null,
        model: {
          id: ref.id,
          providerID: ref.providerID,
          variant: ref.variant,
          name: ref.name,
          shortName: ref.shortName,
        },
        inputTokens: tokens.input,
        outputTokens: tokens.output,
        reasoningTokens: tokens.reasoning,
        cacheReadTokens: tokens.cacheRead,
        cacheWriteTokens: tokens.cacheWrite,
        totalTokens,
        cost: r6(step.cost),
        finish: step.finish || step.rawFinish || 'unknown',
        firstTokenMs:
          step.firstTokenMs !== null && Number.isFinite(step.firstTokenMs)
            ? step.firstTokenMs
            : null,
        durationMs,
        outputSpeed:
          durationMs !== null && durationMs > 0
            ? r6((tokens.output + tokens.reasoning) / (durationMs / 1000))
            : null,
        toolCalls: messageTools.length,
        toolNames,
      };
    });

  const tools = aggregateTools(sessionTools, summary.toolCalls);

  return {
    schemaVersion: 1,
    generatedAt: now,
    source: { ...source },
    session: summary,
    prompts,
    steps,
    tools,
  };
}

export function sessionsAlias(snapshot) {
  return {
    generatedAt: snapshot.generatedAt,
    range: snapshot.range,
    sessionTotal: snapshot.sessionTotal,
    sessions: snapshot.sessions,
    active: snapshot.active,
  };
}
