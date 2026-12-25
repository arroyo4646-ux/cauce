/// <reference types="jest" />

import {
  DEMO_LOAD_ERROR,
  GENERIC_CONNECTION_ERROR,
  INVALID_URL_ERROR,
  deviceTimeZone,
  fetchHealth,
  fetchSessionDetail,
  fetchSnapshot,
  fetchSystemInfo,
  isSystemInfo,
  normalizeBaseUrl,
} from '../api';
import { getDemoDetail, getDemoSnapshot, getDemoSystemInfo } from '../demo';

describe('normalizeBaseUrl', () => {
  it('acepta host:puerto sin esquema y añade http://', () => {
    expect(normalizeBaseUrl('192.168.1.42:8787')).toEqual({ url: 'http://192.168.1.42:8787' });
    expect(normalizeBaseUrl('localhost:8787')).toEqual({ url: 'http://localhost:8787' });
    expect(normalizeBaseUrl('[::1]:8787')).toEqual({ url: 'http://[::1]:8787' });
  });

  it('conserva http/https, recorta espacios y quita la barra final', () => {
    expect(normalizeBaseUrl('  http://192.168.1.42:8787/  ')).toEqual({ url: 'http://192.168.1.42:8787' });
    expect(normalizeBaseUrl('https://bridge.local:8787')).toEqual({ url: 'https://bridge.local:8787' });
    expect(normalizeBaseUrl('https://example.com/')).toEqual({ url: 'https://example.com' });
    expect(normalizeBaseUrl('http://bridge.local:8787///')).toEqual({ url: 'http://bridge.local:8787' });
  });

  it('conserva la ruta y descarta query/hash', () => {
    expect(normalizeBaseUrl('https://bridge.local:8787/foo/bar/')).toEqual({
      url: 'https://bridge.local:8787/foo/bar',
    });
    expect(normalizeBaseUrl('http://bridge.local:8787/path?x=1#frag')).toEqual({
      url: 'http://bridge.local:8787/path',
    });
  });

  it('rechaza direcciones vacías con un mensaje guía', () => {
    expect(normalizeBaseUrl('').error).toMatch(/Escribe la dirección/);
    expect(normalizeBaseUrl('   ').error).toMatch(/Escribe la dirección/);
    expect(normalizeBaseUrl(undefined as unknown as string).error).toMatch(/Escribe la dirección/);
  });

  it('rechaza URLs inválidas, esquemas no http(s), credenciales y hosts mal formados', () => {
    const invalid = [
      'not a url',
      'ftp://example.com',
      'http://user@host:8787',
      'http://user:pass@host:8787',
      'http://%',
      'http://256.256.256.256:8787',
      'http://-bad.com',
      'http://bad-.com',
      'http://exa_mple.com',
      `http://${'a'.repeat(520)}.com`,
    ];
    for (const raw of invalid) {
      expect(normalizeBaseUrl(raw)).toEqual({ error: INVALID_URL_ERROR });
    }
    expect(INVALID_URL_ERROR).toContain('http://192.168.1.42:8787');
  });

  it('no llama a fetch al validar direcciones', () => {
    const fetchSpy = jest.fn();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    try {
      normalizeBaseUrl('not a url');
      normalizeBaseUrl('http://localhost:8787');
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('deviceTimeZone y constantes de error', () => {
  it('devuelve una zona no vacía', () => {
    expect(typeof deviceTimeZone()).toBe('string');
    expect(deviceTimeZone().length).toBeGreaterThan(0);
  });

  it('expone los mensajes de error esperados', () => {
    expect(GENERIC_CONNECTION_ERROR).toContain('bridge');
    expect(DEMO_LOAD_ERROR).toContain('datos de ejemplo');
  });
});

type MockFetchResponse = { ok: boolean; status: number; text: () => Promise<string> };

function mockResponse(status: number, body: unknown): MockFetchResponse {
  const ok = status >= 200 && status < 300;
  return {
    ok,
    status,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

describe('fetchHealth / fetchSnapshot / fetchSessionDetail', () => {
  const originalFetch = globalThis.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('fetchHealth envía Accept y Authorization, y devuelve el health', async () => {
    const health = { ok: true, name: 'cauce', version: '1.0.0', time: 123, opencode: { connected: true } };
    fetchMock.mockResolvedValue(mockResponse(200, health));

    const res = await fetchHealth('http://bridge:8787', '  secret  ');
    expect(res).toEqual(health);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://bridge:8787/api/health');
    expect(init.method).toBe('GET');
    expect(init.headers).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer secret',
    });
    expect(init.signal).toBeDefined();
  });

  it('fetchHealth sin token no envía Authorization', async () => {
    fetchMock.mockResolvedValue(mockResponse(200, { ok: true, name: 'cauce', version: '1', time: 1 }));
    await fetchHealth('http://bridge:8787');
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ Accept: 'application/json' });
  });

  it('fetchHealth propaga errores del bridge y de opencode desconectado', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(200, { ok: false, name: 'cauce', version: '1', time: 1, error: 'sin db' }));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow('sin db');

    fetchMock.mockResolvedValueOnce(
      mockResponse(200, { ok: true, name: 'cauce', version: '1', time: 1, opencode: { connected: false } }),
    );
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(/no encuentra la base de datos/);

    fetchMock.mockResolvedValueOnce(mockResponse(200, { name: 'cauce' }));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(/respuesta inesperada/);
  });

  it('traduce 401, 404, 500 y JSON inválido', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(401, { error: 'nope' }));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(/token de acceso/);

    fetchMock.mockResolvedValueOnce(mockResponse(404, { error: 'Ruta inexistente' }));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow('Ruta inexistente');

    fetchMock.mockResolvedValueOnce(mockResponse(404, ''));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(/No se encontró el recurso/);

    fetchMock.mockResolvedValueOnce(mockResponse(500, { error: 'Fallo interno' }));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow('Fallo interno');

    fetchMock.mockResolvedValueOnce(mockResponse(500, ''));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(/error 500/);

    fetchMock.mockResolvedValueOnce(mockResponse(200, 'texto que no es json'));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(/respuesta inesperada/);
  });

  it('traduce errores de red, abort/timeout y errores desconocidos', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(GENERIC_CONNECTION_ERROR);

    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    fetchMock.mockRejectedValueOnce(abortError);
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(/tardó demasiado/);

    fetchMock.mockRejectedValueOnce(new Error('boom'));
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow('boom');

    fetchMock.mockRejectedValueOnce('desconocido');
    await expect(fetchHealth('http://bridge:8787')).rejects.toThrow(GENERIC_CONNECTION_ERROR);
  });

  it('fetchSnapshot construye la query con rango y zona y valida el snapshot', async () => {
    const snapshot = getDemoSnapshot('30d');
    fetchMock.mockResolvedValueOnce(mockResponse(200, snapshot));

    const res = await fetchSnapshot('http://bridge:8787', 'tok', '30d', 'Europe/Madrid');
    expect(res).toEqual(snapshot);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://bridge:8787/api/snapshot?range=30d&tz=Europe%2FMadrid&limit=200',
    );

    fetchMock.mockResolvedValueOnce(mockResponse(200, { schemaVersion: 2 }));
    await expect(fetchSnapshot('http://bridge:8787', undefined, 'today', 'UTC')).rejects.toThrow(
      /respuesta inesperada/,
    );
  });

  it('fetchSessionDetail valida la forma de la respuesta', async () => {
    const detail = getDemoDetail('ses_demo_live');
    expect(detail).not.toBeNull();
    fetchMock.mockResolvedValueOnce(mockResponse(200, detail));
    const res = await fetchSessionDetail('http://bridge:8787', undefined, 'ses_demo_live');
    expect(res.session.id).toBe('ses_demo_live');
    expect(res.steps).toHaveLength(detail?.steps.length ?? 0);
    expect(fetchMock.mock.calls[0][0]).toBe('http://bridge:8787/api/sessions/ses_demo_live');

    fetchMock.mockResolvedValueOnce(mockResponse(200, { session: {}, steps: 'nope' }));
    await expect(fetchSessionDetail('http://bridge:8787', undefined, 'x')).rejects.toThrow(/respuesta inesperada/);
  });

  it('fetchSystemInfo pide /api/system con bearer y valida la forma', async () => {
    const info = getDemoSystemInfo();
    expect(isSystemInfo(info)).toBe(true);
    fetchMock.mockResolvedValueOnce(mockResponse(200, info));

    const res = await fetchSystemInfo('http://bridge:8787', ' tok ');
    expect(res).toEqual(info);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://bridge:8787/api/system');
    expect(init.method).toBe('GET');
    expect(init.headers).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer tok',
    });

    fetchMock.mockResolvedValueOnce(mockResponse(200, { ...info, schemaVersion: 2 }));
    await expect(fetchSystemInfo('http://bridge:8787')).rejects.toThrow(/respuesta inesperada/);

    fetchMock.mockResolvedValueOnce(
      mockResponse(200, { ...info, cpu: { ...info.cpu, loadAverage: [1, 2] } }),
    );
    await expect(fetchSystemInfo('http://bridge:8787')).rejects.toThrow(/respuesta inesperada/);

    fetchMock.mockResolvedValueOnce(
      mockResponse(200, { ...info, memory: { ...info.memory, totalBytes: null } }),
    );
    await expect(fetchSystemInfo('http://bridge:8787')).rejects.toThrow(/respuesta inesperada/);
  });
});
