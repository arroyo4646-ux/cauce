import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type {
  AppearanceMode,
  ConnectionStatus,
  RangeKey,
  SessionDetail,
  SessionSummary,
  Snapshot,
  SystemInfo,
  TabKey,
} from '../types';
import {
  DEMO_LOAD_ERROR,
  deviceTimeZone,
  fetchHealth,
  fetchSessionDetail,
  fetchSnapshot,
  fetchSystemInfo,
  GENERIC_CONNECTION_ERROR,
  normalizeBaseUrl,
} from '../data/api';
import { getDemoDetail, getDemoSnapshot, getDemoSystemInfo } from '../data/demo';
import { clamp } from '../format';

const KEYS = {
  serverUrl: 'cauce.serverUrl',
  isDemo: 'cauce.isDemo',
  hasOnboarded: 'cauce.hasOnboarded',
  insightsRange: 'cauce.insightsRange',
  monthlyGoal: 'cauce.monthlyGoal',
  appearance: 'cauce.appearance',
  refreshSeconds: 'cauce.refreshSeconds',
  haptics: 'cauce.hapticsEnabled',
  token: 'cauce.bridgeToken',
};

const ALLOWED_REFRESH = [0, 5, 15, 30];
const ALL_RANGES: RangeKey[] = ['today', '7d', '30d', 'all'];

interface Config {
  isDemo: boolean;
  baseUrl: string;
  token: string;
  generation: number;
}

export interface CauceContextValue {
  hydrated: boolean;
  phase: 'onboarding' | 'main';
  isDemo: boolean;
  serverUrl: string;
  connectionStatus: ConnectionStatus;
  snapshots: Partial<Record<RangeKey, Snapshot>>;
  loadingRanges: Set<RangeKey>;
  errors: Partial<Record<RangeKey, string>>;
  insightsRange: RangeKey;
  selectedTab: TabKey;
  monthlyGoalMillions: number;
  refreshSeconds: number;
  appearance: AppearanceMode;
  hapticsEnabled: boolean;
  searchQuery: string;
  lastSyncAt: number | null;
  details: Record<string, SessionDetail>;
  detailErrors: Record<string, string>;
  todaySnapshot?: Snapshot;
  sessionsSnapshot?: Snapshot;
  insightsSnapshot?: Snapshot;
  allSnapshot?: Snapshot;
  systemInfo?: SystemInfo;
  systemLoading: boolean;
  systemError?: string;
  systemUpdatedAt: number | null;
  enterDemo: () => Promise<void>;
  connectLive: (serverUrl: string, token: string) => Promise<string | null>;
  pingLive: (manual?: boolean) => Promise<void>;
  refreshAll: () => Promise<void>;
  loadRange: (range: RangeKey, force?: boolean) => Promise<void>;
  setInsightsRange: (range: RangeKey) => Promise<void>;
  loadDetail: (id: string) => Promise<SessionDetail | null>;
  loadSystemInfo: (force?: boolean) => Promise<void>;
  findSession: (id: string) => SessionSummary | null;
  currentToken: () => string;
  showIntro: () => void;
  resetToOnboarding: () => void;
  setAppearance: (mode: AppearanceMode) => void;
  setMonthlyGoal: (millions: number) => void;
  setRefreshSeconds: (seconds: number) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setSelectedTab: (tab: TabKey) => void;
  setSearchQuery: (query: string) => void;
}

const CauceContext = createContext<CauceContextValue | null>(null);

async function readToken(): Promise<string> {
  try {
    if (Platform.OS === 'web') return (await AsyncStorage.getItem(KEYS.token)) ?? '';
    return (await SecureStore.getItemAsync(KEYS.token)) ?? '';
  } catch {
    return '';
  }
}

async function writeToken(token: string): Promise<void> {
  try {
    if (Platform.OS === 'web') await AsyncStorage.setItem(KEYS.token, token);
    else await SecureStore.setItemAsync(KEYS.token, token);
  } catch {
    // Keychain / storage failures should never break connecting.
  }
}

async function persist(key: string, value: string): Promise<void> {
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    // Preferences persistence is best-effort.
  }
}

function friendly(err: unknown, fallback = GENERIC_CONNECTION_ERROR): string {
  if (err instanceof Error && err.message) {
    if (/failed to fetch|network request failed|load failed/i.test(err.message)) return fallback;
    return err.message;
  }
  return fallback;
}

