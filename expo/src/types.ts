export type RangeKey = 'today' | '7d' | '30d' | 'all';
export type TabKey = 'home' | 'sessions' | 'insights' | 'system' | 'settings';
export type AppearanceMode = 'system' | 'dark' | 'light';
export type PlatformTone = 'dark' | 'light';
export type InsightTone = 'positive' | 'neutral' | 'warning';
export type SessionStatus = 'active' | 'completed' | 'failed' | 'interrupted';

export interface SnapshotRangeInfo {
  key: RangeKey;
  from: number;
  to: number;
  timezone: string;
}

export interface SourceInfo {
  kind: string;
  label: string;
  privacy: string;
}

export interface SnapshotSummary {
  totalTokens: number;
  billableTokens: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  cost: number;
  currency: string;
  sessions: number;
  subagentSessions: number;
  prompts: number;
  steps: number;
  toolCalls: number;
  toolSucceeded: number;
  toolFailed: number;
  toolSuccessRate: number;
  activeDays: number;
  streakDays: number;
  cacheHitRate: number;
  cacheLeverage: number;
  reasoningShare: number;
  tokensPerStep: number;
  tokensPerPrompt: number;
  medianFirstTokenMs: number | null;
  medianStepDurationMs: number | null;
  medianOutputSpeed: number | null;
  avgSessionTokens: number;
  maxSessionTokens: number;
  peakHour: number | null;
  peakWeekday: number | null;
  busyMinutes: number;
  tokensPerBusyMinute: number;
  estimatedCacheSavings: number | null;
}

export interface SnapshotDeltas {
  totalTokens: number | null;
  cost: number | null;
  sessions: number | null;
  prompts: number | null;
  outputTokens: number | null;
  cacheHitRate: number | null;
  reasoningShare: number | null;
  medianFirstTokenMs: number | null;
  tokensPerPrompt: number | null;
}

export interface SeriesPoint {
  t: number;
  label: string;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  cost: number;
  sessions: number;
  prompts: number;
  steps: number;
  toolCalls: number;
  avgFirstTokenMs: number | null;
}

export interface HourlyPoint {
  hour: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  steps: number;
  prompts: number;
}

export interface WeeklyPoint {
  weekday: number;
  totalTokens: number;
  steps: number;
}

export interface HeatCell {
  weekday: number;
  hour: number;
  totalTokens: number;
  steps: number;
}

export interface ModelRef {
  id: string;
  providerID: string;
  variant?: string | null;
  name: string;
  shortName: string;
}

export interface ModelUsage {
  id: string;
  providerID: string;
  variant: string | null;
  name: string;
  shortName: string;
  isFree: boolean;
  steps: number;
  sessions: number;
  share: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  cost: number;
  cacheHitRate: number;
  reasoningShare: number;
  tokensPerStep: number;
  avgFirstTokenMs: number | null;
  toolCalls: number;
  toolSuccessRate: number;
}

export interface ProjectUsage {
  id: string;
  name: string;
  sessions: number;
  totalTokens: number;
  cost: number;
  share: number;
  lastActiveAt: number;
}

export interface ToolUsage {
  name: string;
  calls: number;
  succeeded: number;
  failed: number;
  successRate: number;
  share: number;
  avgDurationMs: number | null;
}

export interface SessionSummary {
  id: string;
  title: string;
  agent: string | null;
  model: ModelRef;
  project: { id: string; name: string };
  startedAt: number;
  updatedAt: number;
  durationMs: number;
  busyMs: number;
  prompts: number;
  steps: number;
  toolCalls: number;
  toolSucceeded: number;
  toolFailed: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  cost: number;
  cacheHitRate: number;
  reasoningShare: number;
  avgFirstTokenMs: number | null;
  outputSpeed: number | null;
  status: SessionStatus;
  parentID: string | null;
  isSubagent: boolean;
}

export interface Insight {
  id: string;
  tone: InsightTone;
  title: string;
  detail: string;
  value: string;
}

export interface Snapshot {
  schemaVersion: number;
  generatedAt: number;
  range: SnapshotRangeInfo;
  source: SourceInfo;
  summary: SnapshotSummary;
  deltas: SnapshotDeltas;
  series: { bucket: 'hour' | 'day'; points: SeriesPoint[] };
  hourly: HourlyPoint[];
  weekly: WeeklyPoint[];
  heatmap: HeatCell[];
  models: ModelUsage[];
  projects: ProjectUsage[];
  tools: ToolUsage[];
  sessions: SessionSummary[];
  sessionTotal: number;
  active: SessionSummary[];
  insights: Insight[];
  limits?: unknown;
}

