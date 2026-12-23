// Cauce — data access: bundled demo snapshots + optional local bridge (demo/live).

export const TZ = 'Europe/Madrid';

const DEMO_SNAPSHOT_FILES = {
  today: 'data/demo-today.json',
  '7d': 'data/demo-7d.json',
  '30d': 'data/demo-30d.json',
  all: 'data/demo-all.json',
};

const snapshotCache = new Map();
let demoDetailsPromise = null;
let demoDetails = null;
const detailCache = new Map();

function modeKey(mode, baseUrl) {
  return mode === 'live' ? `live|${baseUrl || ''}` : 'demo';
}

export function normalizeBaseUrl(raw) {
  let value = String(raw || '').trim();
  if (!value) return { error: 'Escribe la dirección del bridge, por ejemplo http://192.168.1.42:8787.' };
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = `http://${value}`;
  let url;
  try {
    url = new URL(value);
  } catch {
    return { error: 'La dirección no es válida. Usa el formato http://192.168.1.42:8787.' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { error: 'La dirección debe empezar por http:// o https://.' };
  }
  if (!url.hostname) return { error: 'La dirección no incluye un servidor válido.' };
  url.hash = '';
  url.search = '';
  let base = url.origin + url.pathname.replace(/\/+$/, '');
  return { baseUrl: base };
}

async function fetchJson(url, { token, timeoutMs = 6000, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const message = payload && typeof payload.error === 'string' ? payload.error : null;
      const error = new Error(message || `El servidor respondió con estado ${response.status}.`);
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    if (payload == null || typeof payload !== 'object') {
      throw new Error('La respuesta del servidor no es JSON válido.');
    }
    return payload;
  } catch (error) {
    if (error && error.name === 'AbortError') {
      const timeout = new Error('El servidor tardó demasiado en responder.');
      timeout.code = 'timeout';
      throw timeout;
    }
    if (error && error.status) throw error;
    const network = new Error('No se pudo conectar con el servidor. Comprueba la dirección y la red local.');
    network.code = 'network';
    throw network;
  } finally {
    clearTimeout(timer);
  }
}

export async function pingBridge(baseUrl, token, timeoutMs = 2500) {
  const started = performance.now();
  const health = await fetchJson(`${baseUrl}/api/health`, { token, timeoutMs });
  const latencyMs = Math.max(1, Math.round(performance.now() - started));
  if (!health || health.name !== 'cauce-bridge') {
    const error = new Error('La dirección responde, pero no parece un bridge de Cauce.');
    error.code = 'not-bridge';
    throw error;
  }
  if (health.ok === false) {
    const error = new Error(health.error || 'El bridge está conectado, pero no puede leer la base de datos de OpenCode.');
    error.code = 'db';
    throw error;
  }
  return { health, latencyMs };
}

export async function probeSameOriginBridge() {
  if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return null;
  // The bridge serves the preview on port 8787 by default. On other static hosts
  // (including GitHub Pages) skip the probe so no failing /api/health request is logged;
  // pass ?bridge=auto (or ?live=1) to force same-origin detection on a custom port.
  const query = new URLSearchParams(location.search);
  const allowed = location.port === '8787' || query.get('bridge') === 'auto' || query.get('live') === '1';
  if (!allowed) return null;
  try {
    const origin = location.origin;
    if (!origin || origin === 'null') return null;
    const started = performance.now();
    const response = await fetch(`${origin}/api/health`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout ? AbortSignal.timeout(1400) : undefined,
    });
    if (!response.ok) return null;
    const payload = await response.json().catch(() => null);
    if (!payload || payload.name !== 'cauce-bridge' || payload.ok === false) return null;
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    return { baseUrl: origin, health: payload, latencyMs };
  } catch {
    return null;
  }
}

export async function loadSnapshot({ mode, baseUrl, token, range, force = false } = {}) {
  const mkey = modeKey(mode, baseUrl);
  const key = `${mkey}|${range}`;
  if (!force && snapshotCache.has(key)) return snapshotCache.get(key);
  let data;
  if (mode === 'live') {
    if (!baseUrl) throw new Error('No hay un bridge configurado.');
    const url = `${baseUrl}/api/snapshot?range=${encodeURIComponent(range)}&tz=${encodeURIComponent(TZ)}`;
    data = await fetchJson(url, { token });
    if (!data || !data.summary || !data.series) {
      throw new Error('El bridge no devolvió un snapshot válido.');
    }
    if (data.source && data.source.kind === 'demo') {
      // A bridge in demo source mode is still a live connection; labels use source.label.
    }
  } else {
    const file = DEMO_SNAPSHOT_FILES[range];
    if (!file) throw new Error('Rango de datos no disponible.');
    const response = await fetch(file, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`No se pudo cargar ${file} (estado ${response.status}).`);
    data = await response.json();
    if (!data || !data.summary || !data.series) throw new Error('Los datos de ejemplo no tienen el formato esperado.');
  }
  snapshotCache.set(key, data);
  return data;
}

export function clearCacheFor(mode, baseUrl) {
  const prefix = `${modeKey(mode, baseUrl)}|`;
  for (const key of [...snapshotCache.keys()]) {
    if (key.startsWith(prefix)) snapshotCache.delete(key);
  }
}

async function loadDemoDetailsFile() {
  if (demoDetails) return demoDetails;
  if (!demoDetailsPromise) {
    demoDetailsPromise = fetch('data/demo-session-details.json', { cache: 'no-cache' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`No se pudo cargar el detalle de sesiones (estado ${response.status}).`);
        return response.json();
      })
      .then((json) => {
        demoDetails = json;
        return json;
      })
      .catch((error) => {
        demoDetailsPromise = null;
        throw error;
      });
  }
  return demoDetailsPromise;
}

export async function loadSessionDetail({ mode, baseUrl, token, id, force = false } = {}) {
  if (!id) throw new Error('Sesión no indicada.');
  const key = `${modeKey(mode, baseUrl)}|${id}`;
  if (!force && detailCache.has(key)) return detailCache.get(key);
  let data;
  if (mode === 'live') {
    if (!baseUrl) throw new Error('No hay un bridge configurado.');
    data = await fetchJson(`${baseUrl}/api/sessions/${encodeURIComponent(id)}`, { token });
    if (!data || !data.session || !Array.isArray(data.steps)) {
      throw new Error('El bridge no devolvió un detalle de sesión válido.');
    }
  } else {
    const all = await loadDemoDetailsFile();
    data = all ? all[id] : null;
    if (!data) {
      const error = new Error('No hay detalle para esta sesión en los datos de ejemplo.');
      error.code = 'missing-detail';
      throw error;
    }
  }
  detailCache.set(key, data);
  return data;
}

export function cachedDetail(id, mode = 'demo', baseUrl = null) {
  const key = `${modeKey(mode, baseUrl)}|${id}`;
  if (detailCache.has(key)) return detailCache.get(key);
  if (mode === 'demo' && demoDetails && demoDetails[id]) return demoDetails[id];
  return null;
}

export function getDemoSource() {
  return { kind: 'demo', label: 'Datos de ejemplo', privacy: 'local' };
}
