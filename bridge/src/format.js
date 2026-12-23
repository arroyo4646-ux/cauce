// Presentation helpers: model names, Spanish number formatting and insights.

export const SOURCE_OPENCODE = { kind: 'opencode', label: 'OpenCode local', privacy: 'local' };
export const SOURCE_DEMO = { kind: 'demo', label: 'Datos de ejemplo', privacy: 'local' };

const DISPLAY_NAMES = new Map([
  ['deepseek-v4.1-flash', { name: 'DeepSeek V4.1 Flash', shortName: 'V4.1 Flash' }],
  ['deepseek-v4.1-flash-free', { name: 'DeepSeek V4.1 Flash', shortName: 'V4.1 Flash' }],
  ['deepseek-v4.1-flash-fast', { name: 'DeepSeek V4.1 Flash', shortName: 'V4.1 Flash' }],
  ['deepseek-v4-pro', { name: 'DeepSeek V4 Pro', shortName: 'V4 Pro' }],
  ['qwen/qwen4-35b-a3b', { name: 'Qwen4 35B A3B', shortName: 'Qwen4 35B' }],
  ['qwen/qwen3-coder-480b-a35b-instruct', { name: 'Qwen3 Coder 480B', shortName: 'Qwen3 Coder' }],
  ['claude-haiku-5-5', { name: 'Claude Haiku 5.5', shortName: 'Haiku 5.5' }],
  ['gpt-6-luna', { name: 'GPT-6 Luna', shortName: 'GPT-6 Luna' }],
  ['muse-ember-1.1', { name: 'Muse Ember 1.1', shortName: 'Ember 1.1' }],
  ['beam-contributor', { name: 'Beam Contributor', shortName: 'Beam' }],
  ['hy4-flash-free', { name: 'HY4 Flash', shortName: 'HY4' }],
]);

// Synthetic/demo USD prices per million tokens. Free models are zero.
export const MODEL_PRICING = new Map([
  ['deepseek-v4.1-flash', { input: 0.14, output: 0.55, cacheRead: 0.02 }],
  ['deepseek-v4.1-flash-fast', { input: 0.14, output: 0.55, cacheRead: 0.02 }],
  ['deepseek-v4.1-flash-free', { input: 0, output: 0, cacheRead: 0 }],
  ['claude-haiku-5-5', { input: 0.8, output: 4.0, cacheRead: 0.08 }],
  ['gpt-6-luna', { input: 1.25, output: 6.0, cacheRead: 0.15 }],
  ['deepseek-v4-pro', { input: 0.55, output: 2.2, cacheRead: 0.07 }],
  ['qwen/qwen4-35b-a3b', { input: 0.25, output: 0.9, cacheRead: 0.03 }],
  ['qwen/qwen3-coder-480b-a35b-instruct', { input: 0.25, output: 0.9, cacheRead: 0.03 }],
  ['muse-ember-1.1', { input: 0.35, output: 1.4, cacheRead: 0.04 }],
  ['beam-contributor', { input: 0, output: 0, cacheRead: 0 }],
  ['hy4-flash-free', { input: 0, output: 0, cacheRead: 0 }],
]);

export function pricingFor(modelId) {
  if (!modelId) return null;
  return MODEL_PRICING.get(String(modelId).toLowerCase()) ?? null;
}

function titleCaseId(id) {
  const base = String(id || 'desconocido').split('/').pop() || 'desconocido';
  return base
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((word) => (word.length ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}

export function modelDisplay(id) {
  const key = String(id || '').toLowerCase();
  const known = DISPLAY_NAMES.get(key);
  if (known) return known;
  const name = titleCaseId(id);
  return { name, shortName: name };
}

export function isFreeModel(id, providerID) {
  return providerID === 'opencode' || /free/i.test(String(id || ''));
}

export const UNKNOWN_MODEL = Object.freeze({
  id: 'unknown',
  providerID: '',
  variant: 'default',
  name: 'Desconocido',
  shortName: 'Desconocido',
});

/**
 * Build a ModelRef from a recorded { id, providerID, variant } object.
 * Returns null when there is no usable model id.
 */
export function makeModelRef(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!id) return null;
  const providerID = typeof raw.providerID === 'string' ? raw.providerID : '';
  const variant = typeof raw.variant === 'string' && raw.variant.trim() ? raw.variant.trim() : 'default';
  const { name, shortName } = modelDisplay(id);
  return { id, providerID, variant, name, shortName };
}

export function modelGroupKey(ref) {
  return `${(ref.providerID || '').toLowerCase()}|${(ref.id || '').toLowerCase()}|${(ref.variant || 'default').toLowerCase()}`;
}

/** Estimated USD saved by cache reads vs. paying full input price. */
export function cacheSavingsForStep(modelId, cacheReadTokens) {
  const tokens = Number(cacheReadTokens) || 0;
  if (tokens <= 0) return { amount: 0, priced: false };
  const price = pricingFor(modelId);
  if (!price || price.input <= 0) return { amount: 0, priced: false };
  const delta = Math.max(0, price.input - (price.cacheRead ?? 0));
  return { amount: (tokens / 1_000_000) * delta, priced: true };
}

const numberFormatterCache = new Map();

function numberFormatter(options) {
  const key = JSON.stringify(options);
  let fmt = numberFormatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat('es-ES', options);
    numberFormatterCache.set(key, fmt);
  }
  return fmt;
}