export interface Step {
  id: string;
  at: number;
  completedAt: number | null;
  agent: string | null;
  model: ModelRef;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  totalTokens: number;
  cost: number;
  finish: string;
  firstTokenMs: number | null;
  durationMs: number | null;
  outputSpeed: number | null;
  toolCalls: number;
  toolNames: string[];
}

export interface PromptTick {
  at: number;
}

export interface SessionDetail {
  schemaVersion: number;
  generatedAt: number;
  source: SourceInfo;
  session: SessionSummary;
  prompts: PromptTick[];
  steps: Step[];
  tools: ToolUsage[];
}

export interface HealthResponse {
  ok: boolean;
  name: string;
  version: string;
  time: number;
  opencode?: { connected: boolean; dbPath?: string; version?: string | null };
  error?: string;
}

// --- VM / host observability (`GET /api/system`) ---------------------------------

export interface SystemHostInfo {
  hostname: string;
  platform: string;
  distro: string | null;
  kernel: string;
  arch: string;
  hardwareVendor: string | null;
  hardwareModel: string | null;
  timezone: string;
  rebootRequired: boolean;
}

export interface SystemUptime {
  seconds: number;
  bootedAt: number;
}

export interface SystemCpuInfo {
  available: boolean;
  model: string | null;
  cores: number;
  speedMHz: number | null;
  usage: number | null;
  perCore: number[];
  loadAverage: [number, number, number];
  temperatureC: number | null;
}

export interface SystemMemoryInfo {
  available: boolean;
  totalBytes: number;
  usedBytes: number;
  availableBytes: number;
  freeBytes: number;
  buffersBytes: number;
  cachedBytes: number;
  swapTotalBytes: number;
  swapUsedBytes: number;
  usedPct: number;
  swapUsedPct: number;
}

export interface SystemStorageItem {
  mount: string;
  device: string | null;
  filesystem: string | null;
  totalBytes: number;
  usedBytes: number;
  availableBytes: number;
  usedPct: number;
}

export interface SystemStorageInfo {
  available: boolean;
  items: SystemStorageItem[];
}

export interface SystemNetworkInterface {
  name: string;
  addresses: string[];
  state: string;
  rxBytes: number;
  txBytes: number;
}

export interface SystemNetworkInfo {
  available: boolean;
  interfaces: SystemNetworkInterface[];
  listeningPorts: number[];
}

export interface SystemServiceItem {
  name: string;
  active: string;
  sub: string;
}

export interface SystemServicesInfo {
  available: boolean;
  running: number;
  failed: number;
  items: SystemServiceItem[];
}

export interface SystemProcessItem {
  pid: number;
  name: string;
  rssBytes: number;
}

export interface SystemProcessesInfo {
  available: boolean;
  total: number;
  top: SystemProcessItem[];
}

export interface SystemBridgeInfo {
  pid: number;
  version: string;
  nodeVersion: string;
  uptimeSeconds: number;
  rssBytes: number;
  tokenProtected: boolean;
}

export interface SystemInfo {
  schemaVersion: number;
  generatedAt: number;
  source: SourceInfo;
  host: SystemHostInfo;
  uptime: SystemUptime;
  cpu: SystemCpuInfo;
  memory: SystemMemoryInfo;
  storage: SystemStorageInfo;
  network: SystemNetworkInfo;
  services: SystemServicesInfo;
  processes: SystemProcessesInfo;
  bridge: SystemBridgeInfo;
}

export type ConnectionStatus =
  | { kind: 'unknown' }
  | { kind: 'checking' }
  | { kind: 'online'; latencyMs: number }
  | { kind: 'offline'; message: string }
  | { kind: 'demo' };

export const RANGES: { key: RangeKey; label: string; short: string }[] = [
  { key: 'today', label: 'Hoy', short: 'Hoy' },
  { key: '7d', label: '7 días', short: '7 días' },
  { key: '30d', label: '30 días', short: '30 días' },
  { key: 'all', label: 'Todo', short: 'Todo' },
];

export function rangeLabel(key: RangeKey): string {
  return RANGES.find((r) => r.key === key)?.label ?? key;
}
