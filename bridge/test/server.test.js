import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { startServer } from '../src/server.js';
import { DB_UNAVAILABLE_ERROR } from '../src/opencode.js';
import { NOW, SENTINELS, createSyntheticDb } from './helpers.js';

const TOKEN = 'test-bearer-token';
const AUTH = { Authorization: `Bearer ${TOKEN}` };

let tempDir;
let dbPath;
let webDir;
let started;
let port;
let base;

function rawRequest(method, rawPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path: rawPath, method, headers },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            // non-JSON response (static asset)
          }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

function api(pathname, { method = 'GET', headers = {}, auth = true } = {}) {
  const finalHeaders = { ...headers };
  if (auth) finalHeaders.Authorization = `Bearer ${TOKEN}`;
  return rawRequest(method, pathname, finalHeaders);
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cauce-server-'));
  const created = createSyntheticDb(tempDir);
  dbPath = created.dbPath;

  webDir = path.join(tempDir, 'web');
  fs.mkdirSync(path.join(webDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><h1>Cauce</h1>');
  fs.writeFileSync(path.join(webDir, 'styles.css'), 'body { color: red; }');
  fs.writeFileSync(path.join(webDir, 'app.js'), 'export const ok = true;');
  fs.writeFileSync(path.join(webDir, 'data.json'), '{"ok":true}');
  fs.writeFileSync(path.join(webDir, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  fs.writeFileSync(path.join(webDir, 'image.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  fs.writeFileSync(path.join(webDir, 'font.woff2'), Buffer.from([0x77, 0x4f, 0x46, 0x32]));
  fs.writeFileSync(path.join(webDir, 'site.webmanifest'), '{"name":"Cauce"}');
  fs.writeFileSync(path.join(webDir, 'plain.txt'), 'hola');
  fs.writeFileSync(path.join(tempDir, 'secret.txt'), 'TOP_SECRET_FILE_CONTENT');
  try {
    fs.symlinkSync(path.join(tempDir, 'secret.txt'), path.join(webDir, 'link.txt'));
  } catch {
    // symlinks may be unavailable on some filesystems; traversal test still runs
  }

  started = await startServer({
    port: 0,
    host: '127.0.0.1',
    dbPath,
    webDir,
    token: TOKEN,
    defaultTz: 'Europe/Madrid',
    now: NOW,
    logger: () => {},
  });
  port = started.port;
  base = started.url;
});

after(async () => {
  if (started) await started.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('health is public, reports newest version and CORS headers', async () => {
  const res = await api('/api/health', { auth: false });
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^application\/json; charset=utf-8$/);
  assert.equal(res.headers['access-control-allow-origin'], '*');
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.deepEqual(res.json, {
    ok: true,
    name: 'cauce-bridge',
    version: '1.0.0',
    time: NOW,
    opencode: { connected: true, dbPath, version: '2.9.1' },
  });

  const options = await rawRequest('OPTIONS', '/api/snapshot');
  assert.equal(options.status, 204);
  assert.equal(options.headers['access-control-allow-origin'], '*');
  assert.match(options.headers['access-control-allow-headers'], /Authorization/);
  assert.match(options.headers['access-control-allow-headers'], /Content-Type/);

  // Health still works with a wrong bearer token (it is exempt from auth).
  const res2 = await api('/api/health', { auth: false, headers: { Authorization: 'Bearer nope' } });
  assert.equal(res2.status, 200);
  assert.equal(res2.json.ok, true);
});

test('bearer auth: 401 without or with wrong token on API routes', async () => {
  for (const pathname of ['/api/snapshot', '/api/sessions', '/api/sessions/s1', '/api/whatever']) {
    const missing = await api(pathname, { auth: false });
    assert.equal(missing.status, 401, pathname);
    assert.deepEqual(missing.json, { error: 'Token de acceso no válido' });
    assert.equal(missing.headers['access-control-allow-origin'], '*');

    const wrong = await api(pathname, { auth: false, headers: { Authorization: 'Bearer wrong' } });
    assert.equal(wrong.status, 401, pathname);

    const malformed = await api(pathname, { auth: false, headers: { Authorization: TOKEN } });
    assert.equal(malformed.status, 401, pathname);
  }

  const ok = await api('/api/snapshot?range=today&tz=Europe/Madrid');
  assert.equal(ok.status, 200);
});

test('snapshot endpoint validates params with Spanish 400 errors', async () => {
  const cases = [
    ['/api/snapshot?range=week', 'Rango no válido'],
    ['/api/snapshot?range=', 'Rango no válido'],
    ['/api/snapshot?tz=Mars/Olympus', 'Zona horaria no válida'],
    ['/api/snapshot?tz=', 'Zona horaria no válida'],
    ['/api/snapshot?limit=0', 'Límite no válido'],
    ['/api/snapshot?limit=501', 'Límite no válido'],
    ['/api/snapshot?limit=abc', 'Límite no válido'],
    ['/api/snapshot?limit=1.5', 'Límite no válido'],
    ['/api/snapshot?limit=', 'Límite no válido'],
    ['/api/sessions?range=bad', 'Rango no válido'],
    ['/api/sessions?limit=999', 'Límite no válido'],
  ];
  for (const [pathname, error] of cases) {
    const res = await api(pathname);
    assert.equal(res.status, 400, pathname);
    assert.deepEqual(res.json, { error }, pathname);
    assert.ok(!res.text.includes('SQL'), 'no SQL leakage');
    assert.ok(!res.text.includes('at '), 'no stack trace leakage');
  }
});

test('snapshot endpoint: defaults, metrics, timezone and limit', async () => {
  const def = await api('/api/snapshot');
  assert.equal(def.status, 200);
  assert.equal(def.json.range.key, '7d');
  assert.equal(def.json.range.timezone, 'Europe/Madrid');
  assert.equal(def.json.summary.totalTokens, 24585);
  assert.equal(def.json.series.points.length, 7);

  const today = await api('/api/snapshot?range=today&tz=Europe/Madrid');
  assert.equal(today.status, 200);
  assert.equal(today.json.summary.totalTokens, 18525);
  assert.equal(today.json.summary.toolCalls, 4);
  assert.equal(today.json.active[0].id, 's3');
  assert.equal(today.json.sessions[0].id, 's2');
  assert.equal(today.json.sessionTotal, 2);
  assert.equal(today.json.hourly.length, 24);
  assert.equal(today.json.weekly.length, 7);
  assert.equal(today.json.heatmap.length, 168);
  assert.ok(today.json.insights.length >= 3 && today.json.insights.length <= 5);

  const ny = await api('/api/snapshot?range=today&tz=America/New_York');
  assert.equal(ny.status, 200);
  assert.equal(ny.json.range.timezone, 'America/New_York');
  assert.equal(ny.json.summary.peakHour, 14);
  assert.equal(ny.json.summary.totalTokens, 18525);

  const limited = await api('/api/snapshot?range=today&limit=1');
  assert.equal(limited.status, 200);
  assert.equal(limited.json.sessionTotal, 2);
  assert.equal(limited.json.sessions.length, 1);
  assert.equal(limited.json.sessions[0].id, 's2');

  const maxLimit = await api('/api/snapshot?range=today&limit=500');
  assert.equal(maxLimit.status, 200);
  assert.equal(maxLimit.json.sessions.length, 2);
});

test('sessions alias returns list envelope; detail returns steps and tools', async () => {
  const alias = await api('/api/sessions?range=today&limit=1');
  assert.equal(alias.status, 200);
  assert.deepEqual(Object.keys(alias.json).sort(), [
    'active',
    'generatedAt',
    'range',
    'sessionTotal',
    'sessions',
  ]);
  assert.equal(alias.json.sessionTotal, 2);
  assert.equal(alias.json.sessions.length, 1);
  assert.equal(alias.json.sessions[0].id, 's2');
  assert.equal(alias.json.active.length, 1);

  const detail = await api('/api/sessions/s1');
  assert.equal(detail.status, 200);
  assert.equal(detail.json.schemaVersion, 1);
  assert.equal(detail.json.session.id, 's1');
  assert.equal(detail.json.session.totalTokens, 13950);
  assert.equal(detail.json.steps.length, 3);
  assert.equal(detail.json.steps[2].finish, 'error');
  assert.equal(detail.json.steps[2].totalTokens, 0);
  assert.equal(detail.json.tools.reduce((a, t) => a + t.calls, 0), 3);
  assert.deepEqual(detail.json.prompts, [{ at: Date.UTC(2026, 11, 23, 19, 0, 0) }]);

  const missing = await api('/api/sessions/does-not-exist');
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.json, { error: 'Sesión no encontrada' });

  const unknown = await api('/api/nope');
  assert.equal(unknown.status, 404);
  assert.deepEqual(unknown.json, { error: 'No encontrado' });

  const badMethod = await api('/api/snapshot', { method: 'POST' });
  assert.equal(badMethod.status, 405);
});

test('privacy: prompt, assistant, reasoning and tool content never leave the bridge', async () => {
  const paths = [
    '/api/snapshot?range=today&tz=Europe/Madrid',
    '/api/snapshot?range=all&tz=Europe/Madrid',
    '/api/sessions?range=all',
    '/api/sessions/s1',
    '/api/sessions/s2',
    '/api/sessions/s4',
  ];
  for (const pathname of paths) {
    const res = await api(pathname);
    assert.equal(res.status, 200, pathname);
    for (const sentinel of SENTINELS) {
      assert.ok(!res.text.includes(sentinel), `${pathname} leaked ${sentinel}`);
    }
    assert.ok(!res.text.includes('SECRET_'), `${pathname} leaked secret-like text`);
  }
  const snap = (await api('/api/snapshot?range=today&tz=Europe/Madrid')).json;
  const detail = (await api('/api/sessions/s1')).json;
  const forbidden = new Set(['text', 'content', 'reasoning', 'data', 'error', 'rawFinish', 'input']);
  const walk = (value, trail) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, `${trail}[${i}]`));
      return;
    }
    for (const key of Object.keys(value)) {
      // "inputTokens" is a numeric metric, not raw tool input.
      if (forbidden.has(key)) assert.fail(`forbidden key ${key} at ${trail}`);
      walk(value[key], `${trail}.${key}`);
    }
  };
  walk(snap, 'snapshot');
  walk(detail, 'detail');
});

test('static serving: MIME types, HEAD, traversal and symlink safety', async () => {
  const index = await rawRequest('GET', '/');
  assert.equal(index.status, 200);
  assert.match(index.headers['content-type'], /^text\/html; charset=utf-8$/);
  assert.ok(index.text.includes('Cauce'));

  const css = await rawRequest('GET', '/styles.css');
  assert.equal(css.status, 200);
  assert.match(css.headers['content-type'], /^text\/css; charset=utf-8$/);

  const js = await rawRequest('GET', '/app.js');
  assert.match(js.headers['content-type'], /^text\/javascript; charset=utf-8$/);

  const json = await rawRequest('GET', '/data.json');
  assert.match(json.headers['content-type'], /^application\/json; charset=utf-8$/);
  assert.deepEqual(json.json, { ok: true });

  const svg = await rawRequest('GET', '/icon.svg');
  assert.match(svg.headers['content-type'], /^image\/svg\+xml$/);

  const png = await rawRequest('GET', '/image.png');
  assert.match(png.headers['content-type'], /^image\/png$/);

  const font = await rawRequest('GET', '/font.woff2');
  assert.match(font.headers['content-type'], /^font\/woff2$/);

  const manifest = await rawRequest('GET', '/site.webmanifest');
  assert.match(manifest.headers['content-type'], /^application\/manifest\+json/);

  const head = await rawRequest('HEAD', '/styles.css');
  assert.equal(head.status, 200);
  assert.equal(head.text, '');
  assert.ok(Number(head.headers['content-length']) > 0);
  assert.match(head.headers['content-type'], /^text\/css/);

  const missingAsset = await rawRequest('GET', '/no-existe.js');
  assert.equal(missingAsset.status, 404);
  assert.deepEqual(missingAsset.json, { error: 'No encontrado' });

  // Static files are public even when API requires a token.
  const cssNoAuth = await rawRequest('GET', '/styles.css');
  assert.equal(cssNoAuth.status, 200);

  for (const rawPath of ['/..%2fsecret.txt', '/%2e%2e/secret.txt', '/assets/..%2f..%2fsecret.txt', '/..%5csecret.txt']) {
    const res = await rawRequest('GET', rawPath);
    assert.equal(res.status, 404, rawPath);
    assert.ok(!res.text.includes('TOP_SECRET_FILE_CONTENT'), rawPath);
  }
  const link = await rawRequest('GET', '/link.txt');
  if (link.status !== 404) {
    // If the filesystem did not create the symlink, this should not expose the target either.
    assert.ok(!link.text.includes('TOP_SECRET_FILE_CONTENT'));
  }
});

test('missing or invalid database: health 200 ok:false and data routes 503', async () => {
  const missingPath = path.join(tempDir, 'missing.db');
  const missing = await startServer({
    port: 0,
    host: '127.0.0.1',
    dbPath: missingPath,
    webDir: path.join(tempDir, 'no-web'),
    token: '',
    now: NOW,
    logger: () => {},
  });
  try {
    const baseUrl = `http://127.0.0.1:${missing.port}`;
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, false);
    assert.equal(health.name, 'cauce-bridge');
    assert.equal(health.time, NOW);
    assert.equal(health.opencode.connected, false);
    assert.equal(health.opencode.dbPath, missingPath);
    assert.equal(health.opencode.version, null);
    assert.equal(typeof health.error, 'string');
    assert.ok(health.error.length > 10);
    assert.ok(!health.error.includes('ENOENT'));

    const snapRes = await fetch(`${baseUrl}/api/snapshot`);
    assert.equal(snapRes.status, 503);
    assert.deepEqual(await snapRes.json(), { error: DB_UNAVAILABLE_ERROR });

    const detailRes = await fetch(`${baseUrl}/api/sessions/s1`);
    assert.equal(detailRes.status, 503);
    assert.deepEqual(await detailRes.json(), { error: DB_UNAVAILABLE_ERROR });

    const sessionsRes = await fetch(`${baseUrl}/api/sessions`);
    assert.equal(sessionsRes.status, 503);

    const rootRes = await fetch(`${baseUrl}/`);
    assert.equal(rootRes.status, 404);
    assert.deepEqual(await rootRes.json(), { error: 'No encontrado' });
  } finally {
    await missing.close();
  }

  // A readable SQLite file without OpenCode tables is reported cleanly.
  const badPath = path.join(tempDir, 'not-opencode.db');
  fs.writeFileSync(badPath, '');
  const bad = await startServer({
    port: 0,
    host: '127.0.0.1',
    dbPath: badPath,
    webDir: null,
    token: '',
    now: NOW,
    logger: () => {},
  });
  try {
    const health = await (await fetch(`http://127.0.0.1:${bad.port}/api/health`)).json();
    assert.equal(health.ok, false);
    assert.equal(health.opencode.connected, false);
    assert.equal(typeof health.error, 'string');
    const snap = await fetch(`http://127.0.0.1:${bad.port}/api/snapshot`);
    assert.equal(snap.status, 503);
    assert.deepEqual(await snap.json(), { error: DB_UNAVAILABLE_ERROR });
  } finally {
    await bad.close();
  }
});
