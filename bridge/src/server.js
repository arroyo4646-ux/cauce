// Zero-dependency HTTP server for Cauce Bridge API v1.

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  DB_UNAVAILABLE_ERROR,
  computeSessionDetail,
  computeSnapshot,
  loadDatabaseData,
  readHealth,
  sessionsAlias,
} from './opencode.js';
import {
  defaultTimeZone,
  normalizeTimeZone,
  RANGE_KEYS,
} from './time.js';
import { createSystemCollector } from './system.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const DEFAULT_WEB_DIR = path.join(REPO_ROOT, 'web');
const DEFAULT_DB_PATH = path.join(os.homedir(), '.local/share/opencode/opencode.db');

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.htm', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
  ['.woff', 'font/woff'],
  ['.ttf', 'font/ttf'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
]);

function expandHome(input) {
  if (typeof input !== 'string' || !input) return input;
  if (input === '~') return os.homedir();
  if (input.startsWith('~/')) return path.join(os.homedir(), input.slice(2));
  return input;
}

export function resolveDbPath(input) {
  const raw = input || process.env.CAUCE_DB || DEFAULT_DB_PATH;
  return path.resolve(expandHome(String(raw)));
}

function resolveWebDir(input) {
  if (input === null) return null;
  const raw = input !== undefined ? input : process.env.CAUCE_WEB_DIR;
  if (raw === '') return null;
  if (!raw) return DEFAULT_WEB_DIR;
  return path.resolve(expandHome(String(raw)));
}

function resolveDefaultTz(input) {
  const raw = input !== undefined ? input : process.env.CAUCE_TZ;
  if (raw) {
    const normalized = normalizeTimeZone(String(raw));
    if (normalized) return normalized;
  }
  return normalizeTimeZone(defaultTimeZone()) || 'UTC';
}

function baseHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
}

function sendJson(req, res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    ...baseHeaders(),
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
  });
  if (req.method === 'HEAD') res.end();
  else res.end(body);
}

function sendEmpty(res, status) {
  res.writeHead(status, baseHeaders());
  res.end();
}

function tokenMatches(provided, expected) {
  if (typeof provided !== 'string') return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function isAuthorized(req, token) {
  if (!token) return true;
  const header = req.headers.authorization;
  if (typeof header !== 'string') return false;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return false;
  return tokenMatches(match[1], token);
}

function parseLimit(searchParams) {
  if (!searchParams.has('limit')) return { ok: true, value: 100 };
  const raw = searchParams.get('limit');
  if (raw === null || !/^\d+$/.test(raw)) return { ok: false };
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > 500) return { ok: false };
  return { ok: true, value };
}

function parseQuery(searchParams, defaultTz) {
  const rawRange = searchParams.has('range') ? searchParams.get('range') : '7d';
  if (!RANGE_KEYS.includes(rawRange)) {
    return { error: 'Rango no válido' };
  }
  let tz = defaultTz;
  if (searchParams.has('tz')) {
    const normalized = normalizeTimeZone(searchParams.get('tz') ?? '');
    if (!normalized) return { error: 'Zona horaria no válida' };
    tz = normalized;
  }
  const limit = parseLimit(searchParams);
  if (!limit.ok) return { error: 'Límite no válido' };
  return { range: rawRange, tz, limit: limit.value };
}

function mimeFor(filePath) {
  return MIME_TYPES.get(path.extname(filePath).toLowerCase()) || 'application/octet-stream';
}

