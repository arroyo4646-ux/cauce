import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { startServer } from '../src/server.js';
import { NOW, createSyntheticDb } from './helpers.js';

const TOKEN = 'test-system-token';
const AUTH = { Authorization: `Bearer ${TOKEN}` };

const PAYLOAD = {
  schemaVersion: 1,
  generatedAt: NOW,
  source: { kind: 'system', label: 'VM local', privacy: 'local' },
  host: {
    hostname: 't3-vm',
    platform: 'linux',
    distro: 'Ubuntu 24.04.1 LTS',
    kernel: '6.8.0-45-generic',
    arch: 'x64',
    hardwareVendor: 'QEMU',
    hardwareModel: 'Standard PC (Q35 + ICH9, 2009)',
    timezone: 'Europe/Madrid',
    rebootRequired: false,
  },
  uptime: { seconds: 1126560, bootedAt: NOW - 1126560 * 1000 },
  cpu: {
    available: true,
    model: 'AMD EPYC 7763 64-Core Processor',
    cores: 4,
    speedMHz: 2445,
    usage: 0.125,
    perCore: [0.1, 0.15, 0.1, 0.15],
    loadAverage: [0.42, 0.38, 0.31],
    temperatureC: 43.5,
  },
  memory: {
    available: true,
    totalBytes: 16777216000,
    usedBytes: 6375342080,
    availableBytes: 10401873920,
    freeBytes: 2147483648,
    buffersBytes: 134217728,
    cachedBytes: 5033164800,
    swapTotalBytes: 2147483648,
    swapUsedBytes: 0,
    usedPct: 0.38,
    swapUsedPct: 0,
  },
  storage: {
    available: true,
    items: [
      {
        mount: '/',
        device: '/dev/sda1',
        filesystem: 'ext4',
        totalBytes: 54000000000,
        usedBytes: 25000000000,
        availableBytes: 26000000000,
        usedPct: 0.46,
      },
    ],
  },
  network: {
    available: true,
    interfaces: [
      {
        name: 'eth0',
        addresses: ['2.28.38.64'],
        state: 'up',
        rxBytes: 123456,
        txBytes: 654321,
      },
    ],
    listeningPorts: [22, 443, 8787],
  },
  services: {
    available: true,
    running: 1,
    failed: 0,
    items: [{ name: 'cauce-bridge.service', active: 'active', sub: 'running' }],
  },
  processes: {
    available: true,
    total: 2,
    top: [{ pid: 1234, name: 'node', rssBytes: 16200000 }],
  },
  bridge: {
    pid: 1234,
    version: '1.0.0',
    nodeVersion: process.version,
    uptimeSeconds: 100,
    rssBytes: 16200000,
    tokenProtected: true,
  },
};

let tempDir;
let dbPath;
let mainServer;
let openServer;
let failingServer;
let mainCalls = 0;
let openCalls = 0;
let failingCalls = 0;
let failingLogs = [];

function rawRequest(port, method, rawPath, headers = {}) {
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
            // empty/non-JSON body
          }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cauce-system-server-'));
  const created = createSyntheticDb(tempDir);
  dbPath = created.dbPath;

  mainServer = await startServer({
    port: 0,
    host: '127.0.0.1',
    dbPath,
    webDir: path.join(tempDir, 'no-web'),
    token: TOKEN,
    defaultTz: 'Europe/Madrid',
    now: NOW,
    logger: () => {},
    systemInfo: async () => {
      mainCalls += 1;
      return PAYLOAD;
    },
  });

  openServer = await startServer({
    port: 0,
    host: '127.0.0.1',
    dbPath,
    webDir: path.join(tempDir, 'no-web'),
    token: '',
    defaultTz: 'Europe/Madrid',
    now: NOW,
    logger: () => {},
    systemInfo: async () => {
      openCalls += 1;
      return PAYLOAD;
    },
  });

  failingServer = await startServer({
    port: 0,
    host: '127.0.0.1',
    dbPath,
    webDir: path.join(tempDir, 'no-web'),
    token: TOKEN,
    defaultTz: 'Europe/Madrid',
    now: NOW,
    logger: (line) => failingLogs.push(line),
    systemInfo: async () => {
      failingCalls += 1;
      throw new Error('collector exploded');
    },
  });
});

after(async () => {
  for (const server of [mainServer, openServer, failingServer]) {
    if (server) await server.close();
  }
  if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
});

test('systemInfo fake is not invoked when creating or starting the server', () => {
  assert.equal(mainCalls, 0);
  assert.equal(openCalls, 0);
  assert.equal(failingCalls, 0);
});

test('GET /api/system requires bearer auth (same as other API routes)', async () => {
  const missing = await rawRequest(mainServer.port, 'GET', '/api/system');
  assert.equal(missing.status, 401);
  assert.deepEqual(missing.json, { error: 'Token de acceso no válido' });
  assert.equal(missing.headers['access-control-allow-origin'], '*');

  const wrong = await rawRequest(mainServer.port, 'GET', '/api/system', {
    Authorization: 'Bearer wrong',
  });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.json, { error: 'Token de acceso no válido' });

  const malformed = await rawRequest(mainServer.port, 'GET', '/api/system', {
    Authorization: TOKEN,
  });
  assert.equal(malformed.status, 401);

  const headNoAuth = await rawRequest(mainServer.port, 'HEAD', '/api/system');
  assert.equal(headNoAuth.status, 401);
  assert.equal(headNoAuth.text, '');

  assert.equal(mainCalls, 0);
});

