import type { HealthResponse, RangeKey, SessionDetail, Snapshot, SystemInfo } from '../types';

export const GENERIC_CONNECTION_ERROR =
  'No se pudo conectar con el bridge. Comprueba que esté encendido y en la misma red.';
export const INVALID_URL_ERROR = 'La dirección no es válida. Usa el formato http://192.168.1.42:8787.';
export const DEMO_LOAD_ERROR =
  'No se pudieron cargar los datos de ejemplo. Comprueba tu conexión y vuelve a intentarlo.';

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function isValidHost(hostname: string): boolean {
  if (!hostname) return false;
  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    return /^\[[0-9a-fA-F:]+\]$/.test(hostname);
  }
  if (/^\d+(\.\d+)*$/.test(hostname)) {
    const parts = hostname.split('.');
    return parts.length === 4 && parts.every((p) => Number(p) >= 0 && Number(p) <= 255 && String(Number(p)) === p);
  }
  const labels = hostname.split('.');
  if (labels.some((label) => !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label))) return false;
  if (hostname.includes('%')) return false;
  return hostname.length <= 253;
}

/** Validates and normalizes a bridge base URL. Returns either { url } or { error }. */
export function normalizeBaseUrl(raw: string): { url?: string; error?: string } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { error: 'Escribe la dirección del bridge, por ejemplo http://192.168.1.42:8787.' };
  if (/\s/.test(trimmed) || trimmed.length > 512) return { error: INVALID_URL_ERROR };
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const candidate = hasScheme ? trimmed : `http://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { error: INVALID_URL_ERROR };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { error: INVALID_URL_ERROR };
  if (parsed.username || parsed.password) return { error: INVALID_URL_ERROR };
  if (!isValidHost(parsed.hostname)) return { error: INVALID_URL_ERROR };
  parsed.hash = '';
  parsed.search = '';
  let pathname = parsed.pathname.replace(/\/+$/, '');
  if (pathname === '/') pathname = '';
  return { url: `${parsed.protocol}//${parsed.host}${pathname}` };
}

function authHeaders(token?: string): Record<string, string> {
  const trimmed = (token ?? '').trim();
  return trimmed ? { Authorization: `Bearer ${trimmed}` } : {};
}

function friendlyErrorFromUnknown(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message ?? '';
    if (/abort|timed? ?out/i.test(msg) || err.name === 'AbortError') {
      return 'El bridge tardó demasiado en responder. Comprueba que siga encendido y en la misma red.';
    }
    if (/network request failed|failed to fetch|load failed|networkerror|fetch failed/i.test(msg)) {
      return GENERIC_CONNECTION_ERROR;
    }
    if (/json|unexpected token|unexpected end/i.test(msg)) return 'El bridge devolvió una respuesta inesperada.';
    return msg || GENERIC_CONNECTION_ERROR;
  }
  return GENERIC_CONNECTION_ERROR;
}

async function request<T>(
  baseUrl: string,
  path: string,
  token: string | undefined,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json', ...authHeaders(token) },
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    throw new Error(friendlyErrorFromUnknown(err));
  }
  clearTimeout(timer);

  let body: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }
  if (!response.ok) {
    const fromBody =
      body && typeof body === 'object' && 'error' in body && typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error
        : null;
    if (response.status === 401) {
      throw new Error('El token de acceso no es válido. Revisa el valor de CAUCE_TOKEN en el bridge.');
    }
    if (response.status === 404) throw new Error(fromBody ?? 'No se encontró el recurso en el bridge.');
    throw new Error(fromBody ?? `El bridge respondió con un error ${response.status}.`);
  }
  if (body === null) throw new Error('El bridge devolvió una respuesta inesperada.');
  return body as T;
}

function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Snapshot>;
  return (
    s.schemaVersion === 1 &&
    !!s.range &&
    typeof s.range.key === 'string' &&
    !!s.summary &&
    typeof s.summary.totalTokens === 'number' &&
    !!s.series &&
    Array.isArray(s.series.points) &&
    Array.isArray(s.sessions) &&
    Array.isArray(s.models) &&
    Array.isArray(s.insights)
  );
}

export async function fetchHealth(baseUrl: string, token?: string): Promise<HealthResponse> {
  const res = await request<HealthResponse>(baseUrl, '/api/health', token, 10_000);
  if (typeof res?.ok !== 'boolean') throw new Error('El bridge devolvió una respuesta inesperada.');
  if (!res.ok) {
    throw new Error(res.error ?? 'El bridge está encendido, pero no pudo leer la base de datos de OpenCode.');
  }
  if (res.opencode && res.opencode.connected === false) {
    throw new Error(
      res.error ?? 'El bridge no encuentra la base de datos de OpenCode. Comprueba que OpenCode se haya ejecutado en ese equipo.',
    );
  }
  return res;
}

export async function fetchSnapshot(
  baseUrl: string,
  token: string | undefined,
  range: RangeKey,
  timezone: string = deviceTimeZone(),
): Promise<Snapshot> {
  const path = `/api/snapshot?range=${encodeURIComponent(range)}&tz=${encodeURIComponent(timezone)}&limit=200`;
  const res = await request<unknown>(baseUrl, path, token, 20_000);
  if (!isSnapshot(res)) throw new Error('El bridge devolvió una respuesta inesperada.');
  return res;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Minimal structural guard for `GET /api/system` (schemaVersion 1). */
export function isSystemInfo(value: unknown): value is SystemInfo {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<SystemInfo>;
  return (
    s.schemaVersion === 1 &&
    isFiniteNumber(s.generatedAt) &&
    !!s.source &&
    typeof s.source.kind === 'string' &&
    !!s.host &&
    typeof s.host.hostname === 'string' &&
    typeof s.host.kernel === 'string' &&
    !!s.uptime &&
    isFiniteNumber(s.uptime.seconds) &&
    isFiniteNumber(s.uptime.bootedAt) &&
    !!s.cpu &&
    typeof s.cpu.available === 'boolean' &&
    Array.isArray(s.cpu.perCore) &&
    Array.isArray(s.cpu.loadAverage) &&
    s.cpu.loadAverage.length >= 3 &&
    s.cpu.loadAverage.every(isFiniteNumber) &&
    !!s.memory &&
    typeof s.memory.available === 'boolean' &&
    isFiniteNumber(s.memory.totalBytes) &&
    !!s.storage &&
    Array.isArray(s.storage.items) &&
    !!s.network &&
    Array.isArray(s.network.interfaces) &&
    Array.isArray(s.network.listeningPorts) &&
    !!s.services &&
    Array.isArray(s.services.items) &&
    !!s.processes &&
    Array.isArray(s.processes.top) &&
    !!s.bridge &&
    isFiniteNumber(s.bridge.pid) &&
    typeof s.bridge.version === 'string'
  );
}

export async function fetchSystemInfo(baseUrl: string, token?: string): Promise<SystemInfo> {
  const res = await request<unknown>(baseUrl, '/api/system', token, 12_000);
  if (!isSystemInfo(res)) throw new Error('El bridge devolvió una respuesta inesperada.');
  return res;
}

export async function fetchSessionDetail(
  baseUrl: string,
  token: string | undefined,
  id: string,
): Promise<SessionDetail> {
  const path = `/api/sessions/${encodeURIComponent(id)}`;
  const res = await request<unknown>(baseUrl, path, token, 20_000);
  if (!res || typeof res !== 'object' || !(res as SessionDetail).session || !Array.isArray((res as SessionDetail).steps)) {
    throw new Error('El bridge devolvió una respuesta inesperada.');
  }
  return res as SessionDetail;
}