function serveStatic(req, res, pathname, webDir) {
  if (!webDir) {
    sendJson(req, res, 404, { error: 'No encontrado' });
    return 404;
  }
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    sendJson(req, res, 400, { error: 'Ruta no válida' });
    return 400;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) {
    sendJson(req, res, 404, { error: 'No encontrado' });
    return 404;
  }

  let rootReal;
  try {
    rootReal = fs.realpathSync(webDir);
    if (!fs.statSync(rootReal).isDirectory()) throw new Error('not-dir');
  } catch {
    sendJson(req, res, 404, { error: 'No encontrado' });
    return 404;
  }

  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  if (!relative || relative.split('/').some((segment) => segment === '..')) {
    sendJson(req, res, 404, { error: 'No encontrado' });
    return 404;
  }

  let fileReal;
  try {
    const candidate = path.resolve(rootReal, relative);
    if (candidate !== rootReal && !candidate.startsWith(rootReal + path.sep)) {
      sendJson(req, res, 404, { error: 'No encontrado' });
      return 404;
    }
    fileReal = fs.realpathSync(candidate);
    if (fileReal !== rootReal && !fileReal.startsWith(rootReal + path.sep)) {
      sendJson(req, res, 404, { error: 'No encontrado' });
      return 404;
    }
    if (!fs.statSync(fileReal).isFile()) {
      sendJson(req, res, 404, { error: 'No encontrado' });
      return 404;
    }
  } catch {
    sendJson(req, res, 404, { error: 'No encontrado' });
    return 404;
  }

  let data;
  try {
    data = fs.readFileSync(fileReal);
  } catch {
    sendJson(req, res, 404, { error: 'No encontrado' });
    return 404;
  }

  res.writeHead(200, {
    ...baseHeaders(),
    'Content-Type': mimeFor(fileReal),
    'Content-Length': data.length,
  });
  if (req.method === 'HEAD') res.end();
  else res.end(data);
  return 200;
}

/**
 * Create an HTTP request handler. Options:
 * dbPath, webDir, token, defaultTz, now (number|function), logger (line => void),
 * systemInfo (optional async () => payload; defaults to the local collector)
 */
export function createApp(options = {}) {
  const config = {
    dbPath: resolveDbPath(options.dbPath),
    webDir: resolveWebDir(options.webDir),
    token: options.token !== undefined ? options.token : (process.env.CAUCE_TOKEN ?? ''),
    defaultTz: resolveDefaultTz(options.defaultTz),
    now:
      typeof options.now === 'function'
        ? options.now
        : typeof options.now === 'number'
          ? () => options.now
          : () => Date.now(),
    logger: typeof options.logger === 'function' ? options.logger : () => {},
  };
  const systemInfo =
    typeof options.systemInfo === 'function'
      ? options.systemInfo
      : createSystemCollector({
          now: config.now,
          timezone: config.defaultTz,
          tokenProtected: Boolean(config.token),
        });

  async function handler(req, res) {
    const startedAt = Date.now();
    const method = req.method || 'GET';
    let pathname = '/';
    let status = 200;

    const finish = () => {
      try {
        config.logger(`${method} ${pathname} ${status} ${Date.now() - startedAt}ms`);
      } catch {
        // logging must never break responses
      }
    };

    const respondJson = (code, payload) => {
      status = code;
      sendJson(req, res, code, payload);
    };

    try {
      let url;
      try {
        url = new URL(req.url || '/', 'http://localhost');
      } catch {
        pathname = '/';
        respondJson(400, { error: 'Solicitud no válida' });
        finish();
        return;
      }
      pathname = url.pathname;
      const searchParams = url.searchParams;

      if (method === 'OPTIONS') {
        status = 204;
        sendEmpty(res, 204);
        finish();
        return;
      }

      const isApi = pathname === '/api' || pathname.startsWith('/api/');

      if (isApi) {
        if (pathname === '/api/health') {
          if (method !== 'GET' && method !== 'HEAD') {
            respondJson(405, { error: 'Método no permitido' });
            finish();
            return;
          }
          const now = config.now();
          const health = readHealth(config.dbPath, now);
          respondJson(200, health);
          finish();
          return;
        }

        if (!isAuthorized(req, config.token)) {
          respondJson(401, { error: 'Token de acceso no válido' });
          finish();
          return;
        }

        if (method !== 'GET' && method !== 'HEAD') {
          respondJson(405, { error: 'Método no permitido' });
          finish();
          return;
        }

        if (pathname === '/api/system') {
          let payload;
          try {
            payload = await systemInfo();
          } catch {
            try {
              config.logger('No se pudo leer el estado del servidor');
            } catch {
              // logging must never break responses
            }
            respondJson(503, { error: 'No se pudo leer el estado del servidor' });
            finish();
            return;
          }
          respondJson(200, payload);
          finish();
          return;
        }

        if (pathname === '/api/snapshot') {
          const query = parseQuery(searchParams, config.defaultTz);
          if (query.error) {
            respondJson(400, { error: query.error });
            finish();
            return;
          }
          let data;
          try {
            data = loadDatabaseData(config.dbPath);
          } catch {
            respondJson(503, { error: DB_UNAVAILABLE_ERROR });
            finish();
            return;
          }
          const snapshot = computeSnapshot(data, {
            range: query.range,
            tz: query.tz,
            now: config.now(),
            limit: query.limit,
          });
          respondJson(200, snapshot);
          finish();
          return;
        }

        if (pathname === '/api/sessions') {
          const query = parseQuery(searchParams, config.defaultTz);
          if (query.error) {
            respondJson(400, { error: query.error });
            finish();
            return;
          }
          let data;
          try {
            data = loadDatabaseData(config.dbPath);
          } catch {
            respondJson(503, { error: DB_UNAVAILABLE_ERROR });
            finish();
            return;
          }
          const snapshot = computeSnapshot(data, {
            range: query.range,
            tz: query.tz,
            now: config.now(),
            limit: query.limit,
          });
          respondJson(200, sessionsAlias(snapshot));
          finish();
          return;
        }

        const sessionMatch = /^\/api\/sessions\/([^/]+)$/.exec(pathname);
        if (sessionMatch) {
          let sessionId;
          try {
            sessionId = decodeURIComponent(sessionMatch[1]);
          } catch {
            respondJson(400, { error: 'Ruta no válida' });
            finish();
            return;
          }
          if (!sessionId) {
            respondJson(404, { error: 'No encontrado' });
            finish();
            return;
          }
          let data;
          try {
            data = loadDatabaseData(config.dbPath);
          } catch {
            respondJson(503, { error: DB_UNAVAILABLE_ERROR });
            finish();
            return;
          }
          const detail = computeSessionDetail(data, sessionId, {
            now: config.now(),
            tz: config.defaultTz,
          });
          if (!detail) {
            respondJson(404, { error: 'Sesión no encontrada' });
            finish();
            return;
          }
          respondJson(200, detail);
          finish();
          return;
        }

        respondJson(404, { error: 'No encontrado' });
        finish();
        return;
      }

      if (method !== 'GET' && method !== 'HEAD') {
        respondJson(405, { error: 'Método no permitido' });
        finish();
        return;
      }

      status = serveStatic(req, res, pathname, config.webDir);
      finish();
    } catch {
      if (!res.headersSent) {
        status = 500;
        sendJson(req, res, 500, { error: 'Error interno del servidor' });
      } else {
        status = 500;
        try {
          res.end();
        } catch {
          // ignore
        }
      }
      finish();
    }
  }

  handler.config = config;
  return handler;
}