test('GET /api/system returns 200 with the exact payload and current headers', async () => {
  const res = await rawRequest(mainServer.port, 'GET', '/api/system', AUTH);
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^application\/json; charset=utf-8$/);
  assert.equal(res.headers['access-control-allow-origin'], '*');
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(Number(res.headers['content-length']), Buffer.byteLength(JSON.stringify(PAYLOAD)));
  assert.deepEqual(res.json, PAYLOAD);
  assert.equal(mainCalls, 1);
});

test('HEAD /api/system returns 200 with no body and still samples', async () => {
  const res = await rawRequest(mainServer.port, 'HEAD', '/api/system', AUTH);
  assert.equal(res.status, 200);
  assert.equal(res.text, '');
  assert.ok(Number(res.headers['content-length']) > 0);
  assert.match(res.headers['content-type'], /^application\/json; charset=utf-8$/);
  assert.equal(mainCalls, 2);
});

test('POST/PUT/DELETE /api/system return 405 without invoking the collector', async () => {
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
    const res = await rawRequest(mainServer.port, method, '/api/system', AUTH);
    assert.equal(res.status, 405, method);
    assert.deepEqual(res.json, { error: 'Método no permitido' }, method);
  }
  assert.equal(mainCalls, 2);
});

test('OPTIONS /api/system returns 204 without auth and without invoking the collector', async () => {
  const res = await rawRequest(mainServer.port, 'OPTIONS', '/api/system');
  assert.equal(res.status, 204);
  assert.equal(res.text, '');
  assert.equal(res.headers['access-control-allow-origin'], '*');
  assert.match(res.headers['access-control-allow-methods'], /GET/);
  assert.match(res.headers['access-control-allow-methods'], /HEAD/);
  assert.match(res.headers['access-control-allow-methods'], /OPTIONS/);
  assert.equal(mainCalls, 2);
});

test('other API routes do not invoke the system collector', async () => {
  const health = await rawRequest(mainServer.port, 'GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);

  const healthWrongToken = await rawRequest(mainServer.port, 'GET', '/api/health', {
    Authorization: 'Bearer nope',
  });
  assert.equal(healthWrongToken.status, 200);
  assert.equal(healthWrongToken.json.ok, true);

  const snapshot = await rawRequest(
    mainServer.port,
    'GET',
    '/api/snapshot?range=today&tz=Europe/Madrid',
    AUTH,
  );
  assert.equal(snapshot.status, 200);
  assert.equal(snapshot.json.range.key, 'today');

  const sessions = await rawRequest(mainServer.port, 'GET', '/api/sessions?range=today', AUTH);
  assert.equal(sessions.status, 200);

  const detail = await rawRequest(mainServer.port, 'GET', '/api/sessions/s1', AUTH);
  assert.equal(detail.status, 200);

  const unknown = await rawRequest(mainServer.port, 'GET', '/api/nope', AUTH);
  assert.equal(unknown.status, 404);

  const unknownPost = await rawRequest(mainServer.port, 'POST', '/api/nope', AUTH);
  assert.equal(unknownPost.status, 405);

  assert.equal(mainCalls, 2);
});

test('server without token serves /api/system without auth', async () => {
  const res = await rawRequest(openServer.port, 'GET', '/api/system');
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, PAYLOAD);
  assert.equal(openCalls, 1);

  const post = await rawRequest(openServer.port, 'POST', '/api/system');
  assert.equal(post.status, 405);
  assert.deepEqual(post.json, { error: 'Método no permitido' });
  assert.equal(openCalls, 1);
});

test('collector failure returns 503 Spanish error, logs it and keeps serving', async () => {
  const res = await rawRequest(failingServer.port, 'GET', '/api/system', AUTH);
  assert.equal(res.status, 503);
  assert.deepEqual(res.json, { error: 'No se pudo leer el estado del servidor' });
  assert.match(res.headers['content-type'], /^application\/json; charset=utf-8$/);
  assert.equal(res.headers['access-control-allow-origin'], '*');
  assert.equal(failingCalls, 1);
  assert.ok(
    failingLogs.some((line) => line.includes('No se pudo leer el estado del servidor')),
    `expected failure log, got: ${failingLogs.join(' | ')}`,
  );
  assert.ok(!res.text.includes('collector exploded'));
  assert.ok(!res.text.includes(' at '));

  const health = await rawRequest(failingServer.port, 'GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);
});

test('system route ignores query params and keeps GET/HEAD only', async () => {
  const res = await rawRequest(mainServer.port, 'GET', '/api/system?foo=bar', AUTH);
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, PAYLOAD);
  assert.equal(mainCalls, 3);
});