export function fmtDecimal(n, minDigits = 0, maxDigits = minDigits) {
  const value = Number.isFinite(Number(n)) ? Number(n) : 0;
  return numberFormatter({
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(value);
}

export function fmtInteger(n) {
  return fmtDecimal(Math.round(Number.isFinite(Number(n)) ? Number(n) : 0), 0, 0);
}

export function fmtCompact(n) {
  const value = Number.isFinite(Number(n)) ? Number(n) : 0;
  return numberFormatter({ notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function fmtPercent(fraction, digits = 1) {
  const value = Number.isFinite(Number(fraction)) ? Number(fraction) * 100 : 0;
  return `${fmtDecimal(value, 0, digits)} %`;
}

export function fmtUSD(amount, digits = 2) {
  const value = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return `$${fmtDecimal(value, digits, digits)}`;
}

export function formatDuration(ms) {
  if (ms == null || !Number.isFinite(Number(ms))) return '—';
  const value = Math.max(0, Number(ms));
  if (value < 1000) return `${Math.round(value)} ms`;
  if (value < 60_000) return `${fmtDecimal(value / 1000, 0, 1)} s`;
  return `${fmtDecimal(value / 60_000, 0, 1)} min`;
}

export const DAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const SHORT_DAY_NAMES = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

function capFirst(text) {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

/**
 * Generate 3–5 Spanish insights strictly from the computed snapshot values.
 * Only candidates supported by the data are emitted; nothing is invented.
 */
export function buildInsights({ summary, hourly, weekly, models, tools }) {
  if (!summary || !(summary.totalTokens > 0)) {
    return [
      {
        id: 'empty',
        tone: 'neutral',
        title: 'Sin actividad en este periodo',
        detail: 'No se registraron mensajes ni pasos dentro del rango seleccionado.',
        value: '',
      },
    ];
  }

  const candidates = [];

  if (summary.cacheReadTokens > 0 && summary.cacheHitRate > 0) {
    const leverage = summary.cacheLeverage;
    const timesMoreInput = 1 + leverage;
    candidates.push({
      id: 'cache',
      tone: 'positive',
      title: `El ${fmtPercent(summary.cacheHitRate, 1)} de tu entrada vino de la caché`,
      detail: `Cada token de entrada se apoyó en ${fmtDecimal(leverage, 0, 1)} leídos de caché. Sin ella habrías procesado unas ${fmtDecimal(timesMoreInput, 0, 1)}× más entrada.`,
      value: `${fmtDecimal(leverage, 0, 1)}×`,
    });
  }

  if (summary.peakHour != null && hourly?.[summary.peakHour]?.totalTokens > 0) {
    const point = hourly[summary.peakHour];
    const share = point.totalTokens / summary.totalTokens;
    candidates.push({
      id: 'peak-hour',
      tone: 'neutral',
      title: `Tu hora pico fue a las ${String(summary.peakHour).padStart(2, '0')}:00`,
      detail: `Concentró el ${fmtPercent(share, 1)} de los tokens del periodo (${fmtCompact(point.totalTokens)} tokens).`,
      value: `${String(summary.peakHour).padStart(2, '0')}:00`,
    });
  }

  if (summary.estimatedCacheSavings != null && summary.estimatedCacheSavings > 0) {
    candidates.push({
      id: 'savings',
      tone: 'positive',
      title: `La caché ahorró unos ${fmtUSD(summary.estimatedCacheSavings)} estimados`,
      detail: `Es una estimación con el precio de entrada de cada modelo. El coste registrado en el periodo fue de ${fmtUSD(summary.cost)}.`,
      value: fmtUSD(summary.estimatedCacheSavings),
    });
  }

  if (models?.length > 0 && models[0].totalTokens > 0) {
    const top = models[0];
    candidates.push({
      id: 'model',
      tone: 'neutral',
      title: `${top.name} lideró el consumo`,
      detail: `Aportó el ${fmtPercent(top.share, 1)} de los tokens con ${fmtInteger(top.steps)} pasos y un coste de ${fmtUSD(top.cost)}.`,
      value: fmtPercent(top.share, 0),
    });
  }

  if (summary.toolCalls > 0) {
    const rate = summary.toolSuccessRate;
    const tone = rate >= 0.95 ? 'positive' : rate < 0.85 ? 'warning' : 'neutral';
    candidates.push({
      id: 'tools',
      tone,
      title: `Las herramientas funcionaron el ${fmtPercent(rate, 1)} de las veces`,
      detail: `${fmtInteger(summary.toolSucceeded)} de ${fmtInteger(summary.toolSucceeded + summary.toolFailed)} llamadas terminaron sin error en el periodo.`,
      value: fmtPercent(rate, 1),
    });
  }

  if (summary.medianFirstTokenMs != null) {
    const ms = summary.medianFirstTokenMs;
    const tone = ms <= 500 ? 'positive' : ms > 1500 ? 'warning' : 'neutral';
    const tail =
      summary.medianOutputSpeed != null
        ? ` y la velocidad mediana de salida de ${fmtDecimal(summary.medianOutputSpeed, 0, 1)} tokens/s`
        : '';
    candidates.push({
      id: 'latency',
      tone,
      title: `Primer token en ${fmtInteger(ms)} ms (mediana)`,
      detail: `La mediana por paso fue de ${formatDuration(summary.medianStepDurationMs)}${tail}.`,
      value: `${fmtInteger(ms)} ms`,
    });
  }

  if (summary.reasoningTokens + summary.outputTokens > 0) {
    candidates.push({
      id: 'reasoning',
      tone: 'neutral',
      title: `El razonamiento fue el ${fmtPercent(summary.reasoningShare, 1)} de la salida`,
      detail: `Se generaron ${fmtCompact(summary.reasoningTokens)} tokens de razonamiento frente a ${fmtCompact(summary.outputTokens)} de respuesta visible.`,
      value: fmtPercent(summary.reasoningShare, 0),
    });
  }

  if (summary.peakWeekday != null && weekly?.[summary.peakWeekday]?.totalTokens > 0) {
    const day = weekly[summary.peakWeekday];
    const share = day.totalTokens / summary.totalTokens;
    const name = DAY_NAMES[summary.peakWeekday] ?? '';
    candidates.push({
      id: 'peak-day',
      tone: 'neutral',
      title: `El ${name} fue tu día más intenso`,
      detail: `Sumó ${fmtCompact(day.totalTokens)} tokens, el ${fmtPercent(share, 1)} del total del periodo.`,
      value: capFirst(SHORT_DAY_NAMES[summary.peakWeekday] ?? ''),
    });
  }

  if (summary.sessions > 0) {
    candidates.push({
      id: 'session-size',
      tone: 'neutral',
      title: `Cada sesión movió de media ${fmtCompact(summary.avgSessionTokens)} tokens`,
      detail: `Se registraron ${fmtInteger(summary.sessions)} sesiones principales y ${fmtInteger(summary.subagentSessions)} subagentes; la mayor alcanzó ${fmtCompact(summary.maxSessionTokens)} tokens.`,
      value: fmtCompact(summary.avgSessionTokens),
    });
  }

  if (summary.prompts > 0 && summary.tokensPerPrompt > 0) {
    candidates.push({
      id: 'tokens-per-prompt',
      tone: 'neutral',
      title: `Cada prompt movió ${fmtCompact(summary.tokensPerPrompt)} tokens`,
      detail: `${fmtInteger(summary.prompts)} mensajes de usuario impulsaron ${fmtInteger(summary.steps)} pasos y ${fmtInteger(summary.toolCalls)} llamadas a herramientas.`,
      value: fmtCompact(summary.tokensPerPrompt),
    });
  }

  // Stable priority: the first five supported candidates become the insight set.
  return candidates.slice(0, 5);
}