export async function startServer(options = {}) {
  const rawPort =
    options.port !== undefined
      ? Number(options.port)
      : process.env.CAUCE_PORT !== undefined && process.env.CAUCE_PORT !== ''
        ? Number(process.env.CAUCE_PORT)
        : 8787;
  const port = Number.isInteger(rawPort) && rawPort >= 0 && rawPort <= 65535 ? rawPort : 8787;
  const host = options.host ?? process.env.CAUCE_HOST ?? '0.0.0.0';
  const logger =
    options.logger !== undefined
      ? options.logger
      : (line) => {
          console.log(line);
        };
  const app = createApp({ ...options, logger });
  const server = http.createServer(app);

  await new Promise((resolve, reject) => {
    const onError = (err) => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });

  const address = server.address();
  const actualPort = address && typeof address === 'object' ? address.port : port;
  const displayHost = host === '0.0.0.0' || host === '::' ? 'localhost' : host;
  const url = `http://${displayHost}:${actualPort}`;

  return {
    server,
    app,
    port: actualPort,
    host,
    url,
    dbPath: app.config.dbPath,
    address: () => server.address(),
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

const isMain =
  typeof process.argv[1] === 'string' &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  try {
    const started = await startServer();
    console.log(`Cauce bridge · ${started.url} · DB ${started.dbPath}`);
    const shutdown = async () => {
      try {
        await started.close();
      } finally {
        process.exit(0);
      }
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (err) {
    console.error(`No se pudo iniciar Cauce bridge: ${err && err.message ? err.message : 'error'}`);
    process.exit(1);
  }
}