function isRangeKey(value: string | null | undefined): value is RangeKey {
  return value === 'today' || value === '7d' || value === '30d' || value === 'all';
}

function isAppearance(value: string | null | undefined): value is AppearanceMode {
  return value === 'system' || value === 'dark' || value === 'light';
}

export function CauceProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [phase, setPhase] = useState<'onboarding' | 'main'>('onboarding');
  const [isDemo, setIsDemo] = useState(true);
  const [serverUrl, setServerUrl] = useState('');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({ kind: 'unknown' });
  const [snapshots, setSnapshots] = useState<Partial<Record<RangeKey, Snapshot>>>({});
  const [loadingRanges, setLoadingRanges] = useState<Set<RangeKey>>(new Set());
  const [errors, setErrors] = useState<Partial<Record<RangeKey, string>>>({});
  const [insightsRange, setInsightsRangeState] = useState<RangeKey>('7d');
  const [selectedTab, setSelectedTabState] = useState<TabKey>('home');
  const [monthlyGoalMillions, setMonthlyGoalState] = useState(600);
  const [refreshSeconds, setRefreshSecondsState] = useState(15);
  const [appearance, setAppearanceState] = useState<AppearanceMode>('dark');
  const [hapticsEnabled, setHapticsEnabledState] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [details, setDetails] = useState<Record<string, SessionDetail>>({});
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({});
  const [systemInfo, setSystemInfo] = useState<SystemInfo | undefined>(undefined);
  const [systemLoading, setSystemLoading] = useState(false);
  const [systemError, setSystemError] = useState<string | undefined>(undefined);
  const [systemUpdatedAt, setSystemUpdatedAt] = useState<number | null>(null);

  const configRef = useRef<Config>({ isDemo: true, baseUrl: '', token: '', generation: 0 });
  const snapshotsRef = useRef<Partial<Record<RangeKey, Snapshot>>>({});
  const loadingRef = useRef<Set<RangeKey>>(new Set());
  const detailsRef = useRef<Record<string, SessionDetail>>({});
  const insightsRangeRef = useRef<RangeKey>('7d');
  const refreshSecondsRef = useRef(15);
  const phaseRef = useRef<'onboarding' | 'main'>('onboarding');
  const goalRef = useRef(600);
  const selectedTabRef = useRef<TabKey>('home');
  const systemInfoRef = useRef<SystemInfo | undefined>(undefined);
  const systemLoadingRef = useRef(false);

  useEffect(() => {
    selectedTabRef.current = selectedTab;
  }, [selectedTab]);

  useEffect(() => {
    insightsRangeRef.current = insightsRange;
  }, [insightsRange]);
  useEffect(() => {
    refreshSecondsRef.current = refreshSeconds;
  }, [refreshSeconds]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    goalRef.current = monthlyGoalMillions;
  }, [monthlyGoalMillions]);

  const applySnapshot = useCallback((range: RangeKey, snapshot: Snapshot) => {
    snapshotsRef.current = { ...snapshotsRef.current, [range]: snapshot };
    setSnapshots((prev) => ({ ...prev, [range]: snapshot }));
    setErrors((prev) => {
      if (!(range in prev)) return prev;
      const next = { ...prev };
      delete next[range];
      return next;
    });
  }, []);

  const loadRange = useCallback(
    async (range: RangeKey, force = false): Promise<void> => {
      if (loadingRef.current.has(range)) return;
      if (!force && snapshotsRef.current[range]) return;
      const cfg = configRef.current;
      const generation = cfg.generation;

      loadingRef.current.add(range);
      setLoadingRanges(new Set(loadingRef.current));
      try {
        if (cfg.isDemo) {
          const snapshot = getDemoSnapshot(range);
          if (generation !== configRef.current.generation) return;
          applySnapshot(range, snapshot);
        } else {
          const snapshot = await fetchSnapshot(cfg.baseUrl, cfg.token, range, deviceTimeZone());
          if (
            generation !== configRef.current.generation ||
            configRef.current.isDemo ||
            phaseRef.current !== 'main'
          ) {
            return;
          }
          applySnapshot(range, snapshot);
          setLastSyncAt(Date.now());
        }
      } catch (err) {
        if (generation !== configRef.current.generation) return;
        if (cfg.isDemo) {
          setErrors((prev) => ({ ...prev, [range]: DEMO_LOAD_ERROR }));
        } else {
          setErrors((prev) => ({ ...prev, [range]: friendly(err) }));
        }
      } finally {
        if (generation === configRef.current.generation) {
          loadingRef.current.delete(range);
          setLoadingRanges(new Set(loadingRef.current));
        }
      }
    },
    [applySnapshot],
  );

  const applyDemoSystem = useCallback(() => {
    const info = getDemoSystemInfo();
    systemInfoRef.current = info;
    setSystemInfo(info);
    setSystemError(undefined);
    setSystemUpdatedAt(Date.now());
  }, []);

  const loadDemoSnapshots = useCallback(() => {
    for (const range of ALL_RANGES) {
      applySnapshot(range, getDemoSnapshot(range));
    }
    loadingRef.current.clear();
    setLoadingRanges(new Set());
    setErrors({});
    setLastSyncAt(Date.now());
    applyDemoSystem();
  }, [applySnapshot, applyDemoSystem]);

  const connectionStatusRef = useRef<ConnectionStatus>({ kind: 'unknown' });
  useEffect(() => {
    connectionStatusRef.current = connectionStatus;
  }, [connectionStatus]);

  const pingLive = useCallback(async (manual = false): Promise<void> => {
    const cfg = configRef.current;
    if (cfg.isDemo) {
      setConnectionStatus({ kind: 'demo' });
      return;
    }
    if (!cfg.baseUrl) {
      setConnectionStatus({ kind: 'offline', message: 'Configura la dirección del bridge para comprobar la conexión.' });
      return;
    }
    const generation = cfg.generation;
    const previous = connectionStatusRef.current;
    if (manual) setConnectionStatus({ kind: 'checking' });
    const start = Date.now();
    try {
      await fetchHealth(cfg.baseUrl, cfg.token);
      if (generation !== configRef.current.generation || configRef.current.isDemo) return;
      setConnectionStatus({ kind: 'online', latencyMs: Math.max(0, Date.now() - start) });
    } catch (err) {
      if (generation !== configRef.current.generation || configRef.current.isDemo) return;
      if (manual) setConnectionStatus({ kind: 'offline', message: friendly(err) });
      else setConnectionStatus(previous.kind === 'online' ? previous : { kind: 'offline', message: friendly(err) });
    }
  }, []);

  const loadSystemInfo = useCallback(async (force = false): Promise<void> => {
    if (!force && systemInfoRef.current) return;
    if (systemLoadingRef.current) return;
    const cfg = configRef.current;
    const generation = cfg.generation;
    systemLoadingRef.current = true;
    setSystemLoading(true);
    try {
      let info: SystemInfo;
      if (cfg.isDemo) {
        info = getDemoSystemInfo();
      } else {
        if (!cfg.baseUrl) {
          throw new Error('Configura la dirección del bridge para ver el estado del servidor.');
        }
        info = await fetchSystemInfo(cfg.baseUrl, cfg.token || undefined);
        if (generation !== configRef.current.generation || configRef.current.isDemo) return;
      }
      systemInfoRef.current = info;
      setSystemInfo(info);
      setSystemError(undefined);
      setSystemUpdatedAt(Date.now());
    } catch (err) {
      if (generation !== configRef.current.generation) return;
      setSystemError(
        friendly(
          err,
          'No se pudo leer el estado del servidor. Comprueba que el bridge siga encendido y en tu red.',
        ),
      );
    } finally {
      if (generation === configRef.current.generation) {
        systemLoadingRef.current = false;
        setSystemLoading(false);
      }
    }
  }, []);

  // Hydrate persisted settings once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let hasOnboarded = false;
      let savedDemo = true;
      let savedUrl = '';
      let savedInsights: RangeKey = '7d';
      let savedGoal = 600;
      let savedAppearance: AppearanceMode = 'dark';
      let savedRefresh = 15;
      let savedHaptics = true;
      let savedToken = '';
      try {
        const entries = await AsyncStorage.multiGet([
          KEYS.hasOnboarded,
          KEYS.isDemo,
          KEYS.serverUrl,
          KEYS.insightsRange,
          KEYS.monthlyGoal,
          KEYS.appearance,
          KEYS.refreshSeconds,
          KEYS.haptics,
        ]);
        const map = Object.fromEntries(entries);
        hasOnboarded = map[KEYS.hasOnboarded] === '1';
        savedDemo = map[KEYS.isDemo] !== '0';
        savedUrl = map[KEYS.serverUrl] ?? '';
        savedInsights = isRangeKey(map[KEYS.insightsRange]) ? (map[KEYS.insightsRange] as RangeKey) : '7d';
        const goalNum = Number(map[KEYS.monthlyGoal]);
        savedGoal = Number.isFinite(goalNum) && goalNum > 0 ? clamp(Math.round(goalNum), 100, 3000) : 600;
        savedAppearance = isAppearance(map[KEYS.appearance]) ? (map[KEYS.appearance] as AppearanceMode) : 'dark';
        const refreshNum = Number(map[KEYS.refreshSeconds]);
        savedRefresh = ALLOWED_REFRESH.includes(refreshNum) ? refreshNum : 15;
        savedHaptics = map[KEYS.haptics] !== '0';
        savedToken = await readToken();
      } catch {
        // Defaults are fine when storage is unavailable.
      }
      if (cancelled) return;

      const normalized = savedUrl ? normalizeBaseUrl(savedUrl) : {};
      const liveUrl = normalized.url ?? '';
      setServerUrl(liveUrl);
      setInsightsRangeState(savedInsights);
      insightsRangeRef.current = savedInsights;
      setMonthlyGoalState(savedGoal);
      goalRef.current = savedGoal;
      setAppearanceState(savedAppearance);
      setRefreshSecondsState(savedRefresh);
      refreshSecondsRef.current = savedRefresh;
      setHapticsEnabledState(savedHaptics);

      if (hasOnboarded && !savedDemo && liveUrl) {
        configRef.current = { isDemo: false, baseUrl: liveUrl, token: savedToken, generation: 1 };
        setIsDemo(false);
        setPhase('main');
        phaseRef.current = 'main';
        setConnectionStatus({ kind: 'checking' });
        setHydrated(true);
        void loadRange('today', true);
        void loadRange(savedInsights, true);
        void loadRange('all', true);
        void pingLive(false);
        void loadSystemInfo(true);
      } else if (hasOnboarded) {
        configRef.current = { isDemo: true, baseUrl: '', token: savedToken, generation: 1 };
        setIsDemo(true);
        setPhase('main');
        phaseRef.current = 'main';
        setConnectionStatus({ kind: 'demo' });
        loadDemoSnapshots();
        setHydrated(true);
      } else {
        configRef.current = { isDemo: true, baseUrl: liveUrl, token: savedToken, generation: 1 };
        setPhase('onboarding');
        phaseRef.current = 'onboarding';
        setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadDemoSnapshots, loadRange, pingLive, loadSystemInfo]);

  const enterDemo = useCallback(async (): Promise<void> => {
    configRef.current = { isDemo: true, baseUrl: '', token: '', generation: configRef.current.generation + 1 };
    snapshotsRef.current = {};
    detailsRef.current = {};
    loadingRef.current.clear();
    systemInfoRef.current = undefined;
    systemLoadingRef.current = false;
    setSnapshots({});
    setDetails({});
    setDetailErrors({});
    setErrors({});
    setLoadingRanges(new Set());
    setSystemInfo(undefined);
    setSystemError(undefined);
    setSystemUpdatedAt(null);
    setSystemLoading(false);
    setIsDemo(true);
    setPhase('main');
    phaseRef.current = 'main';
    setSelectedTabState('home');
    selectedTabRef.current = 'home';
    setConnectionStatus({ kind: 'demo' });
    loadDemoSnapshots();
    await Promise.all([
      persist(KEYS.isDemo, '1'),
      persist(KEYS.hasOnboarded, '1'),
    ]);
  }, [loadDemoSnapshots]);

  const connectLive = useCallback(
    async (rawUrl: string, rawToken: string): Promise<string | null> => {
      const normalized = normalizeBaseUrl(rawUrl);
      if (!normalized.url) return normalized.error ?? 'La dirección no es válida.';
      const baseUrl = normalized.url;
      const token = rawToken.trim();
      const started = Date.now();
      try {
        await fetchHealth(baseUrl, token || undefined);
        const today = await fetchSnapshot(baseUrl, token || undefined, 'today', deviceTimeZone());
        const latency = Math.max(0, Date.now() - started);

        configRef.current = { isDemo: false, baseUrl, token, generation: configRef.current.generation + 1 };
        snapshotsRef.current = { today };
        detailsRef.current = {};
        loadingRef.current.clear();
        systemInfoRef.current = undefined;
        systemLoadingRef.current = false;
        setSnapshots({ today });
        setDetails({});
        setDetailErrors({});
        setErrors({});
        setLoadingRanges(new Set());
        setSystemInfo(undefined);
        setSystemError(undefined);
        setSystemUpdatedAt(null);
        setSystemLoading(false);
        setServerUrl(baseUrl);
        setIsDemo(false);
        setPhase('main');
        phaseRef.current = 'main';
        setSelectedTabState('home');
        setConnectionStatus({ kind: 'online', latencyMs: latency });
        setLastSyncAt(Date.now());

        await Promise.all([
          persist(KEYS.serverUrl, baseUrl),
          persist(KEYS.isDemo, '0'),
          persist(KEYS.hasOnboarded, '1'),
          writeToken(token),
        ]);
        const range = insightsRangeRef.current;
        if (range !== 'today') void loadRange(range, true);
        void loadRange('all', true);
        void pingLive(false);
        void loadSystemInfo(true);
        return null;
      } catch (err) {
        return friendly(err);
      }
    },
    [loadRange, pingLive, loadSystemInfo],
  );

  const refreshAll = useCallback(async (): Promise<void> => {
    if (configRef.current.isDemo) {
      loadDemoSnapshots();
      return;
    }
    await Promise.all([
      loadRange('today', true),
      loadRange(insightsRangeRef.current, true),
      loadRange('all', true),
      loadSystemInfo(true),
    ]);
    await pingLive(false);
  }, [loadDemoSnapshots, loadRange, pingLive, loadSystemInfo]);

  const setInsightsRange = useCallback(
    async (range: RangeKey): Promise<void> => {
      setInsightsRangeState(range);
      insightsRangeRef.current = range;
      void persist(KEYS.insightsRange, range);
      await loadRange(range);
    },
    [loadRange],
  );

  const loadDetail = useCallback(async (id: string): Promise<SessionDetail | null> => {
    if (detailsRef.current[id]) return detailsRef.current[id];
    const cfg = configRef.current;
    const generation = cfg.generation;
    setDetailErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    try {
      let detail: SessionDetail | null;
      if (cfg.isDemo) {
        detail = getDemoDetail(id);
        if (!detail) throw new Error('No se encontró el detalle de la sesión.');
      } else {
        detail = await fetchSessionDetail(cfg.baseUrl, cfg.token, id);
        if (generation !== configRef.current.generation) return null;
      }
      if (!detail) return null;
      detailsRef.current[id] = detail;
      setDetails((prev) => ({ ...prev, [id]: detail }));
      return detail;
    } catch (err) {
      if (generation !== configRef.current.generation) return null;
      setDetailErrors((prev) => ({ ...prev, [id]: friendly(err, DEMO_LOAD_ERROR) }));
      return null;
    }
  }, []);

  const findSession = useCallback(
    (id: string): SessionSummary | null => {
      const fromDetails = detailsRef.current[id]?.session;
      if (fromDetails) return fromDetails;
      for (const range of ALL_RANGES) {
        const snap = snapshotsRef.current[range];
        if (!snap) continue;
        const found = snap.sessions.find((s) => s.id === id) ?? snap.active.find((s) => s.id === id);
        if (found) return found;
      }
      return null;
    },
    [],
  );

  const showIntro = useCallback(() => {
    setPhase('onboarding');
    phaseRef.current = 'onboarding';
  }, []);

  const resetToOnboarding = useCallback(() => {
    configRef.current = { isDemo: true, baseUrl: configRef.current.baseUrl, token: configRef.current.token, generation: configRef.current.generation + 1 };
    snapshotsRef.current = {};
    detailsRef.current = {};
    loadingRef.current.clear();
    systemInfoRef.current = undefined;
    systemLoadingRef.current = false;
    setSnapshots({});
    setDetails({});
    setDetailErrors({});
    setErrors({});
    setLoadingRanges(new Set());
    setSystemInfo(undefined);
    setSystemError(undefined);
    setSystemUpdatedAt(null);
    setSystemLoading(false);
    setPhase('onboarding');
    phaseRef.current = 'onboarding';
    setConnectionStatus({ kind: 'unknown' });
    setSelectedTabState('home');
    selectedTabRef.current = 'home';
    setSearchQuery('');
    setLastSyncAt(null);
    void persist(KEYS.hasOnboarded, '0');
  }, []);

  const setAppearance = useCallback((mode: AppearanceMode) => {
    setAppearanceState(mode);
    void persist(KEYS.appearance, mode);
  }, []);

  const setMonthlyGoal = useCallback((millions: number) => {
    const next = clamp(Math.round(millions / 100) * 100, 100, 3000);
    setMonthlyGoalState(next);
    goalRef.current = next;
    void persist(KEYS.monthlyGoal, String(next));
  }, []);

  const setRefreshSeconds = useCallback((seconds: number) => {
    const next = ALLOWED_REFRESH.includes(seconds) ? seconds : 15;
    setRefreshSecondsState(next);
    refreshSecondsRef.current = next;
    void persist(KEYS.refreshSeconds, String(next));
  }, []);

  const setHapticsEnabled = useCallback((enabled: boolean) => {
    setHapticsEnabledState(enabled);
    void persist(KEYS.haptics, enabled ? '1' : '0');
  }, []);

  const setSelectedTab = useCallback((tab: TabKey) => {
    selectedTabRef.current = tab;
    setSelectedTabState(tab);
  }, []);

  const currentToken = useCallback(() => configRef.current.token, []);

  // Live polling.
  useEffect(() => {
    if (!hydrated || phase !== 'main' || isDemo || refreshSeconds <= 0) return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled || configRef.current.isDemo || phaseRef.current !== 'main') return;
      await Promise.all([
        loadRange('today', true),
        loadRange(insightsRangeRef.current, true),
        loadRange('all', true),
      ]);
      if (!cancelled) await pingLive(false);
      if (!cancelled && selectedTabRef.current === 'system') void loadSystemInfo(true);
    };
    const id = setInterval(() => {
      void tick();
    }, refreshSeconds * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [hydrated, phase, isDemo, refreshSeconds, loadRange, pingLive, loadSystemInfo]);

  const todaySnapshot = snapshots.today;
  const sessionsSnapshot = snapshots.all ?? snapshots['30d'] ?? snapshots['7d'];
  const insightsSnapshot = snapshots[insightsRange];
  const allSnapshot = snapshots.all;

  const value = useMemo<CauceContextValue>(
    () => ({
      hydrated,
      phase,
      isDemo,
      serverUrl,
      connectionStatus,
      snapshots,
      loadingRanges,
      errors,
      insightsRange,
      selectedTab,
      monthlyGoalMillions,
      refreshSeconds,
      appearance,
      hapticsEnabled,
      searchQuery,
      lastSyncAt,
      details,
      detailErrors,
      todaySnapshot,
      sessionsSnapshot,
      insightsSnapshot,
      allSnapshot,
      systemInfo,
      systemLoading,
      systemError,
      systemUpdatedAt,
      enterDemo,
      connectLive,
      pingLive,
      refreshAll,
      loadRange,
      setInsightsRange,
      loadDetail,
      loadSystemInfo,
      findSession,
      currentToken,
      showIntro,
      resetToOnboarding,
      setAppearance,
      setMonthlyGoal,
      setRefreshSeconds,
      setHapticsEnabled,
      setSelectedTab,
      setSearchQuery,
    }),
    [
      hydrated, phase, isDemo, serverUrl, connectionStatus, snapshots, loadingRanges, errors,
      insightsRange, selectedTab, monthlyGoalMillions, refreshSeconds, appearance, hapticsEnabled,
      searchQuery, lastSyncAt, details, detailErrors, todaySnapshot, sessionsSnapshot,
      insightsSnapshot, allSnapshot, systemInfo, systemLoading, systemError, systemUpdatedAt,
      enterDemo, connectLive, pingLive, refreshAll, loadRange, setInsightsRange, loadDetail,
      loadSystemInfo, findSession, currentToken, showIntro, resetToOnboarding, setAppearance,
      setMonthlyGoal, setRefreshSeconds, setHapticsEnabled, setSelectedTab,
    ],
  );

  return <CauceContext.Provider value={value}>{children}</CauceContext.Provider>;
}

export function useCauce(): CauceContextValue {
  const ctx = useContext(CauceContext);
  if (!ctx) throw new Error('useCauce must be used inside CauceProvider');
  return ctx;
}

export function connectionLabel(status: ConnectionStatus): string {
  switch (status.kind) {
    case 'unknown':
      return 'Sin comprobar';
    case 'checking':
      return 'Comprobando…';
    case 'online':
      return `En vivo · ${status.latencyMs} ms`;
    case 'offline':
      return 'Sin conexión';
    case 'demo':
      return 'Datos de ejemplo';
  }
}
