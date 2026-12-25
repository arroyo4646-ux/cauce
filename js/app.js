// Cauce — interactive design proof application.

import {
  fmtInt,
  fmtDec,
  fmtPct,
  fmtTokens,
  fmtMoney,
  fmtMs,
  fmtDuration,
  fmtSpeed,
  fmtLeverage,
  fmtSignedPct,
  fmtBusy,
  fmtRelative,
  fmtTime,
  fmtDayMonth,
  fmtDateLong,
  fmtDateTime,
  fmtDateTimeLong,
  fmtMonthName,
  fmtRangeSpan,
  fmtCount,
  finishLabel,
  statusLabel,
  providerCaption,
  deltaTone,
  weekdayIndex,
  dateKey,
  monthKey,
  dayOfMonth,
  daysInMonth,
  daysBetweenKeys,
  WEEKDAYS_SHORT,
  clamp,
  esc,
} from './format.js';
import {
  loadSnapshot,
  loadSessionDetail,
  loadSystem,
  cachedDetail,
  pingBridge,
  probeSameOriginBridge,
  normalizeBaseUrl,
  TZ,
} from './data.js';
import {
  fmtBytes,
  fmtSpeedMHz,
  fmtUptime,
  fmtUptimeCompact,
  serviceState,
  interfaceState,
  sortServices,
  topProcesses,
  usageTone,
} from './system.js';
import {
  motion,
  createFlowRibbon,
  createCauce,
  createTideClock,
  createSessionPulse,
  heatColor,
} from './charts.js';
import { icon, modelOrb } from './icons.js';

/* ============================================================
   DOM references
   ============================================================ */

const htmlEl = document.documentElement;
const deviceScreen = document.getElementById('deviceScreen');
const screensEl = document.getElementById('screens');
const tabbarEl = document.getElementById('tabbar');
const stageEl = document.getElementById('stage');

const screenEls = {
  inicio: document.querySelector('.screen[data-screen="inicio"]'),
  ahora: document.querySelector('.screen[data-screen="ahora"]'),
  sesiones: document.querySelector('.screen[data-screen="sesiones"]'),
  analisis: document.querySelector('.screen[data-screen="analisis"]'),
  sistema: document.querySelector('.screen[data-screen="sistema"]'),
  ajustes: document.querySelector('.screen[data-screen="ajustes"]'),
  sesion: document.querySelector('.screen[data-screen="sesion"]'),
};

const charts = { ribbon: null, cauce: null, tide: null, pulse: null };

/* ============================================================
   State & preferences
   ============================================================ */

const params = new URLSearchParams(location.search);

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

function clampGoal(n) {
  const num = Math.round(Number(n) / 100) * 100;
  return clamp(Number.isFinite(num) ? num : 600, 100, 3000);
}

const RANGES = ['today', '7d', '30d', 'all'];
const RANGE_LABELS = { today: 'Hoy', '7d': '7 días', '30d': '30 días', all: 'Todo' };
const TABS = ['ahora', 'sesiones', 'analisis', 'sistema', 'ajustes'];
const ALL_SCREENS = ['inicio', 'ahora', 'sesiones', 'analisis', 'sistema', 'ajustes', 'sesion'];
const ANIMATION_CLASSES = [
  'animate-fade-in',
  'animate-fade-out',
  'animate-push-in',
  'animate-push-out',
  'animate-pop-in',
  'animate-pop-out',
];
const DEMO_REF_OFFSET = 90000;
const MINI_RIBBON_SVG = `
  <svg class="empty-ribbon" viewBox="0 0 200 64" fill="none" aria-hidden="true" focusable="false">
    <path d="M4 34c24-22 48-22 72 0s48 22 72 0 32-16 46-12" stroke="var(--teal)" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>
    <path d="M6 46c22-16 44-16 66 0s44 16 66 0 42-12 56-8" stroke="var(--aqua)" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
    <path d="M10 54c20-9 40-9 60 0s40 9 60 0 40-6 58-2" stroke="var(--coral)" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="150" cy="27" r="4.6" fill="var(--coral)"/>
    <circle cx="150" cy="27" r="10" fill="var(--coral)" fill-opacity=".16"/>
  </svg>`;

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const storedMotion = readStorage('cauce.motion');
const paramMotion = params.get('motion');

const storedRefresh = readStorage('cauce.refresh');
const storedGoal = readStorage('cauce.goal');
const paramGoal = params.get('goal');

const state = {
  screen: null,
  theme: params.get('theme') === 'light' ? 'light' : params.get('theme') === 'dark' ? 'dark' : readStorage('cauce.theme') === 'light' ? 'light' : 'dark',
  motionPref: paramMotion === 'off' ? 'off' : paramMotion === 'on' ? 'on' : storedMotion === 'on' || storedMotion === 'off' ? storedMotion : null,
  haptics: readStorage('cauce.haptics') !== '0',
  goal: paramGoal ? clampGoal(paramGoal) : storedGoal != null ? clampGoal(storedGoal) : 600,
  refreshEvery: storedRefresh != null && [5, 15, 30, 0].includes(Number(storedRefresh)) ? Number(storedRefresh) : 15,
  mode: 'demo',
  baseUrl: null,
  token: null,
  latencyMs: null,
  health: null,
  liveOk: false,
  bridgeDetected: false,
  analisisRange: RANGES.includes(params.get('range')) ? params.get('range') : '7d',
  analisisScrollHold: null,
  sessions: { query: '', type: 'all', model: null },
  detail: { id: null, origin: 'ahora', originScroll: 0, detail: null, loading: false, error: null, modeKey: null },
  ahoraRefreshing: false,
  ahoraDemoStamp: null,
  sistemaRefreshing: false,
  sistemaDemoStamp: null,
  settingsBusy: null,
  settingsNote: null,
  sheet: { open: false, context: 'onboarding', busy: false },
  dialogOpen: false,
  userChangedMode: false,
};

const dataState = {
  ahora: { modeKey: null, snapshot: null, loading: false, error: null, rendered: false },
  sesiones: { modeKey: null, snapshot: null, loading: false, error: null, rendered: false },
  sistema: { modeKey: null, snapshot: null, loading: false, error: null, rendered: false, updatedAt: null },
  analisis: {
    modeKey: null,
    range: state.analisisRange,
    snapshot: null,
    monthly: null,
    loading: false,
    error: null,
    rendered: false,
    fromValues: null,
    sweepAfter: false,
  },
};

let analisisReqToken = 0;
let sistemaReqToken = 0;
let screenTimer = null;
let autoRefreshTimer = null;
let sheetTrigger = null;
let dialogTrigger = null;
let overlayInertApplied = false;
let booted = false;

/* ============================================================
   Small helpers
   ============================================================ */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function currentModeKey() {
  return state.mode === 'live' ? `live|${state.baseUrl || ''}` : 'demo';
}

function isLight() {
  return state.theme === 'light';
}

function haptic(ms = 4) {
  if (!state.haptics) return;
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch {
    /* haptics unavailable */
  }
}

function refNow(snapshot) {
  if (state.mode === 'demo') return (snapshot?.generatedAt || Date.now()) + DEMO_REF_OFFSET;
  return Date.now();
}

function tzOf(snapshot) {
  return snapshot?.range?.timezone || TZ;
}

function safeQuery(sel, root = document) {
  try {
    return root.querySelector(sel);
  } catch {
    return null;
  }
}

function queueFocus(sel, delayMs = 0) {
  const run = () => {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (el && typeof el.focus === 'function') el.focus({ preventScroll: true });
  };
  setTimeout(run, Math.max(0, delayMs));
}

function sourceLabel() {
  return state.mode === 'live' ? 'En vivo' : 'Datos de ejemplo';
}

function hourlyTotals24(snapshot) {
  const map = new Map((snapshot?.hourly || []).map((h) => [Number(h.hour), Number(h.totalTokens) || 0]));
  return Array.from({ length: 24 }, (_, i) => map.get(i) || 0);
}

function errorPanelHTML({ title, text, actions = [] }) {
  return `
    <div class="panel error-panel" role="alert">
      <span class="error-icon" aria-hidden="true">${icon('alert', 18)}</span>
      <h3 class="error-title">${esc(title)}</h3>
      <p class="error-text">${esc(text)}</p>
      <div class="error-actions">
        ${actions
          .map(
            (a) =>
              `<button class="btn-soft" type="button" data-action="${esc(a.action)}">${a.icon ? icon(a.icon, 15) : ''}${esc(a.label)}</button>`,
          )
          .join('')}
      </div>
    </div>`;
}

function screenErrorActions(screen) {
  const actions = [{ action: `retry-${screen}`, label: 'Reintentar', icon: 'refresh' }];
  if (state.mode === 'live') actions.push({ action: 'use-demo', label: 'Usar datos de ejemplo' });
  return actions;
}

const ERROR_FALLBACK = {
  ahora: 'No se pudieron cargar los datos de ejemplo. Comprueba tu conexión y vuelve a intentarlo.',
  sesiones: 'No se pudieron cargar las sesiones. Comprueba tu conexión y vuelve a intentarlo.',
  analisis: 'No se pudo cargar el análisis. Comprueba tu conexión y vuelve a intentarlo.',
  sistema: 'No se pudieron cargar los datos del sistema. Comprueba tu conexión y vuelve a intentarlo.',
  detalle: 'No se pudo cargar la sesión. Comprueba tu conexión y vuelve a intentarlo.',
  actualizar: 'No se pudieron actualizar los datos. Comprueba tu conexión y vuelve a intentarlo.',
};

function friendlyError(err, fallback) {
  const raw = err && typeof err.message === 'string' ? err.message.trim() : '';
  if (!raw) return fallback;
  const spanish = /[áéíóúüñ¿¡]|\b(no se|no hay|comprueba|inválid|sesión|datos de ejemplo|sin conexión|el servidor|la dirección|el bridge|tardó demasiado|no encontrada|sin datos|conexión|vuelve a intentarlo|demasiado|sin respuesta|sin llamadas)\b/i.test(
    raw,
  );
  return spanish ? raw : fallback;
}

function demoPillHTML() {
  if (state.mode !== 'demo') return '';
  return '<span class="demo-pill" aria-label="Datos de ejemplo"><i aria-hidden="true"></i>Datos de ejemplo</span>';
}

/* ============================================================
   Theme
   ============================================================ */

function applyTheme(theme, { persist = true } = {}) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  htmlEl.dataset.theme = state.theme;
  if (persist) writeStorage('cauce.theme', state.theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.theme === 'light' ? '#E8F1EA' : '#03161C');
  $$('.stage-toggles [data-theme-set]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.themeSet === state.theme));
  });
  $$('#ajustesContent [data-action="set-theme"]').forEach((btn) => {
    const checked = btn.dataset.theme === state.theme;
    btn.setAttribute('aria-checked', String(checked));
    btn.tabIndex = checked ? 0 : -1;
  });
  // Repaint canvases with the new palette.
  for (const key of ['ribbon', 'cauce', 'tide', 'pulse']) {
    if (charts[key]) {
      try {
        charts[key].drawStatic?.();
      } catch {
        /* ignore */
      }
    }
  }
  motion.kick();
  // Heatmap cell colours are computed in JS from the palette.
  if (dataState.analisis.rendered && dataState.analisis.snapshot && !dataState.analisis.loading) {
    renderAnalisis();
  }
}

function setTheme(theme) {
  if ((theme === 'light' ? 'light' : 'dark') === state.theme) return;
  applyTheme(theme);
  haptic(3);
}

/* ============================================================
   Motion
   ============================================================ */

function effectiveMotion() {
  // One precedence: the system's Reduce Motion always wins.
  if (motionQuery.matches) return false;
  if (state.motionPref === 'on') return true;
  if (state.motionPref === 'off') return false;
  return true;
}

function applyMotionUI({ persist = false } = {}) {
  const reduced = motionQuery.matches;
  if (reduced && state.motionPref === 'on') {
    state.motionPref = null;
    try {
      localStorage.removeItem('cauce.motion');
    } catch {
      /* ignore */
    }
  }
  const on = effectiveMotion();
  htmlEl.dataset.motion = on ? 'on' : 'off';
  if (persist) {
    if (state.motionPref) writeStorage('cauce.motion', state.motionPref);
    else {
      try {
        localStorage.removeItem('cauce.motion');
      } catch {
        /* ignore */
      }
    }
  }
  motion.setEnabled(on);
  const toggle = document.getElementById('motionToggle');
  if (toggle) {
    toggle.disabled = reduced;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.setAttribute('aria-disabled', String(reduced));
    if (reduced) toggle.setAttribute('aria-describedby', 'motionSystemNoteStage');
    else toggle.removeAttribute('aria-describedby');
  }
  const stateLabel = document.getElementById('motionState');
  if (stateLabel) stateLabel.textContent = on ? 'Sí' : 'No';
  const stageNote = document.getElementById('motionSystemNoteStage');
  if (stageNote) stageNote.hidden = !reduced;
  const setSwitch = $('#ajustesContent [data-action="toggle-motion"]');
  if (setSwitch) {
    setSwitch.disabled = reduced;
    setSwitch.setAttribute('aria-checked', String(on));
    setSwitch.setAttribute('aria-disabled', String(reduced));
    if (reduced) setSwitch.setAttribute('aria-describedby', 'motionSystemNote');
    else setSwitch.removeAttribute('aria-describedby');
  }
  const setNote = document.getElementById('motionSystemNote');
  if (setNote) setNote.hidden = !reduced;
}

function toggleMotion() {
  if (motionQuery.matches) return;
  state.motionPref = effectiveMotion() ? 'off' : 'on';
  applyMotionUI({ persist: true });
}

motionQuery.addEventListener?.('change', () => {
  applyMotionUI();
});

/* ============================================================
   Stage device scale
   ============================================================ */

function fitDevice() {
  if (window.innerWidth <= 980) {
    htmlEl.style.removeProperty('--device-scale');
    return;
  }
  const cs = getComputedStyle(stageEl);
  const padT = parseFloat(cs.paddingTop) || 0;
  const padB = parseFloat(cs.paddingBottom) || 0;
  const padL = parseFloat(cs.paddingLeft) || 0;
  const padR = parseFloat(cs.paddingRight) || 0;
  const gap = parseFloat(cs.columnGap) || 0;
  const availH = window.innerHeight - padT - padB;
  const availW = (window.innerWidth - padL - padR - gap) * 0.56 - 18;
  const scale = Math.min(1, availH / 874, availW / 402);
  htmlEl.style.setProperty('--device-scale', String(Math.max(0.5, scale)));
}

/* ============================================================
   Toasts / notes / status (settings)
   ============================================================ */

function connStatusInfo() {
  if (state.mode === 'demo') return { cls: 'is-demo', text: 'Datos de ejemplo' };
  if (state.liveOk) {
    return { cls: 'is-live', text: `En vivo${state.latencyMs ? ` · ${state.latencyMs} ms` : ''}` };
  }
  return { cls: 'is-offline', text: 'Sin conexión' };
}

function defaultSettingsNote() {
  if (state.mode === 'demo') return { tone: '', text: 'Los datos de ejemplo no necesitan conexión.' };
  if (!state.liveOk) return { tone: 'error', text: 'Sin respuesta del bridge. Se muestran los últimos datos disponibles.' };
  return { tone: '', text: `Conectado a ${state.baseUrl}.` };
}

function settingsNoteInfo() {
  return state.settingsNote || defaultSettingsNote();
}

function updateSettingsNote() {
  const el = document.getElementById('connNote');
  if (!el) return;
  const note = settingsNoteInfo();
  el.textContent = note.text;
  el.className = `set-note${note.tone ? ` ${note.tone}` : ''}`;
}

function updateConnStatus() {
  const el = document.getElementById('connStatus');
  if (!el) return;
  const info = connStatusInfo();
  el.className = `conn-status ${info.cls}`;
  el.innerHTML = `<span class="pulse-dot" aria-hidden="true"></span>${esc(info.text)}`;
}

function updateBridgeNote() {
  const note = document.getElementById('bridgeNote');
  if (!note) return;
  if (state.bridgeDetected && state.mode === 'live') note.hidden = false;
  else note.hidden = true;
}

/* ============================================================
   Screen transitions & chrome
   ============================================================ */

function screenEl(name) {
  return screenEls[name] || null;
}

function cleanupTransientScreens(exceptEl = null) {
  for (const name of ALL_SCREENS) {
    const el = screenEls[name];
    if (!el || el === exceptEl) continue;
    el.classList.remove('is-active', 'is-leaving', ...ANIMATION_CLASSES);
    el.inert = true;
    el.setAttribute('aria-hidden', 'true');
  }
}

function syncChrome() {
  const detailParent = state.detail.origin === 'sesiones' ? 'sesiones' : 'ahora';
  const tabForScreen = state.screen === 'sesion' ? detailParent : state.screen;
  const showTabs = TABS.includes(state.screen);
  deviceScreen.dataset.chrome = showTabs ? 'tabs' : 'none';
  $$('.tab', tabbarEl).forEach((tab) => {
    tab.setAttribute('aria-current', tab.dataset.tab === tabForScreen ? 'page' : 'false');
  });
  $$('.dock-btn').forEach((btn) => {
    btn.setAttribute('aria-current', btn.dataset.dock === tabForScreen ? 'page' : 'false');
  });
  const tabbarInert = !showTabs;
  tabbarEl.inert = tabbarInert;
  tabbarEl.setAttribute('aria-hidden', String(tabbarInert && !overlayInertApplied ? tabbarInert : tabbarInert));
}

function syncChartActivity() {
  const overlay = state.sheet.open || state.dialogOpen;
  const isOn = (name) => !overlay && state.screen === name;
  if (charts.ribbon) charts.ribbon.setActive(isOn('inicio'));
  if (charts.cauce) charts.cauce.setActive(isOn('ahora'));
  if (charts.tide) charts.tide.setActive(isOn('analisis'));
  if (charts.pulse) charts.pulse.setActive(isOn('sesion'));
  if (charts.ribbon && isOn('inicio') && motion.enabled) motion.kick();
}

function setActiveScreen(next, mode = 'fade', { onDone = null } = {}) {
  const nextEl = screenEls[next];
  if (!nextEl) return;
  if (screenTimer) {
    clearTimeout(screenTimer);
    screenTimer = null;
  }
  const prevName = state.screen;
  const prevEl = prevName && prevName !== next ? screenEls[prevName] : null;

  cleanupTransientScreens(nextEl);
  nextEl.classList.remove('is-leaving', ...ANIMATION_CLASSES);

  const canAnimate = effectiveMotion() && prevEl && mode !== 'none';
  if (!canAnimate) {
    nextEl.classList.add('is-active');
    nextEl.inert = false;
    nextEl.setAttribute('aria-hidden', 'false');
    state.screen = next;
    syncChrome();
    syncChartActivity();
    onDone?.();
    return;
  }

  const spec = {
    fade: ['animate-fade-in', 'animate-fade-out', 200],
    push: ['animate-push-in', 'animate-push-out', 340],
    pop: ['animate-pop-in', 'animate-pop-out', 320],
  }[mode] || ['animate-fade-in', 'animate-fade-out', 200];
  const [inCls, outCls, dur] = spec;

  nextEl.classList.add('is-active', inCls);
  nextEl.inert = false;
  nextEl.setAttribute('aria-hidden', 'false');

  prevEl.classList.remove('is-active', inCls);
  prevEl.classList.add('is-leaving', outCls);
  prevEl.inert = true;
  prevEl.setAttribute('aria-hidden', 'true');

  state.screen = next;
  syncChrome();
  syncChartActivity();

  screenTimer = setTimeout(() => {
    screenTimer = null;
    prevEl.classList.remove('is-leaving', outCls);
    nextEl.classList.remove(inCls);
    onDone?.();
  }, dur);
}

function resetScreenToTop(screen) {
  const el = screenEl(screen);
  if (!el) return;
  try {
    el.scrollTo({ top: 0, behavior: effectiveMotion() ? 'smooth' : 'auto' });
  } catch {
    el.scrollTop = 0;
  }
}

function navigateTo(next, { mode = 'fade', instant = false, onDone = null } = {}) {
  if (!ALL_SCREENS.includes(next) || next === 'sesion') return;
  const same = state.screen === next;
  if (same) {
    ensureScreenData(next);
    if (next !== 'inicio') resetScreenToTop(next);
    return;
  }
  ensureScreenData(next);
  setActiveScreen(next, instant ? 'none' : mode, { onDone });
}

function switchToTab(tab) {
  if (!TABS.includes(tab)) return;
  navigateTo(tab, { mode: 'fade' });
}

function ensureScreenData(next) {
  if (next === 'inicio') return;
  if (next === 'ajustes') {
    renderAjustes();
    return;
  }
  if (next === 'ahora') {
    ensureAhora();
    return;
  }
  if (next === 'sesiones') {
    ensureSesiones();
    return;
  }
  if (next === 'analisis') {
    ensureAnalisis();
    return;
  }
  if (next === 'sistema') {
    ensureSistema();
  }
}

/* ============================================================
   Data cache invalidation & mode switching
   ============================================================ */

function invalidateAllData({ keepAhoraSnapshot = null } = {}) {
  dataState.ahora = {
    modeKey: keepAhoraSnapshot ? currentModeKey() : null,
    snapshot: keepAhoraSnapshot,
    loading: false,
    error: null,
    rendered: false,
  };
  dataState.sesiones = { modeKey: null, snapshot: null, loading: false, error: null, rendered: false };
  dataState.sistema = { modeKey: null, snapshot: null, loading: false, error: null, rendered: false, updatedAt: null };
  dataState.analisis = {
    modeKey: null,
    range: state.analisisRange,
    snapshot: null,
    monthly: null,
    loading: false,
    error: null,
    rendered: false,
    fromValues: null,
    sweepAfter: false,
  };
  state.detail = { id: null, origin: state.detail.origin || 'ahora', originScroll: 0, detail: null, loading: false, error: null, modeKey: null };
  state.settingsNote = null;
  state.ahoraDemoStamp = null;
  state.sistemaDemoStamp = null;
  state.sistemaRefreshing = false;
  analisisReqToken += 1;
  sistemaReqToken += 1;
  state.analisisScrollHold = null;
  if (charts.tide) {
    charts.tide.destroy();
    charts.tide = null;
  }
  if (charts.pulse) {
    charts.pulse.destroy();
    charts.pulse = null;
  }
  if (charts.cauce) {
    charts.cauce.destroy();
    charts.cauce = null;
  }
}

function enterDemo({ go = true } = {}) {
  const wasMode = state.mode;
  state.mode = 'demo';
  state.liveOk = false;
  state.latencyMs = null;
  state.health = null;
  state.bridgeDetected = false;
  state.settingsNote = null;
  state.userChangedMode = true;
  updateBridgeNote();
  if (wasMode !== 'demo') invalidateAllData();
  configureAutoRefresh();
  if (go) {
    navigateTo('ahora', { mode: 'fade' });
  } else if (state.screen === 'ajustes') {
    renderAjustes();
  }
}

/* ============================================================
   AHORA
   ============================================================ */

function destroyCauce() {
  if (charts.cauce) {
    charts.cauce.destroy();
    charts.cauce = null;
  }
}

function ensureAhora() {
  const mk = currentModeKey();
  const ds = dataState.ahora;
  if (ds.modeKey !== mk) {
    destroyCauce();
    ds.modeKey = mk;
    ds.snapshot = null;
    ds.error = null;
    ds.loading = false;
    ds.rendered = false;
  }
  if (ds.rendered) {
    syncChartActivity();
    return;
  }
  if (ds.snapshot || ds.error) {
    renderAhora();
    return;
  }
  if (!ds.loading) {
    loadAhora({ force: false, silent: false, fromEnsure: true });
    return;
  }
  renderAhora();
}

async function loadAhora({ force = false, silent = false } = {}) {
  const mk = currentModeKey();
  const ds = dataState.ahora;
  ds.modeKey = mk;
  ds.loading = true;
  ds.error = null;
  if (!silent && state.screen === 'ahora') renderAhora();
  try {
    const snap = await loadSnapshot({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, range: 'today', force });
    if (dataState.ahora.modeKey !== mk) return;
    const cur = dataState.ahora;
    cur.snapshot = snap;
    cur.loading = false;
    cur.error = null;
    cur.rendered = false;
    if (state.mode === 'live') state.liveOk = true;
    if (state.screen === 'ahora') renderAhora();
  } catch (err) {
    if (dataState.ahora.modeKey !== mk) return;
    const cur = dataState.ahora;
    cur.loading = false;
    cur.error = friendlyError(err, ERROR_FALLBACK.ahora);
    cur.rendered = false;
    if (state.mode === 'live') state.liveOk = false;
    if (state.screen === 'ahora') renderAhora();
  }
}

function ahoraSkeletonHTML() {
  return `
    <header class="large-header">
      <div>
        <div class="title-row"><h2 class="large-title" id="ahoraTitle">Ahora</h2>${demoPillHTML()}</div>
        <p class="header-sub">Cargando datos…</p>
      </div>
      <div class="header-actions">
        <span class="skeleton" style="width:44px;height:44px;border-radius:50%" aria-hidden="true"></span>
      </div>
    </header>
    <div class="panel skeleton-panel" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-line tall w65"></div>
      <div class="skeleton skeleton-line w80"></div>
      <div class="skeleton skeleton-block"></div>
    </div>
    <div class="vitals-scroll" aria-hidden="true">
      ${[142, 128, 154, 122].map((w) => `<span class="skeleton" style="width:${w}px;height:86px;border-radius:24px;flex:none"></span>`).join('')}
    </div>
    <div class="panel skeleton-panel" aria-hidden="true" style="margin-top:14px">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-line w80"></div>
      <div class="skeleton skeleton-line w65"></div>
    </div>
    <div class="panel skeleton-panel" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-line w80"></div>
      <div class="skeleton skeleton-line w80"></div>
    </div>`;
}

function sessionRowHTML(s, tz) {
  const active = s.status === 'active';
  const meta = `${esc(s.project?.name || 'Sin proyecto')} · ${esc(s.model?.shortName || s.model?.name || 'Modelo')} · ${fmtTime(s.updatedAt, tz)}`;
  return `
    <button class="session-row" type="button" data-action="open-session" data-session-id="${esc(s.id)}">
      ${modelOrb(s.model, 30)}
      <span class="row-main">
        <span class="row-title">${esc(s.title || 'Sesión sin título')}</span>
        <span class="row-meta">
          ${active ? '<span class="pulse-dot" aria-hidden="true"></span>' : ''}
          <span class="row-meta-text">${active ? '<span class="sr-only">En curso. </span>' : ''}${meta}</span>
        </span>
      </span>
      <span class="row-right">
        <span class="row-tokens num">${fmtTokens(s.totalTokens)}</span>
        <span class="row-cache num">caché ${fmtPct(s.cacheHitRate)}</span>
      </span>
    </button>`;
}

function deltaPillHTML(delta, key, note = 'vs ayer') {
  if (delta == null) {
    return `<span class="delta-pill neutral"><span>—</span></span><span class="delta-note">${esc(note)}</span>`;
  }
  const tone = deltaTone(key, delta);
  const up = delta > 0;
  return `<span class="delta-pill ${tone}">${icon(up ? 'arrowUp' : 'arrowDown', 11)}<span class="num">${fmtSignedPct(delta)}</span></span><span class="delta-note">${esc(note)}</span>`;
}

function strandSegmentsHTML(model) {
  const total = Number(model.totalTokens) || 0;
  if (total <= 0) return '';
  const parts = [
    ['cacheReadTokens', 'var(--teal)'],
    ['cacheWriteTokens', 'var(--sky)'],
    ['inputTokens', 'var(--aqua)'],
    ['reasoningTokens', 'var(--amber)'],
    ['outputTokens', 'var(--coral)'],
  ];
  return parts
    .map(([key, color]) => {
      const v = Number(model[key]) || 0;
      if (v <= 0) return '';
      return `<span style="flex:${(v / total).toFixed(4)} 1 0;min-width:2px;background:${color}"></span>`;
    })
    .join('');
}

function renderAhora() {
  const ds = dataState.ahora;
  const content = document.getElementById('ahoraContent');
  const scroller = screenEls.ahora;
  const scroll = scroller?.scrollTop || 0;
  destroyCauce();

  if (!ds.snapshot) {
    if (ds.error) {
      content.innerHTML = `
        <header class="large-header">
          <div><div class="title-row"><h2 class="large-title" id="ahoraTitle">Ahora</h2>${demoPillHTML()}</div><p class="header-sub">Sin datos disponibles</p></div>
        </header>
        ${errorPanelHTML({
          title: 'No se pudieron cargar los datos',
          text: ds.error,
          actions: screenErrorActions('ahora'),
        })}`;
    } else {
      content.innerHTML = ahoraSkeletonHTML();
    }
    ds.rendered = true;
    if (scroller) scroller.scrollTop = scroll;
    syncChartActivity();
    return;
  }

  const snapshot = ds.snapshot;
  const tz = tzOf(snapshot);
  const summary = snapshot.summary;
  const ref = refNow(snapshot);
  const refreshing = state.ahoraRefreshing;
  const offline = !!ds.error && state.mode === 'live';
  const models = (snapshot.models || []).slice(0, 4);
  const recent = (snapshot.sessions || []).slice(0, 3);
  const active = (snapshot.active || [])[0] || null;
  const lastActivity = snapshot.sessions?.[0]?.updatedAt;
  const legend = [
    ['Caché', 'var(--teal)'],
    ...((summary.cacheWriteTokens || 0) > 0 ? [['Caché esc.', 'var(--sky)']] : []),
    ['Entrada', 'var(--aqua)'],
    ['Razonamiento', 'var(--amber)'],
    ['Salida', 'var(--coral)'],
  ];
  const vitals = [
    { cls: 'w-a', label: 'Caché', color: 'var(--teal)', value: fmtPct(summary.cacheHitRate), cap: 'aciertos' },
    { cls: 'w-b', label: 'TTFT', color: 'var(--sky)', value: fmtMs(summary.medianFirstTokenMs), cap: 'primer token' },
    { cls: 'w-c', label: 'Salida', color: 'var(--coral)', value: fmtSpeed(summary.medianOutputSpeed), cap: 'velocidad media' },
    { cls: 'w-d', label: 'Coste', color: 'var(--amber)', value: fmtMoney(summary.cost), cap: 'hoy' },
    { cls: 'w-e', label: 'Herramientas', color: 'var(--aqua)', value: fmtPct(summary.toolSuccessRate), cap: 'éxito' },
  ];

  let footText;
  if (state.mode === 'demo') {
    footText = state.ahoraDemoStamp
      ? 'Actualizado ahora · datos de ejemplo'
      : `Actualizado ${fmtRelative(snapshot.generatedAt, ref)} · datos de ejemplo`;
  } else if (offline) {
    footText = `Sin conexión · últimos datos de ${fmtRelative(snapshot.generatedAt, Date.now())}`;
  } else {
    const rel = fmtRelative(snapshot.generatedAt, Date.now());
    footText = `Actualizado ${rel} · en vivo${state.latencyMs ? ` · ${state.latencyMs} ms` : ''}`;
  }

  const nowPanel = active
    ? `
      <div class="panel now-panel glass">
        <div class="panel-head-row">
          <h3 class="panel-title">Ahora mismo</h3>
          <span class="pulse-label"><span class="pulse-dot" aria-hidden="true"></span>En curso${state.mode === 'demo' ? ' · ejemplo' : ''}<span class="now-relative"> · ${fmtRelative(active.updatedAt, ref)}</span></span>
        </div>
        <button class="now-session" type="button" data-action="open-session" data-session-id="${esc(active.id)}">
          ${modelOrb(active.model, 36)}
          <span class="now-info">
            <span class="now-title">${esc(active.title || 'Sesión sin título')}</span>
            <span class="now-meta">${esc(active.project?.name || 'Sin proyecto')} · ${esc(active.model?.shortName || active.model?.name || 'Modelo')}</span>
          </span>
          <span class="now-right">
            <span class="now-tokens num">${fmtTokens(active.totalTokens)}</span>
            <span class="now-tokens-label">tokens</span>
          </span>
        </button>
        <div class="current-bar" aria-hidden="true"><span class="current-bar-fill"></span></div>
      </div>`
    : `
      <div class="panel now-panel glass">
        <div class="panel-head-row">
          <h3 class="panel-title">Ahora mismo</h3>
        </div>
        <div class="calm-state">
          ${MINI_RIBBON_SVG}
          <span class="calm-title">Marea en calma</span>
          <p class="calm-text">Sin sesiones activas. ${lastActivity ? `Última actividad ${fmtRelative(lastActivity, ref)}.` : 'Todavía no hay actividad registrada.'}</p>
        </div>
      </div>`;

  const currentsPanel = models.length
    ? `
      <div class="panel glass">
        <div class="panel-head-row">
          <h3 class="panel-title">Corrientes</h3>
          <span class="panel-caption">Modelos con más flujo</span>
        </div>
        ${models
          .map(
            (m, i) => `
          <div class="strand-row">
            <div class="strand-head">
              ${modelOrb(m, 26)}
              <div class="strand-name-wrap"><span class="strand-name">${esc(m.name)}</span></div>
              <span class="strand-share num">${fmtPct(m.share)}</span>
            </div>
            <div class="strand-bar animate" style="--i:${i}" aria-hidden="true">${strandSegmentsHTML(m)}</div>
            <div class="strand-cap num">${fmtTokens(m.totalTokens)} tokens · coste ${fmtMoney(m.cost)}</div>
          </div>`,
          )
          .join('')}
      </div>`
    : '';

  const recentPanel = recent.length
    ? `
      <div class="section-head">
        <h3 class="section-title">Últimas sesiones</h3>
        <button class="text-btn" type="button" data-action="go-sessions">Ver todas ${icon('chevronRight', 14)}</button>
      </div>
      <div class="panel list-panel glass">
        ${recent.map((s) => sessionRowHTML(s, tz)).join('')}
      </div>`
    : '';

  content.innerHTML = `
    <header class="large-header">
      <div>
        <div class="title-row"><h2 class="large-title" id="ahoraTitle">Ahora</h2>${demoPillHTML()}</div>
        <p class="header-sub">${esc(fmtDateLong(snapshot.generatedAt, tz))}</p>
      </div>
      <div class="header-actions">
        <button class="icon-btn${refreshing ? ' is-spinning' : ''}" type="button" data-action="refresh-ahora" aria-label="${refreshing ? 'Actualizando datos' : 'Actualizar datos'}" ${refreshing ? 'disabled aria-busy="true"' : ''}>
          ${icon('refresh', 19)}
        </button>
      </div>
    </header>
    ${
      offline
        ? `<div class="offline-strip" role="status"><span class="offline-dot" aria-hidden="true"></span><span>Sin conexión · últimos datos disponibles</span><button class="btn-soft" type="button" data-action="retry-ahora">Reintentar</button></div>`
        : ''
    }
    <div class="panel cauce-panel glass">
      <p class="panel-caption">Hoy · flujo por hora</p>
      <div class="cauce-hero">
        <div class="cauce-total-block">
          <span class="cauce-total num">${fmtTokens(summary.totalTokens)}</span>
          <span class="cauce-label">tokens hoy</span>
        </div>
        <div class="cauce-delta-block">
          ${deltaPillHTML(snapshot.deltas?.totalTokens, 'totalTokens', 'vs ayer')}
        </div>
      </div>
      <div class="legend" aria-label="Capas de El Cauce">
        ${legend.map(([label, color]) => `<span class="legend-item"><i class="legend-dot" style="background:${color}"></i>${label}</span>`).join('')}
      </div>
      <div class="cauce-plot">
        <canvas id="cauceCanvas" class="cauce-canvas" tabindex="0" role="img" aria-roledescription="gráfico interactivo" aria-label="El Cauce: gráfico de flujo por hora"></canvas>
        <div class="chart-callout" id="cauceCallout" role="status" aria-live="polite" aria-atomic="true"></div>
      </div>
    </div>

    <div class="vitals-head">
      <h3 class="section-title">Signos vitales</h3>
    </div>
    <div class="vitals-scroll" role="list" aria-label="Signos vitales de hoy">
      ${vitals
        .map(
          (v) => `
        <div class="vital ${v.cls}" role="listitem">
          <span class="vital-label"><i style="background:${v.color}"></i>${esc(v.label)}</span>
          <span class="vital-value num">${esc(v.value)}</span>
          <span class="vital-cap">${esc(v.cap)}</span>
        </div>`,
        )
        .join('')}
    </div>

    ${nowPanel}
    ${currentsPanel}
    ${recentPanel}
    <p class="data-foot">${esc(footText)}</p>`;

  ds.rendered = true;

  // Charts
  const cauceCanvas = document.getElementById('cauceCanvas');
  if (cauceCanvas) {
    charts.cauce = createCauce(cauceCanvas, {
      calloutEl: document.getElementById('cauceCallout'),
      onTick: () => haptic(4),
    });
    charts.cauce.setData(snapshot);
  }

  if (scroller) scroller.scrollTop = scroll;
  syncChartActivity();
}

function patchRefreshButton(spinning) {
  const btn = $('[data-action="refresh-ahora"]');
  if (!btn) return;
  btn.classList.toggle('is-spinning', spinning);
  btn.disabled = spinning;
  btn.setAttribute('aria-label', spinning ? 'Actualizando datos' : 'Actualizar datos');
  if (spinning) btn.setAttribute('aria-busy', 'true');
  else btn.removeAttribute('aria-busy');
}

async function refreshAhora() {
  if (state.ahoraRefreshing) return;
  const ds = dataState.ahora;
  if (state.mode === 'demo') {
    if (!ds.snapshot) {
      await loadAhora({ force: true });
      return;
    }
    state.ahoraRefreshing = true;
    patchRefreshButton(true);
    haptic(3);
    await delay(420);
    state.ahoraRefreshing = false;
    state.ahoraDemoStamp = Date.now();
    if (state.screen === 'ahora') renderAhora();
    return;
  }
  state.ahoraRefreshing = true;
  patchRefreshButton(true);
  const mk = currentModeKey();
  try {
    const snap = await loadSnapshot({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, range: 'today', force: true });
    if (currentModeKey() !== mk) return;
    ds.snapshot = snap;
    ds.error = null;
    ds.loading = false;
    ds.rendered = false;
    state.liveOk = true;
  } catch (err) {
    if (currentModeKey() !== mk) return;
    ds.error = friendlyError(err, ERROR_FALLBACK.actualizar);
    state.liveOk = false;
  }
  state.ahoraRefreshing = false;
  if (state.screen === 'ahora') renderAhora();
}

/* ============================================================
   SESIONES
   ============================================================ */

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function ensureSesiones() {
  const mk = currentModeKey();
  const ds = dataState.sesiones;
  if (ds.modeKey !== mk) {
    ds.modeKey = mk;
    ds.snapshot = null;
    ds.error = null;
    ds.loading = false;
    ds.rendered = false;
  }
  if (ds.rendered) return;
  if (ds.snapshot || ds.error) {
    renderSesiones();
    return;
  }
  if (!ds.loading) {
    loadSesiones({ force: false });
    return;
  }
  renderSesiones();
}

async function loadSesiones({ force = false } = {}) {
  const mk = currentModeKey();
  const ds = dataState.sesiones;
  ds.modeKey = mk;
  ds.loading = true;
  ds.error = null;
  if (state.screen === 'sesiones') renderSesiones();
  try {
    const snap = await loadSnapshot({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, range: 'all', force });
    if (dataState.sesiones.modeKey !== mk) return;
    const cur = dataState.sesiones;
    cur.snapshot = snap;
    cur.loading = false;
    cur.error = null;
    cur.rendered = false;
    if (state.mode === 'live') state.liveOk = true;
    if (state.screen === 'sesiones') renderSesiones();
  } catch (err) {
    if (dataState.sesiones.modeKey !== mk) return;
    const cur = dataState.sesiones;
    cur.loading = false;
    cur.error = friendlyError(err, ERROR_FALLBACK.sesiones);
    cur.rendered = false;
    if (state.mode === 'live') state.liveOk = false;
    if (state.screen === 'sesiones') renderSesiones();
  }
}

function sesionesSkeletonHTML() {
  return `
    <header class="large-header">
      <div><div class="title-row"><h2 class="large-title" id="sesionesTitle">Sesiones</h2>${demoPillHTML()}</div><p class="header-sub">Cargando sesiones…</p></div>
    </header>
    <div class="skeleton" style="height:52px;border-radius:18px;margin-bottom:10px" aria-hidden="true"></div>
    <div class="skeleton" style="height:44px;border-radius:999px;width:78%;margin-bottom:14px" aria-hidden="true"></div>
    <div class="panel skeleton-panel" aria-hidden="true">
      ${Array.from({ length: 4 }, () => `<div class="skeleton skeleton-line w80" style="height:42px;margin-bottom:8px"></div>`).join('')}
    </div>`;
}

function filteredSessions(snapshot) {
  const { query, type, model } = state.sessions;
  const q = normalizeText(query);
  return (snapshot.sessions || []).filter((s) => {
    if (type === 'main' && s.isSubagent) return false;
    if (type === 'sub' && !s.isSubagent) return false;
    if (model && s.model?.id !== model) return false;
    if (q) {
      const hay = normalizeText(`${s.title} ${s.model?.name || ''} ${s.model?.shortName || ''} ${s.project?.name || ''}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function groupSessions(sessions, snapshot) {
  const tz = tzOf(snapshot);
  const todayKey = dateKey(snapshot.generatedAt, tz);
  const buckets = { hoy: [], ayer: [], semana: [], anteriores: [] };
  for (const s of sessions) {
    const diff = daysBetweenKeys(dateKey(s.updatedAt, tz), todayKey);
    if (diff <= 0) buckets.hoy.push(s);
    else if (diff === 1) buckets.ayer.push(s);
    else if (diff <= 6) buckets.semana.push(s);
    else buckets.anteriores.push(s);
  }
  return [
    { key: 'hoy', label: 'Hoy', items: buckets.hoy },
    { key: 'ayer', label: 'Ayer', items: buckets.ayer },
    { key: 'semana', label: 'Esta semana', items: buckets.semana },
    { key: 'anteriores', label: 'Anteriores', items: buckets.anteriores },
  ].filter((g) => g.items.length > 0);
}

function sessionsListHTML(snapshot) {
  const tz = tzOf(snapshot);
  const sessions = filteredSessions(snapshot);
  if (!sessions.length) {
    return `
      <div class="panel empty-state glass">
        ${MINI_RIBBON_SVG}
        <h3 class="empty-title">Ninguna sesión coincide</h3>
        <p class="empty-text">Prueba con otro término o quita algún filtro para volver a ver todas las sesiones.</p>
        <button class="btn-secondary" type="button" data-action="clear-filters">Limpiar filtros</button>
      </div>`;
  }
  const groups = groupSessions(sessions, snapshot);
  return `
    <div class="groups">
      ${groups
        .map(
          (g) => `
        <div class="group-head">
          <h3 class="group-title">${g.label}</h3>
          <span class="group-count">${fmtCount(g.items.length, 'sesión', 'sesiones')}</span>
        </div>
        <div class="panel list-panel glass">
          ${g.items.map((s) => sessionRowHTML(s, tz)).join('')}
        </div>`,
        )
        .join('')}
    </div>`;
}

function sessionsChipsHTML(snapshot) {
  const typeDefs = [
    ['all', 'Todas'],
    ['main', 'Principales'],
    ['sub', 'Subagentes'],
  ];
  const models = snapshot.models || [];
  return `
    <div class="chip-row" role="group" aria-label="Tipo de sesión">
      ${typeDefs
        .map(
          ([value, label]) =>
            `<button class="chip" type="button" data-action="filter-type" data-value="${value}" aria-pressed="${state.sessions.type === value}">${label}</button>`,
        )
        .join('')}
    </div>
    <div class="chip-row" role="group" aria-label="Filtrar por modelo">
      ${models
        .map(
          (m) =>
            `<button class="chip" type="button" data-action="filter-model" data-value="${esc(m.id)}" aria-pressed="${state.sessions.model === m.id}" title="${esc(m.name)}">${esc(m.shortName || m.name)}</button>`,
        )
        .join('')}
    </div>`;
}

function sessionResultsText(snapshot) {
  const n = filteredSessions(snapshot).length;
  if (n === 0) return 'Ninguna sesión coincide';
  return n === 1 ? '1 sesión coincide' : `${fmtInt(n)} sesiones coinciden`;
}

function renderSesiones() {
  const ds = dataState.sesiones;
  const content = document.getElementById('sesionesContent');
  const scroller = screenEls.sesiones;
  const scroll = scroller?.scrollTop || 0;

  if (!ds.snapshot) {
    if (ds.error) {
      content.innerHTML = `
        <header class="large-header">
          <div><div class="title-row"><h2 class="large-title" id="sesionesTitle">Sesiones</h2>${demoPillHTML()}</div><p class="header-sub">Sin datos disponibles</p></div>
        </header>
        ${errorPanelHTML({ title: 'No se pudieron cargar las sesiones', text: ds.error, actions: screenErrorActions('sesiones') })}`;
    } else {
      content.innerHTML = sesionesSkeletonHTML();
    }
    ds.rendered = true;
    if (scroller) scroller.scrollTop = scroll;
    return;
  }

  const snapshot = ds.snapshot;
  const tz = tzOf(snapshot);
  const count = (snapshot.sessions || []).length || snapshot.sessionTotal || 0;
  const spanDays = Math.max(1, Math.round(((snapshot.range?.to || 0) - (snapshot.range?.from || 0)) / 86400000));
  const total = snapshot.sessionTotal ?? count;
  const caption = `${fmtCount(total, 'sesión', 'sesiones')} · ${fmtCount(spanDays, 'día', 'días')}`;

  content.innerHTML = `
    <header class="large-header">
      <div>
        <div class="title-row"><h2 class="large-title" id="sesionesTitle">Sesiones</h2>${demoPillHTML()}</div>
        <p class="header-sub">${esc(caption)}</p>
      </div>
    </header>
    <div class="sessions-tools" id="sessionsTools">
      <div class="search-wrap">
        <span class="search-icon" aria-hidden="true">${icon('search', 18)}</span>
        <label class="sr-only" for="sessionsSearch">Buscar sesiones por título, modelo o proyecto</label>
        <input class="search-field" id="sessionsSearch" type="search" inputmode="search" autocomplete="off" spellcheck="false" placeholder="Título, modelo o proyecto" value="${esc(state.sessions.query)}" enterkeyhint="search">
        <button class="search-clear" type="button" data-action="clear-search" aria-label="Borrar búsqueda" ${state.sessions.query ? '' : 'hidden'}>${icon('close', 15)}</button>
      </div>
      ${sessionsChipsHTML(snapshot)}
    </div>
    <div id="sessionsList">${sessionsListHTML(snapshot)}</div>
    <p class="sr-only" id="sessionsLive" role="status" aria-live="polite">${esc(sessionResultsText(snapshot))}</p>
    <p class="data-foot">${state.mode === 'live' ? 'En vivo · todas las sesiones del bridge' : 'Datos de ejemplo · todas las sesiones del periodo'}</p>`;

  ds.rendered = true;
  if (scroller) scroller.scrollTop = scroll;
}

function renderSessionsListOnly() {
  const ds = dataState.sesiones;
  if (!ds.snapshot) return;
  const list = document.getElementById('sessionsList');
  if (list) list.innerHTML = sessionsListHTML(ds.snapshot);
  const clearBtn = $('[data-action="clear-search"]');
  if (clearBtn) clearBtn.hidden = !state.sessions.query;
  const live = document.getElementById('sessionsLive');
  if (live) live.textContent = sessionResultsText(ds.snapshot);
}

function syncSessionChips() {
  $$('#sesionesContent [data-action="filter-type"]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.value === state.sessions.type));
  });
  $$('#sesionesContent [data-action="filter-model"]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.value === state.sessions.model));
  });
}

function clearSessionFilters() {
  state.sessions = { query: '', type: 'all', model: null };
  const input = document.getElementById('sessionsSearch');
  if (input) input.value = '';
  syncSessionChips();
  renderSessionsListOnly();
}

/* ============================================================
   SESIÓN (detail)
   ============================================================ */

function renderDetailSkeleton() {
  return `
    <div class="panel skeleton-panel glass" aria-hidden="true" style="margin-top:8px">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-line tall w80"></div>
      <div class="skeleton skeleton-line w65"></div>
      <div class="skeleton skeleton-block" style="height:84px"></div>
    </div>
    <div class="panel skeleton-panel glass" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-block" style="height:120px"></div>
    </div>
    <div class="panel skeleton-panel glass" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-block" style="height:150px"></div>
    </div>`;
}

function detailStatusPill(session) {
  const status = session.status || 'completed';
  const label = statusLabel(status);
  return `<span class="status-pill ${esc(status)}">${status === 'active' ? '<span class="pulse-dot" aria-hidden="true"></span>' : ''}${esc(label)}</span>`;
}

function detailStackLayers(session) {
  const total = Number(session.totalTokens) || 0;
  const defs = [
    ['cacheReadTokens', 'Caché', 'var(--teal)', 'var(--teal)'],
    ['cacheWriteTokens', 'Caché escritura', 'var(--sky)', 'var(--sky)'],
    ['inputTokens', 'Entrada', 'var(--aqua)', 'var(--aqua)'],
    ['reasoningTokens', 'Razonamiento', 'var(--amber)', 'var(--amber)'],
    ['outputTokens', 'Salida', 'var(--coral)', 'var(--coral)'],
  ];
  const denom = total > 0 ? total : defs.reduce((sum, [key]) => sum + (Number(session[key]) || 0), 0) || 1;
  const rows = [];
  let bar = '';
  for (const [key, label, color, dot] of defs) {
    const v = Number(session[key]) || 0;
    if (v <= 0 && key === 'cacheWriteTokens') continue;
    const share = v / denom;
    if (v > 0) bar += `<span style="flex:${share.toFixed(5)} 1 0;min-width:3px;background:${color}"></span>`;
    rows.push({ label, color: dot, value: v, share });
  }
  return { bar, rows };
}

function renderDetail() {
  const body = document.getElementById('detalleContent');
  const scroller = screenEls.sesion;
  const scroll = scroller?.scrollTop || 0;
  if (charts.pulse) {
    charts.pulse.destroy();
    charts.pulse = null;
  }

  const { detail, loading, error } = state.detail;
  if (!detail) {
    if (error) {
      body.innerHTML = `
        <div style="padding:0 16px">
          ${errorPanelHTML({
            title: 'No se pudo cargar la sesión',
            text: error,
            actions: [
              { action: 'retry-detail', label: 'Reintentar', icon: 'refresh' },
              { action: 'detail-back', label: 'Volver', icon: 'chevronLeft' },
            ],
          })}
        </div>`;
    } else {
      body.innerHTML = renderDetailSkeleton();
    }
    syncChartActivity();
    if (scroller) scroller.scrollTop = scroll;
    return;
  }

  const session = detail.session;
  const steps = Array.isArray(detail.steps) ? detail.steps : [];
  const tools = Array.isArray(detail.tools) ? detail.tools : [];
  const tz = TZ;
  const status = session.status || 'completed';
  const model = session.model || {};
  const startDay = dateKey(session.startedAt, tz);
  const endDay = dateKey(session.updatedAt, tz);
  const dateText =
    startDay === endDay
      ? `${fmtDayMonth(session.startedAt, tz)} · ${fmtTime(session.startedAt, tz)}–${fmtTime(session.updatedAt, tz)}`
      : `${fmtDayMonth(session.startedAt, tz)} ${fmtTime(session.startedAt, tz)} – ${fmtDayMonth(session.updatedAt, tz)} ${fmtTime(session.updatedAt, tz)}`;
  const stack = detailStackLayers(session);
  const successDenom = (session.toolSucceeded || 0) + (session.toolFailed || 0);
  const toolSuccess = session.toolCalls > 0 ? (successDenom > 0 ? session.toolSucceeded / successDenom : 0) : null;

  const compositionRows = stack.rows
    .map(
      (r) => `
      <div class="comp-row">
        <span class="comp-dot" style="background:${r.color}" aria-hidden="true"></span>
        <span class="comp-name">${esc(r.label)}</span>
        <span class="comp-tokens num">${fmtTokens(r.value)}</span>
        <span class="comp-pct num">${fmtPct(r.share)}</span>
      </div>`,
    )
    .join('');

  const toolRows = tools.length
    ? tools
        .map((t) => {
          const failShare = t.calls > 0 ? (t.failed || 0) / t.calls : 0;
          const okWidth = Math.max(0, (t.share || 0) * (1 - failShare) * 100);
          const koWidth = Math.max(0, (t.share || 0) * failShare * 100);
          return `
          <div class="tool-row">
            <div class="tool-head">
              <span class="tool-name">${esc(t.name)}</span>
              <span class="tool-pct num">${fmtPct(t.successRate)}</span>
            </div>
            <div class="tool-meta num">${fmtInt(t.calls)} ${t.calls === 1 ? 'llamada' : 'llamadas'} · media ${fmtDuration(t.avgDurationMs)}${t.failed > 0 ? ` · <span class="fail-note">${fmtInt(t.failed)} ${t.failed === 1 ? 'fallo' : 'fallos'}</span>` : ''}</div>
            <div class="tool-bar" aria-hidden="true">
              <span class="ok" style="width:${okWidth.toFixed(2)}%"></span>
              ${koWidth > 0 ? `<span class="ko" style="width:${koWidth.toFixed(2)}%"></span>` : ''}
            </div>
          </div>`;
        })
        .join('')
    : '<p class="panel-caption">Esta sesión no registró llamadas a herramientas.</p>';

  const chronRows = steps.length
    ? steps
        .map((step, i) => {
          const names = Array.isArray(step.toolNames) ? step.toolNames : [];
          const finish = finishLabel(step.finish);
          return `
          <div class="chron-row">
            <div class="chron-main">
              <div class="chron-top">
                <span class="chron-paso">Paso ${i + 1}</span>
                <span class="num">${fmtTime(step.at, tz)}</span>
                <span>·</span>
                <span class="chron-finish${step.finish === 'error' ? ' error' : ''}">${esc(finish)}</span>
              </div>
              ${
                names.length
                  ? `<div class="chron-chips">${names.map((n) => `<span class="mini-chip">${esc(n)}</span>`).join('')}</div>`
                  : ''
              }
            </div>
            <div class="chron-right">
              <span class="chron-tokens num">${fmtTokens(step.totalTokens)}</span>
              <span class="chron-unit">tokens</span>
            </div>
          </div>`;
        })
        .join('')
    : '<p class="panel-caption">Sin pasos registrados.</p>';

  body.innerHTML = `
    <div class="panel detail-hero-panel glass">
      <div class="detail-top">
        ${modelOrb(model, 40)}
        <div class="detail-model-wrap">
          <span class="detail-model">${esc(model.name || 'Modelo desconocido')}</span>
          <span class="detail-agent">${esc(model.providerID || 'OpenCode')}${session.agent ? ` · agente ${esc(session.agent)}` : ''}</span>
        </div>
        ${detailStatusPill(session)}
      </div>
      <h3 class="detail-title">${esc(session.title || 'Sesión sin título')}</h3>
      <div class="detail-meta-row">
        <p class="detail-meta">${esc(session.project?.name || 'Sin proyecto')} · ${esc(dateText)}</p>
        ${demoPillHTML()}
      </div>
      <div class="detail-figures">
        <div>
          <span class="detail-total num">${fmtTokens(session.totalTokens)}</span>
          <span class="detail-figure-label">tokens totales</span>
        </div>
        <div class="figure-pills">
          <span class="figure-pill num">coste <strong>${fmtMoney(session.cost)}</strong></span>
          <span class="figure-pill num">caché <strong>${fmtPct(session.cacheHitRate)}</strong></span>
        </div>
      </div>
    </div>

    <div class="panel glass">
      <div class="panel-head-row">
        <h3 class="panel-title">Composición</h3>
        <span class="panel-caption num">${fmtTokens(session.totalTokens)} tokens</span>
      </div>
      <div class="stack-bar" role="img" aria-label="Composición de tokens: ${stack.rows.map((r) => `${r.label} ${fmtPct(r.share)}`).join(', ')}">${stack.bar}</div>
      <div class="comp-rows">${compositionRows}</div>
    </div>

    <div class="panel glass">
      <div class="panel-head-row">
        <h3 class="panel-title">Pulso de la sesión</h3>
        <span class="panel-caption num">${fmtCount(steps.length, 'paso', 'pasos')}</span>
      </div>
      <div class="pulse-callout" id="pulseCallout" role="status" aria-live="polite" aria-atomic="true"></div>
      <div class="pulse-plot">
        <canvas id="pulseCanvas" class="pulse-canvas" tabindex="0" role="img" aria-roledescription="gráfico interactivo" aria-label="Pulso de la sesión por pasos"></canvas>
      </div>
      <div class="pulse-axis" aria-hidden="true"><span>inicio</span><span>fin</span></div>
      <div class="facts-grid">
        <div class="fact"><span class="fact-label">TTFT medio</span><span class="fact-value num">${fmtMs(session.avgFirstTokenMs)}</span></div>
        <div class="fact"><span class="fact-label">Velocidad</span><span class="fact-value num">${fmtSpeed(session.outputSpeed)}</span></div>
        <div class="fact"><span class="fact-label">Pasos</span><span class="fact-value num">${fmtInt(session.steps ?? steps.length)}</span></div>
        <div class="fact"><span class="fact-label">Herramientas</span><span class="fact-value num">${fmtInt(session.toolCalls)}</span></div>
        <div class="fact"><span class="fact-label">Éxito</span><span class="fact-value num">${toolSuccess == null ? '—' : fmtPct(toolSuccess)}</span></div>
      </div>
    </div>

    <div class="panel glass">
      <div class="panel-head-row">
        <h3 class="panel-title">Herramientas</h3>
        <span class="panel-caption num">${fmtCount(session.toolCalls, 'llamada', 'llamadas')}</span>
      </div>
      ${toolRows}
    </div>

    <div class="panel glass">
      <div class="panel-head-row">
        <h3 class="panel-title">Cronología</h3>
        <span class="panel-caption">Por paso</span>
      </div>
      ${chronRows}
    </div>
    <p class="data-foot">${state.mode === 'live' ? 'Sesión en vivo desde el bridge' : 'Sesión de datos de ejemplo'} · sin contenido de mensajes</p>`;

  const pulseCanvas = document.getElementById('pulseCanvas');
  if (pulseCanvas) {
    charts.pulse = createSessionPulse(pulseCanvas, {
      calloutEl: document.getElementById('pulseCallout'),
      onTick: () => haptic(4),
      tz,
    });
    charts.pulse.setData(detail);
  }

  if (scroller) scroller.scrollTop = scroll;
  syncChartActivity();
}

async function loadDetail(id, { force = false } = {}) {
  const mk = currentModeKey();
  const reqId = id;
  try {
    const detail = await loadSessionDetail({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, id: reqId, force });
    if (state.detail.id !== reqId || state.detail.modeKey !== mk) return;
    state.detail.detail = detail;
    state.detail.loading = false;
    state.detail.error = null;
    renderDetail();
  } catch (err) {
    if (state.detail.id !== reqId || state.detail.modeKey !== mk) return;
    state.detail.loading = false;
    state.detail.error = friendlyError(err, ERROR_FALLBACK.detalle);
    renderDetail();
  }
}

function openDetail(id, { origin = null, initial = false } = {}) {
  if (!id) return;
  const fromScreen = state.screen;
  let originScreen = origin || (fromScreen && fromScreen !== 'sesion' ? fromScreen : state.detail.origin || 'ahora');
  if (!['ahora', 'sesiones'].includes(originScreen)) originScreen = 'ahora';
  state.detail.origin = originScreen;
  if (fromScreen && fromScreen !== 'sesion') {
    state.detail.originScroll = screenEl(fromScreen)?.scrollTop || 0;
  }
  state.detail.id = id;
  const mk = currentModeKey();
  const cached = cachedDetail(id, state.mode, state.baseUrl);
  state.detail.modeKey = mk;
  state.detail.error = null;
  if (cached) {
    state.detail.detail = cached;
    state.detail.loading = false;
    renderDetail();
  } else {
    state.detail.detail = null;
    state.detail.loading = true;
    renderDetail();
    loadDetail(id);
  }
  setActiveScreen('sesion', initial ? 'none' : 'push');
  if (!initial) {
    const focusDelay = effectiveMotion() ? 340 : 0;
    queueFocus(screenEls.sesion?.querySelector('[data-action="detail-back"]'), focusDelay);
  }
}

function goBackFromDetail() {
  if (state.screen !== 'sesion') return;
  const origin = state.detail.origin === 'sesiones' ? 'sesiones' : 'ahora';
  const id = state.detail.id;
  ensureScreenData(origin);
  const finish = () => {
    const el = screenEl(origin);
    if (el) el.scrollTop = state.detail.originScroll || 0;
    if (id) {
      const row = el?.querySelector(`[data-session-id="${id}"]`);
      if (row) row.focus({ preventScroll: true });
    }
  };
  setActiveScreen(origin, 'pop', { onDone: finish });
  if (!effectiveMotion()) return;
}

/* ============================================================
   ANÁLISIS
   ============================================================ */

function rangeSubtitle(ds) {
  const label = RANGE_LABELS[ds.range] || '';
  if (!ds.snapshot) return ds.error ? `${label} · sin datos` : `${label} · cargando…`;
  const snap = ds.snapshot;
  const tz = tzOf(snap);
  if (ds.range === 'today') return `Hoy · ${fmtDateLong(snap.generatedAt, tz)}`;
  return `${label} · ${fmtRangeSpan(snap.range?.from, snap.range?.to, tz)}`;
}

function rangeChipsHTML() {
  return RANGES.map((r) => {
    const checked = state.analisisRange === r;
    return `<button class="chip" type="button" role="radio" data-action="set-range" data-range="${r}" aria-checked="${checked}" tabindex="${checked ? 0 : -1}">${RANGE_LABELS[r]}</button>`;
  }).join('');
}

function syncRangeChips() {
  $$('#analisisContent [data-action="set-range"]').forEach((btn) => {
    const checked = btn.dataset.range === state.analisisRange;
    btn.setAttribute('aria-checked', String(checked));
    btn.tabIndex = checked ? 0 : -1;
  });
}

function analisisHeaderHTML(subtitle) {
  return `
    <header class="large-header">
      <div>
        <div class="title-row"><h2 class="large-title" id="analisisTitle">Análisis</h2>${demoPillHTML()}</div>
        <p class="header-sub" id="analisisSub">${esc(subtitle)}</p>
      </div>
    </header>
    <div class="chips-scroll range-row" role="radiogroup" aria-label="Periodo de análisis">
      ${rangeChipsHTML()}
    </div>`;
}

function analisisSkeletonHTML() {
  return `
    <div class="panel skeleton-panel glass" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-line tall w65"></div>
      <div class="skeleton skeleton-block" style="height:250px;border-radius:50%"></div>
      <div class="skeleton skeleton-line w80"></div>
    </div>
    <div class="panel skeleton-panel glass" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-line w80"></div>
      <div class="skeleton skeleton-line w65"></div>
      <div class="skeleton skeleton-line w80"></div>
    </div>
    <div class="panel skeleton-panel glass" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-block" style="height:140px"></div>
    </div>
    <div class="panel skeleton-panel glass" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-line w80"></div>
      <div class="skeleton skeleton-line w65"></div>
      <div class="skeleton skeleton-line w80"></div>
    </div>`;
}

function computeMonthlyInfo(allSnapshot, fallbackSnapshot) {
  if (!allSnapshot) return null;
  const tz = tzOf(allSnapshot);
  const gen = allSnapshot.generatedAt;
  const mKey = monthKey(gen, tz);
  const points = allSnapshot.series?.points || [];
  const inMonth = points.filter((p) => monthKey(p.t, tz) === mKey);
  const isAll = allSnapshot.range?.key === 'all';
  if (isAll && inMonth.length > 0) {
    const mtd = inMonth.reduce((sum, p) => sum + (Number(p.totalTokens) || 0), 0);
    return {
      mtd,
      label: fmtMonthName(gen, tz),
      elapsedDays: dayOfMonth(gen, tz),
      totalDays: daysInMonth(gen, tz),
      usesMonth: true,
    };
  }
  if (fallbackSnapshot?.range?.key === '30d') return monthlyFrom30d(fallbackSnapshot);
  return null;
}

function monthlyFrom30d(snapshot) {
  if (!snapshot) return null;
  const tz = tzOf(snapshot);
  const points = snapshot.series?.points || [];
  const mtd = points.reduce((sum, p) => sum + (Number(p.totalTokens) || 0), 0);
  return { mtd, label: 'Últimos 30 días', elapsedDays: 30, totalDays: 30, usesMonth: false, tz };
}

function budgetValues() {
  const ds = dataState.analisis;
  const info = ds.monthly;
  const goalM = state.goal;
  const goalTokens = goalM * 1e6;
  if (!info || !goalTokens) {
    return null;
  }
  const pct = (info.mtd / goalTokens) * 100;
  const elapsed = Math.max(1, Math.min(info.elapsedDays, info.totalDays));
  const projection = (info.mtd / elapsed) * info.totalDays;
  let pace;
  let paceClass = 'under';
  if (projection > goalTokens) {
    const over = ((projection / goalTokens) - 1) * 100;
    pace = `Vas un ${fmtDec(over, over >= 10 ? 0 : 1)} % por encima del ritmo`;
    paceClass = 'over';
  } else {
    const margin = (1 - projection / goalTokens) * 100;
    pace = `Te queda un margen del ${fmtDec(margin, margin >= 10 ? 0 : 1)} %`;
    paceClass = 'under';
  }
  const detail = info.usesMonth
    ? `Proyección a fin de mes: ${fmtTokens(projection)} tokens · día ${elapsed} de ${info.totalDays}.`
    : `Últimos 30 días: ${fmtTokens(info.mtd)} tokens · proyección mensual ${fmtTokens(projection)} tokens.`;
  return {
    pct,
    pctText: `${fmtDec(pct, pct >= 100 ? 0 : 1)} %`,
    caption: `${fmtTokens(info.mtd)} de ${fmtInt(goalM)} M tokens`,
    pace,
    paceClass,
    detail,
    waterWidth: Math.max(0, Math.min(100, pct)),
    info,
  };
}

function waterFillValue(b) {
  if (!b || b.waterWidth <= 0) return 0;
  return Math.max(0.08, Math.min(1, b.waterWidth / 100));
}

function budgetPanelHTML() {
  const b = budgetValues();
  if (!b) {
    return `
      <section class="panel budget-panel glass" id="budgetPanel" aria-labelledby="budgetTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="budgetTitle">Marea del mes</h3></div>
        <p class="panel-caption">No se pudo calcular el consumo del mes en este momento.</p>
        <div class="budget-actions"><button class="btn-soft" type="button" data-action="go-settings-goal">Ajustar objetivo</button></div>
      </section>`;
  }
  const { info } = b;
  const captionLabel = info.usesMonth ? `Marea de ${info.label.toLowerCase()}` : 'Marea de los últimos 30 días';
  const waterStyle = `--fill:${waterFillValue(b).toFixed(4)}`;
  const aria = `${captionLabel}: ${b.pctText} del objetivo mensual. ${b.caption}. ${b.pace}.`;
  return `
    <section class="panel budget-panel glass" id="budgetPanel" aria-labelledby="budgetTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="budgetTitle">Marea del mes</h3>
        <span class="panel-caption">${esc(captionLabel)}</span>
      </div>
      <div class="budget-head">
        <span class="budget-pct num">${esc(b.pctText)}</span>
        <span class="budget-caption num">${esc(b.caption)}</span>
      </div>
      <div class="tide-tube" role="img" aria-label="${esc(aria)}">
        <div class="tide-water" style="${waterStyle}">
          <svg class="tide-wave wave-a" viewBox="0 0 120 16" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 8 Q 7.5 2 15 8 T 30 8 T 45 8 T 60 8 T 75 8 T 90 8 T 105 8 T 120 8 V 16 H0 Z" fill="rgba(255,255,255,.26)"/></svg>
          <svg class="tide-wave wave-b" viewBox="0 0 120 16" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 9 Q 7.5 4 15 9 T 30 9 T 45 9 T 60 9 T 75 9 T 90 9 T 105 9 T 120 9 V 16 H0 Z" fill="rgba(255,255,255,.16)"/></svg>
        </div>
      </div>
      <p class="budget-pace ${b.paceClass}">${esc(b.pace)}</p>
      <p class="budget-detail num">${esc(b.detail)}</p>
      <div class="budget-actions">
        <button class="btn-soft" type="button" data-action="go-settings-goal">Ajustar objetivo</button>
      </div>
    </section>`;
}

function updateBudgetPanel() {
  const panel = document.getElementById('budgetPanel');
  if (!panel) return;
  const b = budgetValues();
  if (!b) return;
  const { info } = b;
  const pctEl = panel.querySelector('.budget-pct');
  if (pctEl) pctEl.textContent = b.pctText;
  const capEl = panel.querySelector('.budget-caption');
  if (capEl) capEl.textContent = b.caption;
  const water = panel.querySelector('.tide-water');
  if (water) {
    water.style.setProperty('--fill', waterFillValue(b).toFixed(4));
  }
  const paceEl = panel.querySelector('.budget-pace');
  if (paceEl) {
    paceEl.textContent = b.pace;
    paceEl.className = `budget-pace ${b.paceClass}`;
  }
  const detailEl = panel.querySelector('.budget-detail');
  if (detailEl) detailEl.textContent = b.detail;
  const tube = panel.querySelector('.tide-tube');
  if (tube) {
    const captionLabel = info.usesMonth ? `Marea de ${info.label.toLowerCase()}` : 'Marea de los últimos 30 días';
    tube.setAttribute('aria-label', `${captionLabel}: ${b.pctText} del objetivo mensual. ${b.caption}. ${b.pace}.`);
  }
}

function weeklyPeak(weekly) {
  if (!Array.isArray(weekly) || !weekly.length) return null;
  let best = -1;
  let bestVal = 0;
  for (const entry of weekly) {
    if ((entry.totalTokens || 0) > bestVal) {
      bestVal = entry.totalTokens || 0;
      best = entry.weekday;
    }
  }
  return bestVal > 0 ? best : null;
}

function activeWindow3h(hourly) {
  const totals = hourlyTotals24({ hourly });
  let bestStart = 0;
  let bestVal = 0;
  for (let start = 0; start <= 21; start += 1) {
    const sum = totals[start] + totals[start + 1] + totals[start + 2];
    if (sum > bestVal) {
      bestVal = sum;
      bestStart = start;
    }
  }
  if (bestVal <= 0) return null;
  return { start: bestStart, end: bestStart + 2, tokens: bestVal };
}

function insightsHTML(snapshot) {
  const insights = Array.isArray(snapshot.insights) ? snapshot.insights : [];
  if (!insights.length) return '<p class="panel-caption">Sin lecturas para este periodo.</p>';
  return `<ul class="insight-list">${insights
    .map((it) => {
      const tone = ['positive', 'neutral', 'warning'].includes(it.tone) ? it.tone : 'neutral';
      return `
        <li class="insight-row">
          <span class="tone-dot ${tone}" aria-hidden="true"></span>
          <div class="insight-main">
            <span class="insight-title">${esc(it.title)}</span>
            <p class="insight-detail">${esc(it.detail)}</p>
          </div>
          ${it.value ? `<span class="insight-value num">${esc(it.value)}</span>` : ''}
        </li>`;
    })
    .join('')}</ul>`;
}

function heatPeakCell(heatmap) {
  let peak = { weekday: 0, hour: 0, totalTokens: 0, steps: 0 };
  for (const cell of heatmap || []) {
    if ((cell.totalTokens || 0) > (peak.totalTokens || 0)) peak = cell;
  }
  return peak;
}

function heatmapHTML(snapshot, { sweep = false } = {}) {
  const tz = tzOf(snapshot);
  const cells = new Map((snapshot.heatmap || []).map((c) => [`${c.weekday}-${c.hour}`, c]));
  const max = Math.max(0, ...(snapshot.heatmap || []).map((c) => c.totalTokens || 0));
  const peak = heatPeakCell(snapshot.heatmap);
  const theme = isLight() ? 'light' : 'dark';
  const peakColor = heatColor(peak.totalTokens, max, theme);
  const caption = `${WEEKDAYS_SHORT[peak.weekday]} · ${String(peak.hour).padStart(2, '0')} h · ${fmtTokens(peak.totalTokens)} tokens · ${fmtInt(peak.steps)} ${peak.steps === 1 ? 'paso' : 'pasos'}`;
  const rows = WEEKDAYS_SHORT.map((dayLabel, weekday) => {
    const dayCells = [];
    for (let hour = 0; hour < 24; hour += 1) {
      const cell = cells.get(`${weekday}-${hour}`) || { totalTokens: 0, steps: 0 };
      const bg = heatColor(cell.totalTokens, max, theme);
      const isPeak = weekday === peak.weekday && hour === peak.hour;
      const d = Math.min(420, Math.round((hour / 23) * 300 + weekday * 14));
      dayCells.push(
        `<span class="heat-cell${isPeak ? ' is-selected' : ''}" data-w="${weekday}" data-h="${hour}" style="background:${bg};--d:${d}" aria-hidden="true"></span>`,
      );
    }
    return `
      <div class="heat-row">
        <span class="heat-day" aria-hidden="true">${dayLabel}</span>
        <div class="heat-cells">${dayCells.join('')}</div>
      </div>`;
  }).join('');
  return `
    <section class="panel glass" aria-labelledby="heatTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="heatTitle">Mapa de calor</h3>
        <span class="panel-caption">Semana × hora</span>
      </div>
      <div class="heatmap-wrap${sweep ? ' sweep' : ''}" id="heatmapWrap" tabindex="0" role="img" aria-label="Mapa de calor de actividad por día y hora. Máximo: ${esc(caption)}. Usa las flechas para explorar las celdas.">
        <div class="heatmap-hours" aria-hidden="true">
          <span></span>
          <div class="heat-hour-labels"><span>00</span><span>06</span><span>12</span><span>18</span></div>
        </div>
        ${rows}
      </div>
      <div class="heat-readout" aria-live="polite">
        <span class="heat-readout-dot" id="heatReadoutDot" style="background:${peakColor}" aria-hidden="true"></span>
        <span id="heatCaption">${esc(caption)}</span>
      </div>
      <div class="heat-legend" aria-hidden="true"><span>menos</span><span class="heat-scale"></span><span>más</span></div>
    </section>`;
}

function ledgerRowHTML({ label, caption, value, delta = null, track = null }) {
  const inline = track
    ? `<span class="ledger-inline"><span class="ledger-track${track.cls ? ` ${track.cls}` : ''}" aria-hidden="true"><span style="width:${clamp(track.pct, 0, 100).toFixed(1)}%"></span></span></span>`
    : '';
  const deltaHTML =
    delta && delta.text
      ? `<span class="ledger-delta ${delta.tone || 'muted'} num">${esc(delta.text)}</span>`
      : '';
  return `
    <div class="ledger-row">
      <div class="ledger-main">
        <span class="ledger-label">${esc(label)}</span>
        <span class="ledger-caption">${esc(caption)}</span>
        ${inline}
      </div>
      <div class="ledger-side">
        <span class="ledger-value num">${esc(value)}</span>
        ${deltaHTML}
      </div>
    </div>`;
}

function deltaObj(snapshot, key, toneKey = key) {
  const d = snapshot.deltas?.[key];
  if (d == null) return null;
  return { text: `${fmtSignedPct(d)} vs anterior`, tone: deltaTone(toneKey, d) };
}

function efficiencyHTML(snapshot) {
  const s = snapshot.summary;
  const rows = [];
  rows.push(
    ledgerRowHTML({
      label: 'Aciertos de caché',
      caption: 'caché leída / entrada efectiva',
      value: fmtPct(s.cacheHitRate),
      delta: deltaObj(snapshot, 'cacheHitRate'),
      track: { pct: s.cacheHitRate * 100, cls: '' },
    }),
  );
  rows.push(
    ledgerRowHTML({
      label: 'Apalancamiento de caché',
      caption: 'tokens leídos por cada token nuevo',
      value: fmtLeverage(s.cacheLeverage),
    }),
  );
  if (s.estimatedCacheSavings != null) {
    rows.push(
      ledgerRowHTML({
        label: 'Ahorro estimado por caché',
        caption: 'estimación con el precio de entrada',
        value: fmtMoney(s.estimatedCacheSavings),
      }),
    );
  } else {
    rows.push(
      ledgerRowHTML({
        label: 'Tokens desde caché',
        caption: 'leídos sin volver a procesarlos',
        value: fmtTokens(s.cacheReadTokens),
      }),
    );
  }
  rows.push(
    ledgerRowHTML({
      label: 'TTFT mediano',
      caption: 'primer token',
      value: fmtMs(s.medianFirstTokenMs),
      delta: deltaObj(snapshot, 'medianFirstTokenMs'),
    }),
  );
  rows.push(
    ledgerRowHTML({
      label: 'Velocidad de salida',
      caption: 'mediana por paso',
      value: fmtSpeed(s.medianOutputSpeed),
    }),
  );
  rows.push(
    ledgerRowHTML({
      label: 'Razonamiento',
      caption: 'sobre salida + razonamiento',
      value: fmtPct(s.reasoningShare),
      delta: deltaObj(snapshot, 'reasoningShare'),
      track: { pct: s.reasoningShare * 100, cls: 'amber' },
    }),
  );
  return `
    <section class="panel glass" aria-labelledby="effTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="effTitle">Eficiencia</h3>
        <span class="panel-caption">Instrumento</span>
      </div>
      ${rows.join('')}
    </section>`;
}

function activityHTML(snapshot) {
  const s = snapshot.summary;
  const busyMin = Math.round(s.busyMinutes || 0);
  const rows = [
    ledgerRowHTML({
      label: 'Tokens por prompt',
      caption: 'flujo medio de cada petición',
      value: fmtTokens(s.tokensPerPrompt),
    }),
    ledgerRowHTML({
      label: 'Tokens por paso',
      caption: 'tamaño medio de cada llamada al modelo',
      value: fmtTokens(s.tokensPerStep),
    }),
    ledgerRowHTML({
      label: 'Tiempo activo',
      caption: `${fmtInt(busyMin)} min · ${fmtTokens(s.tokensPerBusyMinute)} tokens/min`,
      value: fmtBusy(s.busyMinutes),
    }),
    ledgerRowHTML({
      label: 'Días activos',
      caption: `racha actual de ${fmtCount(s.streakDays, 'día', 'días')}`,
      value: fmtCount(s.activeDays, 'día', 'días'),
    }),
    ledgerRowHTML({
      label: 'Éxito de herramientas',
      caption: s.toolCalls > 0 ? `${fmtInt(s.toolSucceeded)} de ${fmtInt(s.toolCalls)} llamadas · ${fmtInt(s.toolFailed)} fallidas` : 'Sin llamadas registradas',
      value: s.toolCalls > 0 ? fmtPct(s.toolSuccessRate) : '—',
    }),
  ];
  return `
    <section class="panel glass" aria-labelledby="actTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="actTitle">Actividad</h3>
        <span class="panel-caption">Ritmo del periodo</span>
      </div>
      ${rows.join('')}
    </section>`;
}

function portfolioHTML(snapshot) {
  const models = snapshot.models || [];
  if (!models.length) {
    return `
      <section class="panel glass" aria-labelledby="portTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="portTitle">Cartera de modelos</h3></div>
        <p class="panel-caption">Sin consumo por modelo en este periodo.</p>
      </section>`;
  }
  const rows = models
    .map((m, i) => {
      const provider = providerCaption(m) || 'OpenCode';
      return `
        <div class="strand-row">
          <div class="strand-head">
            ${modelOrb(m, 26)}
            <div class="strand-name-wrap">
              <span class="strand-name">${esc(m.name)}</span>
              <span class="strand-provider">${esc(provider)}</span>
            </div>
            <span class="strand-share num">${fmtPct(m.share)}</span>
          </div>
          <div class="strand-bar${effectiveMotion() ? ' animate' : ''}" style="--i:${i}" aria-hidden="true">${strandSegmentsHTML(m)}</div>
          <div class="strand-cap num">${fmtTokens(m.totalTokens)} tokens · ${fmtInt(m.steps)} pasos · caché ${fmtPct(m.cacheHitRate)} · coste ${fmtMoney(m.cost)}</div>
        </div>`;
    })
    .join('');
  return `
    <section class="panel glass" aria-labelledby="portTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="portTitle">Cartera de modelos</h3>
        <span class="panel-caption">${fmtCount(models.length, 'modelo', 'modelos')}</span>
      </div>
      ${rows}
    </section>`;
}

function toolsPanelHTML(snapshot) {
  const tools = (snapshot.tools || []).slice(0, 5);
  if (!tools.length) {
    return `
      <section class="panel glass" aria-labelledby="toolsTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="toolsTitle">Herramientas</h3></div>
        <p class="panel-caption">Sin llamadas a herramientas en este periodo.</p>
      </section>`;
  }
  const rows = tools
    .map((t) => {
      const failShare = t.calls > 0 ? (t.failed || 0) / t.calls : 0;
      const okWidth = Math.max(0, (t.share || 0) * (1 - failShare) * 100);
      const koWidth = Math.max(0, (t.share || 0) * failShare * 100);
      return `
        <div class="tool-row">
          <div class="tool-head">
            <span class="tool-name">${esc(t.name)}</span>
            <span class="tool-pct num">${fmtPct(t.successRate)}</span>
          </div>
          <div class="tool-meta num">${fmtInt(t.calls)} ${t.calls === 1 ? 'llamada' : 'llamadas'} · media ${fmtDuration(t.avgDurationMs)}${t.failed > 0 ? ` · <span class="fail-note">${fmtInt(t.failed)} ${t.failed === 1 ? 'fallo' : 'fallos'}</span>` : ''}</div>
          <div class="tool-bar" aria-hidden="true"><span class="ok" style="width:${okWidth.toFixed(2)}%"></span>${koWidth > 0 ? `<span class="ko" style="width:${koWidth.toFixed(2)}%"></span>` : ''}</div>
        </div>`;
    })
    .join('');
  return `
    <section class="panel glass" aria-labelledby="toolsTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="toolsTitle">Herramientas</h3>
        <span class="panel-caption">Top 5 por llamadas</span>
      </div>
      ${rows}
    </section>`;
}

function projectsPanelHTML(snapshot) {
  const projects = (snapshot.projects || []).slice(0, 5);
  if (!projects.length) {
    return `
      <section class="panel glass" aria-labelledby="projTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="projTitle">Proyectos</h3></div>
        <p class="panel-caption">Sin proyectos con actividad en este periodo.</p>
      </section>`;
  }
  const ref = refNow(snapshot);
  const rows = projects
    .map(
      (pr, i) => `
      <div class="project-row">
        <div class="project-head">
          <span class="project-name">${esc(pr.name)}</span>
          <span class="project-right"><span class="project-tokens num">${fmtTokens(pr.totalTokens)}</span><span class="project-share num">${fmtPct(pr.share)}</span></span>
        </div>
        <div class="project-meta num">${fmtCount(pr.sessions, 'sesión', 'sesiones')} · última actividad ${fmtRelative(pr.lastActiveAt, ref)}</div>
        <div class="project-bar${effectiveMotion() ? ' animate' : ''}" style="--i:${i}" aria-hidden="true"><span style="width:${clamp((pr.share || 0) * 100, 2, 100).toFixed(1)}%"></span></div>
      </div>`,
    )
    .join('');
  return `
    <section class="panel glass" aria-labelledby="projTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="projTitle">Proyectos</h3>
        <span class="panel-caption">Top 5 por tokens</span>
      </div>
      ${rows}
    </section>`;
}

function analisisBodyHTML(snapshot, { sweep = false } = {}) {
  const tz = tzOf(snapshot);
  const s = snapshot.summary;
  const totals = hourlyTotals24(snapshot);
  let peakHour = null;
  let peakVal = 0;
  for (let i = 0; i < 24; i += 1) {
    if (totals[i] > peakVal) {
      peakVal = totals[i];
      peakHour = i;
    }
  }
  if (s.peakHour != null && totals[s.peakHour] >= peakVal) {
    peakHour = s.peakHour;
    peakVal = totals[s.peakHour];
  }
  const totalDay = totals.reduce((a, b) => a + b, 0);
  const peakShare = totalDay > 0 && peakHour != null ? peakVal / totalDay : 0;
  const peakWeekday = weeklyPeak(snapshot.weekly);
  const window3 = activeWindow3h(snapshot.hourly);
  const peakTime = peakHour == null ? '—' : `${String(peakHour).padStart(2, '0')}:00`;
  const weekdayText = peakWeekday == null ? '—' : WEEKDAYS_SHORT[peakWeekday];
  const windowText = window3 ? `${String(window3.start).padStart(2, '0')}–${String(window3.end).padStart(2, '0')} h` : '—';

  return `
    <section class="panel tide-panel glass" aria-labelledby="tideTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="tideTitle">Reloj de marea</h3>
        <span class="panel-caption">24 horas · tokens</span>
      </div>
      <div class="tide-wrap">
        <canvas id="tideCanvas" class="tide-canvas" tabindex="0" role="img" aria-roledescription="gráfico interactivo" aria-label="Reloj de marea de 24 horas"></canvas>
        <div class="tide-center" aria-live="polite" aria-atomic="true">
          <span class="tide-center-label" id="tideLabel">Tu hora pico</span>
          <strong class="tide-center-time num" id="tideTime">${peakTime}</strong>
          <span class="tide-center-sub num" id="tideSub">${fmtPct(peakShare)} del flujo</span>
          <span class="tide-center-delta num" id="tideDelta">${fmtTokens(peakVal)} tokens</span>
        </div>
      </div>
      <div class="tide-stats">
        <div class="tide-stat"><span class="tide-stat-label">Hora pico</span><span class="tide-stat-value num">${peakTime}</span></div>
        <div class="tide-stat"><span class="tide-stat-label">Día pico</span><span class="tide-stat-value num">${weekdayText}</span></div>
        <div class="tide-stat"><span class="tide-stat-label">Franja activa</span><span class="tide-stat-value num">${windowText}</span></div>
      </div>
    </section>

    <section class="panel glass" aria-labelledby="readTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="readTitle">Lecturas</h3>
        <span class="panel-caption">Del periodo</span>
      </div>
      ${insightsHTML(snapshot)}
    </section>

    ${heatmapHTML(snapshot, { sweep })}

    ${efficiencyHTML(snapshot)}
    ${activityHTML(snapshot)}
    ${budgetPanelHTML()}
    ${portfolioHTML(snapshot)}
    ${toolsPanelHTML(snapshot)}
    ${projectsPanelHTML(snapshot)}
    <p class="data-foot">${state.mode === 'live' ? 'En vivo · datos del bridge local' : 'Datos de ejemplo'} · ${esc(fmtRangeSpan(snapshot.range?.from, snapshot.range?.to, tz))}</p>`;
}

function analisisEmptyHTML() {
  return `
    <div class="panel empty-state glass">
      ${MINI_RIBBON_SVG}
      <h3 class="empty-title">Marea en calma</h3>
      <p class="empty-text">No hay consumo registrado en este periodo. Prueba con un rango más amplio para ver tu actividad.</p>
      ${state.analisisRange !== 'all' ? '<button class="btn-secondary" type="button" data-action="set-range" data-range="all">Ver todo</button>' : ''}
    </div>`;
}

function renderAnalisis() {
  const ds = dataState.analisis;
  const content = document.getElementById('analisisContent');
  const scroller = screenEls.analisis;
  let scroll = scroller?.scrollTop || 0;
  if (state.analisisScrollHold != null) {
    scroll = state.analisisScrollHold;
    state.analisisScrollHold = null;
  }
  const active = document.activeElement;
  const focusedRange = active && active.matches?.('#analisisContent [data-action="set-range"]') ? active.dataset.range : null;

  if (charts.tide) {
    charts.tide.destroy();
    charts.tide = null;
  }

  const subtitle = rangeSubtitle(ds);
  let bodyHTML;
  let renderOpts = { animateFrom: null, sweep: false };
  let showCharts = false;

  if (ds.snapshot && !ds.loading && !ds.error) {
    const snap = ds.snapshot;
    if (!snap.summary?.totalTokens && !snap.summary?.steps) {
      bodyHTML = analisisEmptyHTML();
    } else {
      renderOpts = { animateFrom: ds.fromValues, sweep: ds.sweepAfter };
      bodyHTML = analisisBodyHTML(snap, { sweep: ds.sweepAfter });
      showCharts = true;
    }
    ds.fromValues = null;
    ds.sweepAfter = false;
  } else if (ds.error) {
    bodyHTML = errorPanelHTML({
      title: 'No se pudo cargar el análisis',
      text: ds.error,
      actions: [
        { action: 'retry-analisis', label: 'Reintentar', icon: 'refresh' },
        ...(state.mode === 'live' ? [{ action: 'use-demo', label: 'Usar datos de ejemplo' }] : []),
      ],
    });
  } else {
    bodyHTML = analisisSkeletonHTML();
  }

  content.innerHTML = `${analisisHeaderHTML(subtitle)}<div id="analisisBody">${bodyHTML}</div>`;
  ds.rendered = true;

  if (showCharts) {
    setupAnalisisCharts(ds, renderOpts);
  }
  if (scroller) scroller.scrollTop = scroll;
  if (focusedRange) {
    const btn = content.querySelector(`[data-action="set-range"][data-range="${focusedRange}"]`);
    if (btn) btn.focus({ preventScroll: true });
  }
  syncChartActivity();
}

function setupAnalisisCharts(ds, { animateFrom = null, sweep = false } = {}) {
  const snap = ds.snapshot;
  if (!snap) return;
  const tideCanvas = document.getElementById('tideCanvas');
  if (tideCanvas) {
    charts.tide = createTideClock(tideCanvas, {
      elements: {
        label: document.getElementById('tideLabel'),
        time: document.getElementById('tideTime'),
        sub: document.getElementById('tideSub'),
        delta: document.getElementById('tideDelta'),
      },
      onTick: () => haptic(4),
    });
    charts.tide.setData(snap.hourly, snap.summary, {
      animateFrom: animateFrom && effectiveMotion() ? animateFrom : null,
      animate: !!(animateFrom && effectiveMotion()),
    });
  }
  setupHeatmap(snap, { sweep: sweep && effectiveMotion() });
}

function setupHeatmap(snapshot, { sweep = false } = {}) {
  const wrap = document.getElementById('heatmapWrap');
  if (!wrap) return;
  const tz = tzOf(snapshot);
  const cellsMap = new Map((snapshot.heatmap || []).map((c) => [`${c.weekday}-${c.hour}`, c]));
  const max = Math.max(0, ...(snapshot.heatmap || []).map((c) => c.totalTokens || 0));
  const peak = heatPeakCell(snapshot.heatmap);
  let selected = { weekday: peak.weekday, hour: peak.hour };
  const theme = isLight() ? 'light' : 'dark';
  const captionEl = document.getElementById('heatCaption');
  const dotEl = document.getElementById('heatReadoutDot');

  const captionFor = (w, h) => {
    const cell = cellsMap.get(`${w}-${h}`) || { totalTokens: 0, steps: 0 };
    return `${WEEKDAYS_SHORT[w]} · ${String(h).padStart(2, '0')} h · ${fmtTokens(cell.totalTokens)} tokens · ${fmtInt(cell.steps)} ${cell.steps === 1 ? 'paso' : 'pasos'}`;
  };

  function paint() {
    $$('.heat-cell.is-selected', wrap).forEach((el) => el.classList.remove('is-selected'));
    const cellEl = wrap.querySelector(`.heat-cell[data-w="${selected.weekday}"][data-h="${selected.hour}"]`);
    if (cellEl) cellEl.classList.add('is-selected');
    const cell = cellsMap.get(`${selected.weekday}-${selected.hour}`) || { totalTokens: 0, steps: 0 };
    if (captionEl) captionEl.textContent = captionFor(selected.weekday, selected.hour);
    if (dotEl) dotEl.style.background = heatColor(cell.totalTokens, max, theme);
    wrap.setAttribute(
      'aria-label',
      `Mapa de calor por día y hora. ${captionFor(selected.weekday, selected.hour)}. Usa las flechas para moverte por la cuadrícula y Escape para volver al máximo.`,
    );
  }

  function selectCell(w, h) {
    const nw = ((w % 7) + 7) % 7;
    const nh = ((h % 24) + 24) % 24;
    if (nw === selected.weekday && nh === selected.hour) return;
    selected = { weekday: nw, hour: nh };
    paint();
  }

  wrap.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const cell = e.target.closest?.('.heat-cell');
    if (cell) selectCell(Number(cell.dataset.w), Number(cell.dataset.h));
  });
  wrap.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest?.('.heat-cell');
    if (cell) selectCell(Number(cell.dataset.w), Number(cell.dataset.h));
  });
  wrap.addEventListener('keydown', (e) => {
    let handled = true;
    if (e.key === 'ArrowLeft') selectCell(selected.weekday, selected.hour - 1);
    else if (e.key === 'ArrowRight') selectCell(selected.weekday, selected.hour + 1);
    else if (e.key === 'ArrowUp') selectCell(selected.weekday - 1, selected.hour);
    else if (e.key === 'ArrowDown') selectCell(selected.weekday + 1, selected.hour);
    else if (e.key === 'Home') selectCell(selected.weekday, 0);
    else if (e.key === 'End') selectCell(selected.weekday, 23);
    else if (e.key === 'Escape') {
      selected = { weekday: peak.weekday, hour: peak.hour };
      paint();
    } else handled = false;
    if (handled) e.preventDefault();
  });

  // Initial selected state is rendered in HTML; make sure it matches peak.
  paint();
  if (sweep) wrap.classList.add('sweep');
  // Store timezone unused warning guard (kept for clarity).
  void tz;
}

function ensureAnalisis() {
  const mk = currentModeKey();
  const ds = dataState.analisis;
  if (ds.modeKey !== mk) {
    ds.modeKey = mk;
    ds.range = state.analisisRange;
    ds.snapshot = null;
    ds.monthly = null;
    ds.error = null;
    ds.loading = false;
    ds.rendered = false;
    ds.fromValues = null;
    ds.sweepAfter = false;
    if (charts.tide) {
      charts.tide.destroy();
      charts.tide = null;
    }
  }
  if (ds.rendered) {
    syncChartActivity();
    return;
  }
  if (ds.snapshot || ds.error) {
    renderAnalisis();
    return;
  }
  if (!ds.loading) {
    ds.loading = true;
    ds.rendered = false;
    renderAnalisis();
    fetchAnalisis(ds.range, { force: false, animateFrom: null, sweep: false });
    return;
  }
  renderAnalisis();
}

async function fetchAnalisis(range, { force = false, animateFrom = null, sweep = false } = {}) {
  const mk = currentModeKey();
  const reqToken = ++analisisReqToken;
  const ds = dataState.analisis;
  ds.modeKey = mk;
  ds.range = range;
  ds.loading = true;
  ds.error = null;
  try {
    const snap = await loadSnapshot({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, range, force });
    let monthlyAll = null;
    if (range === 'all') {
      monthlyAll = snap;
    } else {
      try {
        monthlyAll = await loadSnapshot({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, range: 'all', force: false });
      } catch {
        monthlyAll = null;
      }
    }
    let monthlyInfo = computeMonthlyInfo(monthlyAll, snap);
    if (!monthlyInfo) {
      if (range === '30d') {
        monthlyInfo = monthlyFrom30d(snap);
      } else {
        try {
          const s30 = await loadSnapshot({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, range: '30d', force: false });
          monthlyInfo = monthlyFrom30d(s30);
        } catch {
          monthlyInfo = null;
        }
      }
    }
    if (reqToken !== analisisReqToken) return;
    const cur = dataState.analisis;
    cur.modeKey = mk;
    cur.range = range;
    cur.snapshot = snap;
    cur.monthly = monthlyInfo;
    cur.loading = false;
    cur.error = null;
    cur.rendered = false;
    cur.fromValues = sweep ? animateFrom : null;
    cur.sweepAfter = !!sweep;
    if (state.mode === 'live') state.liveOk = true;
    if (state.screen === 'analisis') renderAnalisis();
  } catch (err) {
    if (reqToken !== analisisReqToken) return;
    const cur = dataState.analisis;
    cur.loading = false;
    cur.error = friendlyError(err, ERROR_FALLBACK.analisis);
    cur.snapshot = null;
    cur.monthly = null;
    cur.rendered = false;
    cur.fromValues = null;
    cur.sweepAfter = false;
    if (state.mode === 'live') state.liveOk = false;
    if (state.screen === 'analisis') renderAnalisis();
  }
}

function selectRange(range) {
  if (!RANGES.includes(range)) return;
  if (range === state.analisisRange) {
    if (dataState.analisis.error) {
      dataState.analisis.loading = true;
      dataState.analisis.rendered = false;
      renderAnalisis();
      fetchAnalisis(range, { force: true, animateFrom: null, sweep: false });
    }
    return;
  }
  const ds = dataState.analisis;
  const oldSnapshot = ds.snapshot;
  const fromValues = oldSnapshot ? hourlyTotals24(oldSnapshot) : null;
  const scroller = screenEls.analisis;
  if (scroller) state.analisisScrollHold = scroller.scrollTop;
  state.analisisRange = range;
  ds.range = range;
  ds.loading = true;
  ds.error = null;
  ds.snapshot = null;
  ds.monthly = null;
  ds.rendered = false;
  ds.fromValues = sweepFrom(fromValues);
  ds.sweepAfter = true;

  if (state.screen === 'analisis') {
    if (charts.tide) {
      charts.tide.destroy();
      charts.tide = null;
    }
    syncRangeChips();
    const sub = document.getElementById('analisisSub');
    if (sub) sub.textContent = `${RANGE_LABELS[range]} · cargando…`;
    const body = document.getElementById('analisisBody');
    if (body) body.innerHTML = analisisSkeletonHTML();
  }
  fetchAnalisis(range, { force: false, animateFrom: fromValues, sweep: true });
}

function sweepFrom(values) {
  return Array.isArray(values) ? values.slice() : null;
}

/* ============================================================
   SISTEMA
   ============================================================ */

function sistemaHeaderHTML(subtitle, { refreshing = false } = {}) {
  return `
    <header class="large-header system-header">
      <div>
        <div class="title-row"><h2 class="large-title" id="sistemaTitle">Sistema</h2>${demoPillHTML()}</div>
        <p class="header-sub">${esc(subtitle)}</p>
      </div>
      <div class="header-actions">
        <button class="icon-btn system-refresh${refreshing ? ' is-spinning' : ''}" type="button" data-action="refresh-sistema" aria-label="${refreshing ? 'Actualizando datos del sistema' : 'Actualizar datos del sistema'}" ${refreshing ? 'disabled aria-busy="true"' : ''}>
          ${icon('refresh', 19)}
        </button>
      </div>
    </header>`;
}

function systemNum(value, fallback = 0) {
  if (value == null) return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function systemFraction(value) {
  if (value == null) return 0;
  const num = Number(value);
  return Number.isFinite(num) ? clamp(num, 0, 1) : 0;
}

function systemStoredPct(info) {
  if (info && info.usedPct != null && Number.isFinite(Number(info.usedPct))) {
    return clamp(Number(info.usedPct), 0, 1);
  }
  const total = systemNum(info?.totalBytes, 0);
  const used = systemNum(info?.usedBytes, 0);
  return total > 0 ? clamp(used / total, 0, 1) : 0;
}

function systemBarHTML({ fraction = 0, label = '', tone = '', cls = '', animated = false, hidden = false }) {
  const frac = systemFraction(fraction);
  const width = (Math.round(frac * 1000) / 10).toFixed(1).replace(/\.0$/, '');
  const classes = `system-bar${cls ? ` ${cls}` : ''}${tone ? ` is-${tone}` : ''}`;
  const fill = `<span class="system-bar-fill${animated ? ' animate' : ''}" style="width:${width}%"></span>`;
  if (hidden) return `<div class="${classes}" aria-hidden="true">${fill}</div>`;
  return `<div class="${classes}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(frac * 100)}" aria-label="${esc(label)}">${fill}</div>`;
}

function systemUnavailableHTML(message) {
  return `<div class="system-unavailable" role="status">${icon('info', 15)}<span>${esc(message)}</span></div>`;
}

function systemHeroHTML(payload) {
  const host = payload.host || {};
  const uptime = payload.uptime || {};
  const up = fmtUptime(uptime.seconds);
  const tz = host.timezone || TZ;
  const generatedAt = systemNum(payload.generatedAt, NaN);
  const bootedAt =
    uptime.bootedAt != null && Number.isFinite(Number(uptime.bootedAt))
      ? Number(uptime.bootedAt)
      : Number.isFinite(generatedAt)
        ? generatedAt - systemNum(uptime.seconds, 0) * 1000
        : null;
  const bootText = bootedAt != null ? fmtDateTimeLong(bootedAt, tz) : '—';
  const hostname = host.hostname || 'host';
  const hw = [host.hardwareVendor, host.hardwareModel].filter(Boolean).join(' · ');
  const facts = [
    ['Sistema', host.distro || host.platform || '—'],
    ['Kernel', host.kernel || '—'],
    ['Arquitectura', host.arch || '—'],
    ['Zona horaria', host.timezone || TZ],
  ];
  return `
    <section class="panel system-hero glass" aria-labelledby="systemUptimeLabel">
      <div class="system-hero-top">
        <span class="system-eyebrow" id="systemUptimeLabel">Tiempo encendida</span>
        <span class="system-host-chip" title="${esc(hostname)}">${icon('server', 13)}<span class="system-host-name">${esc(hostname)}</span></span>
      </div>
      <div class="system-uptime">
        <span class="system-uptime-num num">${esc(up.big)}</span>
        <span class="system-uptime-unit">${esc(up.unit)}</span>
      </div>
      <p class="system-uptime-sub num">
        ${up.detail ? `<span>${esc(up.detail)}</span><span class="system-sep" aria-hidden="true">·</span>` : ''}
        <span>Arrancada el ${esc(bootText)}</span>
      </p>
      ${
        host.rebootRequired
          ? `<div class="system-alert" role="status">${icon('alert', 15)}<span>Reinicio pendiente · hay actualizaciones que requieren reiniciar la VM.</span></div>`
          : ''
      }
      <dl class="system-facts">
        ${facts
          .map(
            ([label, value]) =>
              `<div class="system-fact"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`,
          )
          .join('')}
        ${hw ? `<div class="system-fact wide"><dt>Hardware</dt><dd>${esc(hw)}</dd></div>` : ''}
      </dl>
    </section>`;
}

function systemCpuHTML(payload) {
  const cpu = payload.cpu || {};
  if (cpu.available === false) {
    return `
      <section class="panel system-panel glass" aria-labelledby="systemCpuTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="systemCpuTitle">CPU y carga</h3></div>
        ${systemUnavailableHTML('No se pudo leer la CPU de este sistema.')}
      </section>`;
  }
  const cores = Array.isArray(cpu.perCore) ? cpu.perCore : [];
  const coreCount = systemNum(cpu.cores, 0) > 0 ? systemNum(cpu.cores, 0) : cores.length;
  const usage = cpu.usage != null && Number.isFinite(Number(cpu.usage)) ? clamp(Number(cpu.usage), 0, 1) : null;
  const tone = usageTone(usage);
  const temp = cpu.temperatureC != null && Number.isFinite(Number(cpu.temperatureC)) ? Number(cpu.temperatureC) : null;
  const load = [0, 1, 2].map((i) => (Array.isArray(cpu.loadAverage) ? cpu.loadAverage[i] : null));
  const speedText = cpu.speedMHz != null && Number.isFinite(Number(cpu.speedMHz)) ? fmtSpeedMHz(cpu.speedMHz) : null;
  const coreRows = cores
    .map((value, index) => {
      const frac = systemFraction(value);
      return `
        <div class="system-core">
          <div class="system-core-head">
            <span class="system-core-name">N${index + 1}</span>
            <span class="system-core-val num">${fmtPct(frac, 0)}</span>
          </div>
          ${systemBarHTML({
            fraction: frac,
            tone: usageTone(frac),
            cls: 'system-bar-sm',
            label: `Núcleo ${index + 1}: ${fmtPct(frac, 0)}`,
            animated: true,
          })}
        </div>`;
    })
    .join('');
  return `
    <section class="panel system-panel glass" aria-labelledby="systemCpuTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="systemCpuTitle">CPU y carga</h3>
        <span class="panel-caption num">${coreCount > 0 ? fmtCount(coreCount, 'núcleo', 'núcleos') : 'CPU'}</span>
      </div>
      <div class="system-metric-head">
        <div class="system-metric-main">
          <span class="system-metric-value num">${usage == null ? '—' : fmtPct(usage, 1)}</span>
          <span class="system-metric-sub">${usage == null ? 'Uso no disponible' : 'Uso medio muestreado'}</span>
        </div>
        ${
          temp != null
            ? `<div class="system-metric-side"><span class="system-badge">${icon('thermo', 13)}${fmtDec(temp, 1)} °C</span></div>`
            : ''
        }
      </div>
      ${
        usage == null
          ? ''
          : systemBarHTML({
              fraction: usage,
              tone,
              cls: 'system-bar-lg cpu',
              label: `Uso de CPU: ${fmtPct(usage, 1)}`,
              animated: true,
            })
      }
      <div class="system-load">
        <span class="system-sub-label">Carga media</span>
        <div class="system-load-grid" role="list" aria-label="Carga media de 1, 5 y 15 minutos">
          ${[['1 min', load[0]], ['5 min', load[1]], ['15 min', load[2]]]
            .map(
              ([label, value]) =>
                `<div class="system-load-item" role="listitem"><span class="system-load-value num">${fmtDec(value, 2)}</span><span class="system-load-key">${label}</span></div>`,
            )
            .join('')}
        </div>
      </div>
      ${
        cores.length
          ? `<div class="system-cores-wrap">
              <div class="system-cores-head">
                <span class="system-sub-label">Por núcleo</span>
                <span class="system-core-count num">${fmtCount(cores.length, 'núcleo', 'núcleos')}</span>
              </div>
              <div class="system-cores">${coreRows}</div>
            </div>`
          : ''
      }
      ${
        cpu.model || speedText
          ? `<p class="system-model-line">
              ${cpu.model ? `<span class="system-model-name">${esc(cpu.model)}</span>` : ''}
              ${speedText ? `<span class="system-model-speed num">${esc(speedText)}</span>` : ''}
            </p>`
          : ''
      }
    </section>`;
}

function systemMemoryHTML(payload) {
  const mem = payload.memory || {};
  if (mem.available === false) {
    return `
      <section class="panel system-panel glass" aria-labelledby="systemMemTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="systemMemTitle">Memoria</h3></div>
        ${systemUnavailableHTML('No se pudo leer la memoria de este sistema.')}
      </section>`;
  }
  const total = systemNum(mem.totalBytes, 0);
  const used = systemNum(mem.usedBytes, 0);
  const available = systemNum(mem.availableBytes, 0);
  const pct = systemStoredPct(mem);
  const swapTotal = systemNum(mem.swapTotalBytes, 0);
  const swapUsed = systemNum(mem.swapUsedBytes, 0);
  const swapPct =
    mem.swapUsedPct != null && Number.isFinite(Number(mem.swapUsedPct))
      ? clamp(Number(mem.swapUsedPct), 0, 1)
      : swapTotal > 0
        ? clamp(swapUsed / swapTotal, 0, 1)
        : 0;
  const miniItems = [
    ['Disponible', fmtBytes(mem.availableBytes)],
    ['Libre', fmtBytes(mem.freeBytes)],
    ['Caché', fmtBytes(mem.cachedBytes)],
    ['Buffers', fmtBytes(mem.buffersBytes)],
  ];
  return `
    <section class="panel system-panel glass" aria-labelledby="systemMemTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="systemMemTitle">Memoria</h3>
        <span class="panel-caption">RAM</span>
      </div>
      <div class="system-metric-head">
        <div class="system-metric-main">
          <span class="system-metric-value num">${fmtPct(pct, 1)}</span>
          <span class="system-metric-sub num">${fmtBytes(used)} de ${fmtBytes(total)} usados</span>
        </div>
        <div class="system-metric-side"><span class="system-badge num">${fmtBytes(available)} disp.</span></div>
      </div>
      ${systemBarHTML({
        fraction: pct,
        tone: usageTone(pct),
        cls: 'mem',
        label: `Memoria usada: ${fmtPct(pct, 1)} (${fmtBytes(used)} de ${fmtBytes(total)})`,
        animated: true,
      })}
      <dl class="system-mini-grid">
        ${miniItems
          .map(
            ([label, value]) =>
              `<div class="system-mini-item"><dt>${esc(label)}</dt><dd class="num">${esc(value)}</dd></div>`,
          )
          .join('')}
      </dl>
      ${
        swapTotal > 0
          ? `<div class="system-swap">
              <div class="system-swap-head">
                <span class="system-sub-label">Swap</span>
                <span class="system-swap-meta num">${fmtBytes(swapUsed)} de ${fmtBytes(swapTotal)} · ${fmtPct(swapPct, 1)}</span>
              </div>
              ${systemBarHTML({
                fraction: swapPct,
                tone: usageTone(swapPct),
                cls: 'system-bar-sm swap',
                label: `Swap usada: ${fmtPct(swapPct, 1)}`,
                animated: true,
              })}
            </div>`
          : '<p class="system-note">Sin swap configurada.</p>'
      }
    </section>`;
}

function systemStorageHTML(payload) {
  const storage = payload.storage || {};
  if (storage.available === false) {
    return `
      <section class="panel system-panel glass" aria-labelledby="systemStorageTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="systemStorageTitle">Almacenamiento</h3></div>
        ${systemUnavailableHTML('No se pudo leer el almacenamiento de la VM.')}
      </section>`;
  }
  const items = Array.isArray(storage.items) ? storage.items.filter((item) => item && typeof item === 'object') : [];
  const rows = items
    .map((item) => {
      const pct = systemStoredPct(item);
      const mount = item.mount || '—';
      const sub = [item.device, item.filesystem].filter(Boolean).join(' · ');
      return `
        <div class="system-disk">
          <div class="system-disk-head">
            <span class="system-disk-mount">${esc(mount)}</span>
            <span class="system-disk-pct num">${fmtPct(pct, 1)}</span>
          </div>
          ${systemBarHTML({
            fraction: pct,
            tone: usageTone(pct),
            cls: 'storage',
            label: `Uso de ${mount}: ${fmtPct(pct, 1)}`,
            animated: true,
          })}
          <div class="system-disk-meta num">
            <span>${fmtBytes(item.usedBytes)} de ${fmtBytes(item.totalBytes)}</span>
            <span>${fmtBytes(item.availableBytes)} libres</span>
          </div>
          ${sub ? `<div class="system-disk-sub">${esc(sub)}</div>` : ''}
        </div>`;
    })
    .join('');
  return `
    <section class="panel system-panel glass" aria-labelledby="systemStorageTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="systemStorageTitle">Almacenamiento</h3>
        <span class="panel-caption num">${items.length ? fmtCount(items.length, 'punto de montaje', 'puntos de montaje') : 'Sin datos'}</span>
      </div>
      ${rows || '<p class="system-empty-line">Sin sistemas de archivos disponibles.</p>'}
    </section>`;
}

function systemNetworkHTML(payload) {
  const net = payload.network || {};
  if (net.available === false) {
    return `
      <section class="panel system-panel glass" aria-labelledby="systemNetTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="systemNetTitle">Red</h3></div>
        ${systemUnavailableHTML('No se pudo leer la red de la VM.')}
      </section>`;
  }
  const interfaces = Array.isArray(net.interfaces) ? net.interfaces.filter((item) => item && typeof item === 'object') : [];
  const ports = Array.isArray(net.listeningPorts)
    ? [...new Set(net.listeningPorts.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 65535))].sort((a, b) => a - b)
    : [];
  const ifRows = interfaces
    .map((iface) => {
      const state = interfaceState(iface.state);
      const addresses = Array.isArray(iface.addresses) ? iface.addresses.filter(Boolean) : [];
      return `
        <div class="system-net-if">
          <div class="system-net-head">
            <span class="system-net-name">${esc(iface.name || 'interfaz')}</span>
            <span class="system-state-pill ${state.tone}"><span class="system-state-dot ${state.tone}" aria-hidden="true"></span>${esc(state.label)}</span>
          </div>
          ${
            addresses.length
              ? `<div class="system-net-addrs">${addresses.map((addr) => `<span class="system-addr-chip num">${esc(addr)}</span>`).join('')}</div>`
              : '<span class="system-net-addrs system-empty-line">Sin direcciones</span>'
          }
          <div class="system-net-rates num">
            <span class="system-net-rate"><span class="system-rate-key">RX</span>${fmtBytes(iface.rxBytes)}</span>
            <span class="system-net-rate"><span class="system-rate-key">TX</span>${fmtBytes(iface.txBytes)}</span>
          </div>
        </div>`;
    })
    .join('');
  return `
    <section class="panel system-panel glass" aria-labelledby="systemNetTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="systemNetTitle">Red</h3>
        <span class="panel-caption num">${interfaces.length ? fmtCount(interfaces.length, 'interfaz', 'interfaces') : 'Sin datos'}</span>
      </div>
      ${ifRows ? `<div class="system-net-list">${ifRows}</div>` : '<p class="system-empty-line">Sin interfaces de red disponibles.</p>'}
      <div class="system-ports-block">
        <span class="system-sub-label">Puertos a la escucha</span>
        ${
          ports.length
            ? `<div class="system-ports">${ports.map((port) => `<span class="system-port-chip num">${port}</span>`).join('')}</div>`
            : '<span class="system-empty-line">Sin puertos TCP en escucha.</span>'
        }
      </div>
    </section>`;
}

function systemServicesHTML(payload) {
  const services = payload.services || {};
  if (services.available === false) {
    return `
      <section class="panel system-panel glass" aria-labelledby="systemServicesTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="systemServicesTitle">Servicios</h3><span class="panel-caption">systemd</span></div>
        ${systemUnavailableHTML('Los servicios systemd no están disponibles en este host.')}
      </section>`;
  }
  const items = sortServices(services.items);
  const failedInItems = items.filter((item) => serviceState(item.active, item.sub).tone === 'danger').length;
  const runningInItems = items.filter((item) => serviceState(item.active, item.sub).tone === 'ok').length;
  const failed =
    services.failed != null && Number.isFinite(Number(services.failed))
      ? Math.max(0, Math.round(Number(services.failed)))
      : failedInItems;
  const running =
    services.running != null && Number.isFinite(Number(services.running))
      ? Math.max(0, Math.round(Number(services.running)))
      : runningInItems;
  const rows = items
    .map((item) => {
      const state = serviceState(item.active, item.sub);
      const name = item.name || 'unidad';
      return `
        <li class="system-service ${state.tone}" title="${esc(`${name} · ${item.active || '—'}/${item.sub || '—'}`)}">
          <span class="system-state-dot ${state.tone}" aria-hidden="true"></span>
          <span class="system-service-name">${esc(name)}</span>
          <span class="system-service-state">${esc(state.label)}</span>
        </li>`;
    })
    .join('');
  return `
    <section class="panel system-panel glass" aria-labelledby="systemServicesTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="systemServicesTitle">Servicios</h3>
        <span class="panel-caption">systemd</span>
      </div>
      <div class="system-counters">
        <div class="system-counter ${running > 0 ? 'ok' : 'muted'}">
          <span class="system-counter-value num">${fmtInt(running)}</span>
          <span class="system-counter-label">${running === 1 ? 'activo' : 'activos'}</span>
        </div>
        <div class="system-counter ${failed > 0 ? 'danger' : 'muted'}">
          <span class="system-counter-value num">${fmtInt(failed)}</span>
          <span class="system-counter-label">${failed === 1 ? 'fallido' : 'fallidos'}</span>
        </div>
      </div>
      ${rows ? `<ul class="system-service-list">${rows}</ul>` : '<p class="system-empty-line">Sin unidades supervisadas.</p>'}
    </section>`;
}

function systemProcessesHTML(payload) {
  const proc = payload.processes || {};
  if (proc.available === false) {
    return `
      <section class="panel system-panel glass" aria-labelledby="systemProcTitle">
        <div class="panel-head-row"><h3 class="panel-title" id="systemProcTitle">Procesos</h3></div>
        ${systemUnavailableHTML('No se pudo leer la lista de procesos de la VM.')}
      </section>`;
  }
  const top = topProcesses(proc.top, 5);
  const total =
    proc.total != null && Number.isFinite(Number(proc.total)) ? Math.max(0, Math.round(Number(proc.total))) : top.length;
  const maxRss = Math.max(0, ...top.map((item) => systemNum(item.rssBytes, 0)));
  const rows = top
    .map((item) => {
      const frac = maxRss > 0 ? clamp(systemNum(item.rssBytes, 0) / maxRss, 0, 1) : 0;
      const name = item.name || 'proceso';
      return `
        <div class="system-process">
          <div class="system-process-head">
            <span class="system-process-name" title="${esc(name)}">${esc(name)}</span>
            <span class="system-process-pid num">PID ${esc(item.pid ?? '—')}</span>
            <span class="system-process-rss num">${fmtBytes(item.rssBytes)}</span>
          </div>
          ${systemBarHTML({ fraction: frac, cls: 'system-bar-xs proc', hidden: true, animated: true })}
        </div>`;
    })
    .join('');
  return `
    <section class="panel system-panel glass" aria-labelledby="systemProcTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="systemProcTitle">Procesos</h3>
        <span class="panel-caption num">${fmtCount(total, 'proceso', 'procesos')}${top.length ? ` · top ${top.length} por RSS` : ''}</span>
      </div>
      ${rows ? `<div class="system-process-list">${rows}</div>` : '<p class="system-empty-line">Sin procesos visibles.</p>'}
    </section>`;
}

function systemBridgeHTML(payload) {
  const bridge = payload.bridge || {};
  const tokenProtected = bridge.tokenProtected === true;
  const facts = [
    ['PID', esc(bridge.pid ?? '—')],
    ['Versión', esc(bridge.version || '—')],
    ['Node', esc(bridge.nodeVersion || '—')],
    ['Uptime', esc(fmtUptimeCompact(bridge.uptimeSeconds))],
    ['Memoria RSS', esc(fmtBytes(bridge.rssBytes))],
  ];
  return `
    <section class="panel system-panel glass" aria-labelledby="systemBridgeTitle">
      <div class="panel-head-row">
        <h3 class="panel-title" id="systemBridgeTitle">Bridge</h3>
        <span class="panel-caption">Cauce Bridge</span>
      </div>
      <dl class="system-bridge">
        ${facts
          .map(
            ([label, value]) =>
              `<div class="system-bridge-item"><dt>${esc(label)}</dt><dd class="num">${value}</dd></div>`,
          )
          .join('')}
        <div class="system-bridge-item">
          <dt>Token protegido</dt>
          <dd class="${tokenProtected ? 'ok' : 'warn'}">${tokenProtected ? `${icon('lock', 13)}<span>Sí</span>` : '<span>No</span>'}</dd>
        </div>
      </dl>
    </section>`;
}

function sistemaSkeletonHTML() {
  return `
    ${sistemaHeaderHTML('Cargando datos…', { refreshing: true })}
    <div class="panel skeleton-panel glass" aria-hidden="true">
      <div class="skeleton skeleton-line w40"></div>
      <div class="skeleton skeleton-line tall w65" style="height:54px"></div>
      <div class="skeleton skeleton-line w80"></div>
      <div class="skeleton skeleton-line w65"></div>
    </div>
    ${[1, 2, 3]
      .map(
        () => `
      <div class="panel skeleton-panel glass" aria-hidden="true">
        <div class="skeleton skeleton-line w40"></div>
        <div class="skeleton skeleton-block" style="height:96px"></div>
      </div>`,
      )
      .join('')}`;
}

function renderSistema() {
  const ds = dataState.sistema;
  const content = document.getElementById('sistemaContent');
  const scroller = screenEls.sistema;
  const scroll = scroller?.scrollTop || 0;
  const refreshing = state.sistemaRefreshing || ds.loading;

  if (!ds.snapshot) {
    if (ds.error) {
      content.innerHTML = `
        ${sistemaHeaderHTML('Sin datos disponibles', { refreshing: false })}
        ${errorPanelHTML({
          title: 'No se pudieron cargar los datos del sistema',
          text: ds.error,
          actions: screenErrorActions('sistema'),
        })}`;
    } else {
      content.innerHTML = sistemaSkeletonHTML();
    }
    ds.rendered = true;
    if (scroller) scroller.scrollTop = scroll;
    return;
  }

  const payload = ds.snapshot;
  const host = payload.host || {};
  const offline = !!ds.error;
  const subtitle = `Tu VM en vivo${host.hostname ? ` · ${host.hostname}` : ''}`;
  const generatedAt = systemNum(payload.generatedAt, Date.now());
  let footText;
  if (offline) {
    footText =
      state.mode === 'live'
        ? `Sin conexión · últimos datos de ${fmtRelative(generatedAt, Date.now())}`
        : 'Sin conexión · últimos datos de ejemplo';
  } else if (state.mode === 'demo') {
    footText = state.sistemaDemoStamp
      ? 'Actualizado ahora · datos de ejemplo'
      : 'Datos de ejemplo · observabilidad de la VM';
  } else {
    footText = `Actualizado ${fmtRelative(generatedAt, Date.now())} · en vivo${state.latencyMs ? ` · ${state.latencyMs} ms` : ''}`;
  }

  content.innerHTML = `
    ${sistemaHeaderHTML(subtitle, { refreshing })}
    ${
      offline
        ? `<div class="offline-strip system-offline" role="status">
            <span class="offline-dot" aria-hidden="true"></span>
            <span class="system-offline-text">No se pudo actualizar · ${esc(ds.error)}</span>
            <button class="btn-soft" type="button" data-action="retry-sistema">Reintentar</button>
          </div>`
        : ''
    }
    ${systemHeroHTML(payload)}
    ${systemCpuHTML(payload)}
    ${systemMemoryHTML(payload)}
    ${systemStorageHTML(payload)}
    ${systemNetworkHTML(payload)}
    ${systemServicesHTML(payload)}
    ${systemProcessesHTML(payload)}
    ${systemBridgeHTML(payload)}
    <p class="data-foot">${esc(footText)}</p>`;

  ds.rendered = true;
  if (scroller) scroller.scrollTop = scroll;
}

function patchSistemaRefreshButton(spinning) {
  const btn = $('#sistemaContent [data-action="refresh-sistema"]');
  if (!btn) return;
  btn.classList.toggle('is-spinning', spinning);
  btn.disabled = spinning;
  btn.setAttribute('aria-label', spinning ? 'Actualizando datos del sistema' : 'Actualizar datos del sistema');
  if (spinning) btn.setAttribute('aria-busy', 'true');
  else btn.removeAttribute('aria-busy');
}

function ensureSistema() {
  const mk = currentModeKey();
  const ds = dataState.sistema;
  if (ds.modeKey !== mk) {
    ds.modeKey = mk;
    ds.snapshot = null;
    ds.error = null;
    ds.loading = false;
    ds.rendered = false;
    ds.updatedAt = null;
    state.sistemaRefreshing = false;
  }
  if (!ds.snapshot && !ds.error) {
    if (!ds.loading) {
      loadSistema({ force: false });
    } else {
      renderSistema();
    }
    return;
  }
  if (!ds.rendered) renderSistema();
  if (
    state.mode === 'live' &&
    ds.snapshot &&
    !ds.loading &&
    !state.sistemaRefreshing &&
    Date.now() - (ds.updatedAt || 0) > 1200
  ) {
    refreshSistema({ auto: true });
  }
}

async function loadSistema({ force = false } = {}) {
  const mk = currentModeKey();
  const ds = dataState.sistema;
  const reqToken = ++sistemaReqToken;
  ds.modeKey = mk;
  ds.loading = true;
  ds.error = null;
  ds.rendered = false;
  renderSistema();
  try {
    const payload = await loadSystem({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, force });
    if (reqToken !== sistemaReqToken || dataState.sistema.modeKey !== mk) return;
    const cur = dataState.sistema;
    cur.snapshot = payload;
    cur.loading = false;
    cur.error = null;
    cur.rendered = false;
    cur.updatedAt = Date.now();
    if (state.mode === 'live') state.liveOk = true;
    renderSistema();
  } catch (err) {
    if (reqToken !== sistemaReqToken || dataState.sistema.modeKey !== mk) return;
    const cur = dataState.sistema;
    cur.loading = false;
    cur.error = friendlyError(err, ERROR_FALLBACK.sistema);
    cur.rendered = false;
    if (state.mode === 'live') state.liveOk = false;
    renderSistema();
  }
}

async function refreshSistema({ auto = false } = {}) {
  if (state.sistemaRefreshing) return;
  const ds = dataState.sistema;
  if (!ds.snapshot) {
    if (!ds.loading) await loadSistema({ force: true });
    return;
  }
  if (ds.loading) return;
  if (!auto) haptic(3);
  state.sistemaRefreshing = true;
  const reqToken = ++sistemaReqToken;
  const mk = currentModeKey();
  patchSistemaRefreshButton(true);
  if (state.mode === 'demo') {
    await delay(420);
    if (reqToken !== sistemaReqToken) return;
    try {
      const payload = await loadSystem({ mode: 'demo', force: true });
      if (reqToken !== sistemaReqToken) return;
      ds.snapshot = payload;
      ds.error = null;
      ds.updatedAt = Date.now();
      state.sistemaDemoStamp = Date.now();
    } catch (err) {
      if (reqToken !== sistemaReqToken) return;
      ds.error = friendlyError(err, ERROR_FALLBACK.sistema);
    }
    state.sistemaRefreshing = false;
    renderSistema();
    return;
  }
  try {
    const payload = await loadSystem({ mode: 'live', baseUrl: state.baseUrl, token: state.token, force: true });
    if (reqToken !== sistemaReqToken || currentModeKey() !== mk) return;
    const cur = dataState.sistema;
    cur.snapshot = payload;
    cur.error = null;
    cur.loading = false;
    cur.rendered = false;
    cur.updatedAt = Date.now();
    state.liveOk = true;
  } catch (err) {
    if (reqToken !== sistemaReqToken || currentModeKey() !== mk) return;
    const cur = dataState.sistema;
    cur.error = friendlyError(err, ERROR_FALLBACK.sistema);
    cur.rendered = false;
    state.liveOk = false;
  } finally {
    if (reqToken === sistemaReqToken) state.sistemaRefreshing = false;
  }
  if (reqToken === sistemaReqToken && currentModeKey() === mk) renderSistema();
}

/* ============================================================
   AJUSTES
   ============================================================ */

function switchHTML({ checked, action, label, disabled = false }) {
  return `<button class="switch" type="button" role="switch" aria-checked="${checked}" aria-label="${esc(label)}" data-action="${action}"${disabled ? ' disabled' : ''}><span class="switch-track"><span class="switch-knob"></span></span></button>`;
}

function renderAjustes() {
  const content = document.getElementById('ajustesContent');
  const scroller = screenEls.ajustes;
  const scroll = scroller?.scrollTop || 0;
  const note = settingsNoteInfo();
  const conn = connStatusInfo();
  const isDemo = state.mode === 'demo';
  const refreshOpts = [
    [5, '5 s'],
    [15, '15 s'],
    [30, '30 s'],
    [0, 'Manual'],
  ];
  const serverText = state.baseUrl ? state.baseUrl.replace(/^https?:\/\//, '') : 'Ninguno';

  content.innerHTML = `
    <header class="large-header">
      <div>
        <h2 class="large-title" id="ajustesTitle">Ajustes</h2>
        <p class="header-sub">Cauce en tu red local</p>
      </div>
    </header>

    <section class="settings-group" aria-labelledby="setConexion">
      <h3 class="settings-title" id="setConexion">Conexión</h3>
      <div class="panel settings-panel glass">
        <div class="set-row">
          <div class="set-main">
            <span class="set-label">Estado</span>
            <span class="set-sub">${isDemo ? 'Datos sintéticos incluidos en la app' : 'Bridge de OpenCode en tu red'}</span>
          </div>
          <span class="conn-status ${conn.cls}" id="connStatus"><span class="pulse-dot" aria-hidden="true"></span>${esc(conn.text)}</span>
        </div>
        <div class="set-row">
          <div class="set-main">
            <span class="set-label">Servidor</span>
            <span class="set-sub">Dirección del bridge</span>
          </div>
          <span class="set-value" id="serverValue">${esc(serverText)}</span>
        </div>
        <div class="set-row">
          <div class="set-main">
            <span class="set-label">Usar datos de ejemplo</span>
            <span class="set-sub">No requiere conexión ni red</span>
          </div>
          ${switchHTML({ checked: isDemo, action: 'toggle-demo', label: 'Usar datos de ejemplo' })}
        </div>
        <div class="set-row col">
          <div class="set-main">
            <span class="set-label">Actualizar cada</span>
            <span class="set-sub">Solo se aplica al modo en vivo</span>
          </div>
          <div class="seg-mini compact wide" role="radiogroup" aria-label="Frecuencia de actualización">
            ${refreshOpts
              .map(
                ([val, label]) =>
                  `<button type="button" role="radio" aria-checked="${state.refreshEvery === val}" tabindex="${state.refreshEvery === val ? 0 : -1}" data-action="set-refresh" data-interval="${val}">${label}</button>`,
              )
              .join('')}
          </div>
        </div>
        <div class="set-row action-row">
          <button class="btn-soft" type="button" data-action="check-now" id="checkNowBtn"${state.settingsBusy === 'check' ? ' disabled' : ''}>${state.settingsBusy === 'check' ? '<span class="spinner dark" aria-hidden="true"></span>Comprobando…' : `${icon('refresh', 15)}Comprobar ahora`}</button>
          <button class="btn-soft" type="button" data-action="edit-connection">${icon('link', 15)}Editar conexión</button>
        </div>
        <p class="set-note${note.tone ? ` ${note.tone}` : ''}" id="connNote" role="status">${esc(note.text)}</p>
      </div>
    </section>

    <section class="settings-group" aria-labelledby="setObjetivo" id="goalSection">
      <h3 class="settings-title" id="setObjetivo">Objetivo</h3>
      <div class="panel settings-panel glass">
        <div class="set-row">
          <div class="set-main">
            <span class="set-label">Objetivo mensual</span>
            <span class="set-sub">Tope de tokens al mes</span>
          </div>
          <div class="goal-controls">
            <button class="step-btn" type="button" data-action="goal-dec" aria-label="Bajar objetivo mensual"${state.goal <= 100 ? ' disabled' : ''}>${icon('minus', 17)}</button>
            <span class="goal-value num" id="goalValue" aria-live="polite">${fmtInt(state.goal)} M</span>
            <button class="step-btn" type="button" data-action="goal-inc" aria-label="Subir objetivo mensual"${state.goal >= 3000 ? ' disabled' : ''}>${icon('plus', 17)}</button>
          </div>
        </div>
        <p class="set-note">Se usa para la Marea del mes en Análisis.</p>
      </div>
    </section>

    <section class="settings-group" aria-labelledby="setApariencia">
      <h3 class="settings-title" id="setApariencia">Apariencia</h3>
      <div class="panel settings-panel glass">
        <div class="set-row col">
          <div class="set-main">
            <span class="set-label">Tema</span>
            <span class="set-sub">Marea: océano nocturno. Amanecer: niebla de sal y coral.</span>
          </div>
          <div class="seg-mini wide" role="radiogroup" aria-label="Tema de la app">
            <button type="button" role="radio" aria-checked="${state.theme === 'dark'}" tabindex="${state.theme === 'dark' ? 0 : -1}" data-action="set-theme" data-theme="dark">${icon('moon', 14)}Marea</button>
            <button type="button" role="radio" aria-checked="${state.theme === 'light'}" tabindex="${state.theme === 'light' ? 0 : -1}" data-action="set-theme" data-theme="light">${icon('sun', 14)}Amanecer</button>
          </div>
        </div>
      </div>
    </section>

    <section class="settings-group" aria-labelledby="setInteraccion">
      <h3 class="settings-title" id="setInteraccion">Interacción</h3>
      <div class="panel settings-panel glass">
        <div class="set-row">
          <div class="set-main">
            <span class="set-label">Respuesta háptica</span>
            <span class="set-sub">Vibración breve al mover El Cauce y el reloj de marea.</span>
          </div>
          ${switchHTML({ checked: state.haptics, action: 'toggle-haptics', label: 'Respuesta háptica' })}
        </div>
        <div class="set-row">
          <div class="set-main">
            <span class="set-label">Movimiento</span>
            <span class="set-sub">Corrientes, oleaje y transiciones animadas.</span>
          </div>
          ${switchHTML({ checked: effectiveMotion(), action: 'toggle-motion', label: 'Movimiento', disabled: motionQuery.matches })}
        </div>
        <p class="set-note motion-system-note" id="motionSystemNote"${motionQuery.matches ? '' : ' hidden'}>Reduce Motion está activo en el sistema.</p>
      </div>
    </section>

    <section class="settings-group" aria-labelledby="setPrivacidad">
      <h3 class="settings-title" id="setPrivacidad">Privacidad</h3>
      <div class="panel settings-panel glass">
        <div class="privacy-block">
          <span class="privacy-lock" aria-hidden="true">${icon('lock', 15)}</span>
          <div>
            <p class="privacy-copy">Cauce lee tu base de datos de OpenCode en modo solo lectura. Los prompts y el contenido de los mensajes nunca salen de tu equipo.</p>
            <p class="privacy-copy">Los datos viajan solo por tu red local.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="settings-group" aria-labelledby="setAcerca">
      <h3 class="settings-title" id="setAcerca">Acerca de</h3>
      <div class="panel settings-panel glass">
        <div class="about-version">
          <span class="about-name">Cauce 1.0</span>
          <span class="about-requires">Requiere iOS 26 o posterior</span>
        </div>
        <a class="set-link" href="https://github.com/arroyo4646-ux/cauce" target="_blank" rel="noopener noreferrer">
          Repositorio en GitHub
          ${icon('external', 15)}
        </a>
        <button class="set-link" type="button" data-action="view-intro">
          Ver la introducción
          ${icon('chevronRight', 15)}
        </button>
        <button class="set-danger" type="button" data-action="reset-onboarding">${icon('reset', 16)}Volver a la introducción</button>
      </div>
    </section>
    <p class="data-foot">Cauce · vista previa de diseño en HTML</p>`;

  applyMotionUI();
  if (scroller) scroller.scrollTop = scroll;
}

async function checkNow() {
  if (state.settingsBusy) return;
  state.settingsBusy = 'check';
  patchCheckButton();
  let note;
  if (state.mode === 'demo') {
    await delay(520);
    note = { tone: '', text: 'Los datos de ejemplo están listos. No se ha consultado ningún servidor.' };
  } else {
    try {
      const res = await pingBridge(state.baseUrl, state.token, 2500);
      state.latencyMs = res.latencyMs;
      state.health = res.health;
      state.liveOk = true;
      note = {
        tone: 'success',
        text: `Bridge en línea · ${res.latencyMs} ms · ${res.health?.opencode?.connected ? 'OpenCode conectado' : 'base de datos no disponible'}.`,
      };
    } catch (err) {
      state.liveOk = false;
      note = { tone: 'error', text: err?.message || 'No se pudo contactar con el bridge.' };
    }
  }
  state.settingsBusy = null;
  state.settingsNote = note;
  patchCheckButton();
  updateSettingsNote();
  updateConnStatus();
}

function patchCheckButton() {
  const btn = document.getElementById('checkNowBtn');
  if (!btn) return;
  const busy = state.settingsBusy === 'check';
  btn.disabled = busy;
  btn.innerHTML = busy ? '<span class="spinner dark" aria-hidden="true"></span>Comprobando…' : `${icon('refresh', 15)}Comprobar ahora`;
}

function adjustGoal(delta) {
  const next = clampGoal(state.goal + delta);
  if (next === state.goal) return;
  state.goal = next;
  writeStorage('cauce.goal', String(next));
  const gv = document.getElementById('goalValue');
  if (gv) gv.textContent = `${fmtInt(next)} M`;
  const dec = $('#ajustesContent [data-action="goal-dec"]');
  const inc = $('#ajustesContent [data-action="goal-inc"]');
  if (dec) dec.disabled = next <= 100;
  if (inc) inc.disabled = next >= 3000;
  updateBudgetPanel();
  haptic(3);
}

function toggleHaptics() {
  state.haptics = !state.haptics;
  writeStorage('cauce.haptics', state.haptics ? '1' : '0');
  const sw = $('#ajustesContent [data-action="toggle-haptics"]');
  if (sw) sw.setAttribute('aria-checked', String(state.haptics));
  if (state.haptics) haptic(5);
}

function setRefreshEvery(value) {
  const num = Number(value);
  if (![5, 15, 30, 0].includes(num)) return;
  state.refreshEvery = num;
  writeStorage('cauce.refresh', String(num));
  $$('#ajustesContent [data-action="set-refresh"]').forEach((btn) => {
    const checked = Number(btn.dataset.interval) === num;
    btn.setAttribute('aria-checked', String(checked));
    btn.tabIndex = checked ? 0 : -1;
  });
  configureAutoRefresh();
}

async function handleDemoToggle() {
  if (state.settingsBusy) return;
  if (state.mode === 'demo') {
    if (state.baseUrl) {
      state.settingsBusy = 'connect';
      state.settingsNote = { tone: '', text: 'Conectando con el bridge…' };
      updateSettingsNote();
      try {
        const ping = await pingBridge(state.baseUrl, state.token, 3000);
        state.mode = 'live';
        state.latencyMs = ping.latencyMs;
        state.health = ping.health;
        state.liveOk = true;
        state.bridgeDetected = false;
        state.userChangedMode = true;
        state.settingsNote = null;
        invalidateAllData();
        updateBridgeNote();
        configureAutoRefresh();
        if (state.screen === 'ajustes') renderAjustes();
      } catch (err) {
        state.settingsBusy = null;
        state.settingsNote = { tone: 'error', text: `No se pudo conectar con ${state.baseUrl}: ${err?.message || 'error de red'}` };
        updateSettingsNote();
        state.settingsBusy = null;
      }
      return;
    }
    openConnectionSheet('settings');
    return;
  }
  enterDemo({ go: false });
  if (state.screen === 'ajustes') renderAjustes();
}

function scrollToGoalSection() {
  const section = document.getElementById('goalSection');
  const scroller = screenEls.ajustes;
  if (section && scroller) {
    const target = Math.max(0, section.offsetTop - 70);
    scroller.scrollTop = target;
  }
  const btn = $('#ajustesContent [data-action="goal-dec"]');
  if (btn) btn.focus({ preventScroll: true });
}

function configureAutoRefresh() {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
  if (state.mode !== 'live' || !state.refreshEvery) return;
  autoRefreshTimer = setInterval(async () => {
    if (document.hidden || state.sheet.open || state.dialogOpen) return;
    if (state.screen === 'ahora' && !state.ahoraRefreshing) {
      await refreshAhora();
    } else if (state.screen === 'analisis' && !dataState.analisis.loading) {
      fetchAnalisis(state.analisisRange, { force: true, animateFrom: null, sweep: false });
    } else if (state.screen === 'sesiones' && !dataState.sesiones.loading) {
      try {
        const snap = await loadSnapshot({ mode: 'live', baseUrl: state.baseUrl, token: state.token, range: 'all', force: true });
        dataState.sesiones.snapshot = snap;
        dataState.sesiones.rendered = false;
        if (state.screen === 'sesiones') renderSesiones();
      } catch {
        /* keep last data */
      }
    } else if (state.screen === 'sistema' && !dataState.sistema.loading && !state.sistemaRefreshing) {
      await refreshSistema({ auto: true });
    }
  }, state.refreshEvery * 1000);
}

/* ============================================================
   Overlays: connection sheet + confirm dialog
   ============================================================ */

function focusableIn(container) {
  return $$(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    container,
  ).filter((el) => !el.hidden && el.offsetParent !== null && !el.closest('[hidden]'));
}

function setBackgroundInert(inert) {
  overlayInertApplied = inert;
  screensEl.inert = inert;
  tabbarEl.inert = inert || !TABS.includes(state.screen);
  tabbarEl.setAttribute('aria-hidden', String(tabbarEl.inert));
  stageEl.querySelector('.manifest')?.toggleAttribute('inert', false);
}

function resetSheetForm() {
  const form = document.getElementById('connectionForm');
  form?.reset();
  const url = document.getElementById('connUrl');
  const token = document.getElementById('connToken');
  if (url) {
    url.value = state.baseUrl || 'http://192.168.1.42:8787';
    url.removeAttribute('aria-invalid');
  }
  if (token) token.value = '';
  const err = document.getElementById('connError');
  if (err) err.hidden = true;
  const errText = document.getElementById('connErrorText');
  if (errText) errText.textContent = 'No se pudo conectar con el bridge. En la vista previa puedes explorar con datos de ejemplo.';
  setSheetBusy(false);
}

function setSheetBusy(busy) {
  state.sheet.busy = busy;
  const submit = document.getElementById('connSubmit');
  const spinner = document.getElementById('connSpinner');
  const text = document.getElementById('connSubmitText');
  const url = document.getElementById('connUrl');
  const token = document.getElementById('connToken');
  if (submit) submit.disabled = busy;
  if (spinner) spinner.hidden = !busy;
  if (text) text.textContent = busy ? 'Probando…' : 'Probar y entrar';
  if (url) url.readOnly = busy;
  if (token) token.readOnly = busy;
}

function showSheetError(message, { focusField = false } = {}) {
  const err = document.getElementById('connError');
  const errText = document.getElementById('connErrorText');
  if (errText) errText.textContent = message;
  if (err) {
    err.hidden = false;
    const btn = document.getElementById('connExploreBtn');
    if (btn && state.sheet.context === 'settings') {
      // same recovery action: close and use demo
      btn.textContent = 'Explorar con datos de ejemplo';
    }
  }
  if (focusField) {
    const urlInput = document.getElementById('connUrl');
    if (urlInput) {
      urlInput.setAttribute('aria-invalid', 'true');
      urlInput.focus();
    }
  } else if (err) {
    if (!err.hasAttribute('tabindex')) err.setAttribute('tabindex', '-1');
    err.focus({ preventScroll: true });
  }
}

function openConnectionSheet(context = 'onboarding', trigger = null) {
  if (state.sheet.open) return;
  state.sheet.open = true;
  state.sheet.context = context;
  state.settingsBusy = null;
  sheetTrigger = trigger || document.activeElement;
  const layer = document.getElementById('connectionLayer');
  resetSheetForm();
  layer.hidden = false;
  layer.removeAttribute('inert');
  setBackgroundInert(true);
  syncChartActivity();
  // Force style flush so the slide-up transition starts from the hidden state,
  // without depending on the next animation frame to focus the field.
  void layer.offsetWidth;
  layer.classList.add('is-open');
  const url = document.getElementById('connUrl');
  if (url) {
    url.focus({ preventScroll: true });
    url.select();
  }
}

function closeConnectionSheet({ restoreFocus = true } = {}) {
  if (!state.sheet.open) return;
  state.sheet.open = false;
  const layer = document.getElementById('connectionLayer');
  layer.classList.remove('is-open');
  setBackgroundInert(false);
  syncChartActivity();
  const dur = effectiveMotion() ? 320 : 0;
  setTimeout(() => {
    if (!state.sheet.open) {
      layer.hidden = true;
      layer.setAttribute('inert', '');
    }
  }, dur);
  if (restoreFocus) {
    const target = sheetTrigger;
    if (target && document.contains(target) && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
    } else {
      document.getElementById('connectBtn')?.focus({ preventScroll: true });
    }
  }
  sheetTrigger = null;
}

function openConfirmDialog(trigger = null) {
  if (state.dialogOpen) return;
  state.dialogOpen = true;
  dialogTrigger = trigger || document.activeElement;
  const layer = document.getElementById('dialogLayer');
  layer.hidden = false;
  layer.removeAttribute('inert');
  setBackgroundInert(true);
  syncChartActivity();
  void layer.offsetWidth;
  layer.classList.add('is-open');
  document.getElementById('dialogCancel')?.focus({ preventScroll: true });
}

function closeConfirmDialog({ restoreFocus = true } = {}) {
  if (!state.dialogOpen) return;
  state.dialogOpen = false;
  const layer = document.getElementById('dialogLayer');
  layer.classList.remove('is-open');
  setBackgroundInert(false);
  syncChartActivity();
  const dur = effectiveMotion() ? 220 : 0;
  setTimeout(() => {
    if (!state.dialogOpen) {
      layer.hidden = true;
      layer.setAttribute('inert', '');
    }
  }, dur);
  if (restoreFocus) {
    const target = dialogTrigger;
    if (target && document.contains(target) && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
    }
  }
  dialogTrigger = null;
}

async function handleConnectSubmit(event) {
  event.preventDefault();
  if (state.sheet.busy) return;
  const urlInput = document.getElementById('connUrl');
  const tokenInput = document.getElementById('connToken');
  const token = tokenInput.value.trim();
  const norm = normalizeBaseUrl(urlInput.value);
  const errBox = document.getElementById('connError');
  if (norm.error) {
    showSheetError(norm.error, { focusField: true });
    return;
  }
  urlInput.removeAttribute('aria-invalid');
  if (errBox) errBox.hidden = true;
  setSheetBusy(true);
  const context = state.sheet.context;
  try {
    const { baseUrl } = norm;
    const ping = await pingBridge(baseUrl, token, 3000);
    const snap = await loadSnapshot({ mode: 'live', baseUrl, token, range: 'today', force: true });
    if (!state.sheet.open) return;
    state.mode = 'live';
    state.baseUrl = baseUrl;
    state.token = token || null;
    state.latencyMs = ping.latencyMs;
    state.health = ping.health;
    state.liveOk = true;
    state.bridgeDetected = false;
    state.userChangedMode = true;
    state.settingsNote = null;
    invalidateAllData({ keepAhoraSnapshot: snap });
    updateBridgeNote();
    configureAutoRefresh();
    setSheetBusy(false);
    closeConnectionSheet({ restoreFocus: false });
    if (context === 'onboarding') {
      navigateTo('ahora', { mode: 'fade' });
      queueFocus('[data-action="refresh-ahora"]', effectiveMotion() ? 240 : 0);
    } else {
      if (state.screen === 'ajustes') renderAjustes();
    }
  } catch (err) {
    if (!state.sheet.open) return;
    setSheetBusy(false);
    const code = err?.code;
    let message = 'No se pudo conectar con el bridge. En la vista previa puedes explorar con datos de ejemplo.';
    if (code === 'not-bridge') message = 'La dirección responde, pero no parece un bridge de Cauce. Comprueba la URL y el puerto.';
    else if (code === 'db') message = err.message || 'El bridge está conectado, pero no puede leer la base de datos de OpenCode.';
    showSheetError(message);
  }
}

/* ============================================================
   Event wiring
   ============================================================ */

function handleAction(action, target) {
  switch (action) {
    case 'refresh-ahora':
      refreshAhora();
      break;
    case 'retry-ahora':
      if (state.ahoraRefreshing) return;
      if (state.mode === 'live') {
        state.ahoraRefreshing = true;
        patchRefreshButton(true);
        (async () => {
          const mk = currentModeKey();
          try {
            const snap = await loadSnapshot({ mode: state.mode, baseUrl: state.baseUrl, token: state.token, range: 'today', force: true });
            if (currentModeKey() !== mk) return;
            dataState.ahora.snapshot = snap;
            dataState.ahora.error = null;
            dataState.ahora.rendered = false;
            state.liveOk = true;
          } catch (err) {
            dataState.ahora.error = friendlyError(err, ERROR_FALLBACK.actualizar);
            state.liveOk = false;
          }
          state.ahoraRefreshing = false;
          if (state.screen === 'ahora') renderAhora();
        })();
      } else {
        loadAhora({ force: true });
      }
      break;
    case 'retry-sesiones':
      loadSesiones({ force: true });
      break;
    case 'refresh-sistema':
    case 'retry-sistema':
      refreshSistema();
      break;
    case 'retry-analisis':
      dataState.analisis.loading = true;
      dataState.analisis.error = null;
      dataState.analisis.rendered = false;
      renderAnalisis();
      fetchAnalisis(state.analisisRange, { force: true, animateFrom: null, sweep: false });
      break;
    case 'use-demo':
      enterDemo({ go: true });
      break;
    case 'go-sessions':
      switchToTab('sesiones');
      break;
    case 'open-session':
      openDetail(target.dataset.sessionId);
      break;
    case 'detail-back':
      goBackFromDetail();
      break;
    case 'retry-detail':
      if (state.detail.id) {
        state.detail.loading = true;
        state.detail.error = null;
        state.detail.detail = null;
        renderDetail();
        loadDetail(state.detail.id, { force: true });
      }
      break;
    case 'filter-type':
      state.sessions.type = target.dataset.value || 'all';
      syncSessionChips();
      renderSessionsListOnly();
      break;
    case 'filter-model': {
      const value = target.dataset.value || null;
      state.sessions.model = state.sessions.model === value ? null : value;
      syncSessionChips();
      renderSessionsListOnly();
      break;
    }
    case 'clear-filters':
      clearSessionFilters();
      break;
    case 'clear-search': {
      state.sessions.query = '';
      const input = document.getElementById('sessionsSearch');
      if (input) {
        input.value = '';
        input.focus({ preventScroll: true });
      }
      renderSessionsListOnly();
      break;
    }
    case 'set-range':
      selectRange(target.dataset.range);
      break;
    case 'go-settings-goal':
      navigateTo('ajustes', {
        mode: 'fade',
        onDone: () => {
          if (state.screen === 'ajustes') scrollToGoalSection();
        },
      });
      if (!effectiveMotion() || state.screen === 'ajustes') {
        if (state.screen === 'ajustes') scrollToGoalSection();
      }
      break;
    case 'set-theme':
      setTheme(target.dataset.theme);
      break;
    case 'toggle-demo':
      handleDemoToggle();
      break;
    case 'edit-connection':
      openConnectionSheet('settings', target);
      break;
    case 'set-refresh':
      setRefreshEvery(target.dataset.interval);
      break;
    case 'check-now':
      checkNow();
      break;
    case 'goal-dec':
      adjustGoal(-100);
      break;
    case 'goal-inc':
      adjustGoal(100);
      break;
    case 'toggle-haptics':
      toggleHaptics();
      break;
    case 'toggle-motion':
      toggleMotion();
      break;
    case 'reset-onboarding':
      openConfirmDialog(target);
      break;
    case 'view-intro':
      navigateTo('inicio', { mode: 'fade' });
      queueFocus('#connectBtn', effectiveMotion() ? 220 : 0);
      break;
    default:
      break;
  }
}

function wireEvents() {
  // Stage dock + theme + motion + onboarding buttons
  $$('.dock-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigateTo(btn.dataset.dock, { mode: 'fade' });
    });
  });
  $$('.stage-toggles [data-theme-set]').forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.themeSet));
  });
  document.getElementById('motionToggle')?.addEventListener('click', toggleMotion);
  document.getElementById('connectBtn')?.addEventListener('click', (e) => openConnectionSheet('onboarding', e.currentTarget));
  document.getElementById('exploreBtn')?.addEventListener('click', () => {
    enterDemo({ go: true });
  });

  // Device tab bar
  $$('.tab', tabbarEl).forEach((tab) => {
    tab.addEventListener('click', () => {
      switchToTab(tab.dataset.tab);
    });
  });

  // Delegated clicks inside the phone screen
  deviceScreen.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (tab) {
      switchToTab(tab.dataset.tab);
      return;
    }
    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      if (actionEl.disabled) return;
      handleAction(actionEl.dataset.action, actionEl);
      return;
    }
    if (e.target.closest('[data-sheet-dismiss]')) closeConnectionSheet();
    if (e.target.closest('[data-dialog-dismiss]')) closeConfirmDialog();
  });

  // Search input + URL field hygiene
  deviceScreen.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'sessionsSearch') {
      state.sessions.query = e.target.value;
      renderSessionsListOnly();
    } else if (e.target && e.target.id === 'connUrl') {
      e.target.removeAttribute('aria-invalid');
    }
  });

  // Arrow-key navigation for radio groups (range chips, theme segment, refresh interval)
  deviceScreen.addEventListener('keydown', (e) => {
    const radio = e.target && e.target.closest ? e.target.closest('[role="radio"]') : null;
    if (!radio || !deviceScreen.contains(radio)) return;
    const group = radio.closest('[role="radiogroup"]');
    if (!group) return;
    const items = $$('[role="radio"]', group).filter((el) => !el.disabled);
    if (!items.length) return;
    const idx = items.indexOf(radio);
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = items[(idx + 1) % items.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = items[(idx - 1 + items.length) % items.length];
    else if (e.key === 'Home') next = items[0];
    else if (e.key === 'End') next = items[items.length - 1];
    else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      radio.click();
      return;
    }
    if (!next) return;
    e.preventDefault();
    next.focus();
    next.click();
  });

  // Connection sheet controls
  document.getElementById('connectionForm')?.addEventListener('submit', handleConnectSubmit);
  document.getElementById('connCancel')?.addEventListener('click', () => closeConnectionSheet());
  document.getElementById('connExploreBtn')?.addEventListener('click', () => {
    const wasOpen = state.sheet.open;
    if (wasOpen) {
      state.sheet.open = false;
      const layer = document.getElementById('connectionLayer');
      layer.classList.remove('is-open');
      layer.hidden = true;
      layer.setAttribute('inert', '');
      setBackgroundInert(false);
      sheetTrigger = null;
    }
    enterDemo({ go: true });
  });

  // Dialog controls
  document.getElementById('dialogCancel')?.addEventListener('click', () => closeConfirmDialog());
  document.getElementById('dialogConfirm')?.addEventListener('click', () => {
    state.dialogOpen = false;
    const layer = document.getElementById('dialogLayer');
    layer.classList.remove('is-open');
    layer.hidden = true;
    layer.setAttribute('inert', '');
    setBackgroundInert(false);
    dialogTrigger = null;
    navigateTo('inicio', { mode: 'fade' });
    queueFocus('#connectBtn', effectiveMotion() ? 210 : 0);
  });

  // Focus trap + Escape for overlays (document-level so focus can never escape)
  document.addEventListener('keydown', (e) => {
    if (!state.sheet.open && !state.dialogOpen) return;
    if (state.sheet.open) {
      const sheet = document.getElementById('connectionSheet');
      if (e.key === 'Escape') {
        e.preventDefault();
        closeConnectionSheet();
        return;
      }
      if (e.key === 'Tab') {
        const items = focusableIn(sheet);
        if (!items.length) {
          e.preventDefault();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || !sheet.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !sheet.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    } else if (state.dialogOpen) {
      const dialog = document.getElementById('confirmDialog');
      if (e.key === 'Escape') {
        e.preventDefault();
        closeConfirmDialog();
        return;
      }
      if (e.key === 'Tab') {
        const items = focusableIn(dialog);
        if (!items.length) {
          e.preventDefault();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || !dialog.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialog.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });

  window.addEventListener('resize', fitDevice);
}

/* ============================================================
   Boot
   ============================================================ */

async function boot() {
  // Initial onboarding ribbon chart exists from the start; activated on Inicio.
  const ribbonCanvas = document.getElementById('ribbonCanvas');
  if (ribbonCanvas) charts.ribbon = createFlowRibbon(ribbonCanvas);

  applyTheme(state.theme, { persist: false });
  applyMotionUI({ persist: false });
  fitDevice();
  wireEvents();

  // Optional same-origin bridge auto-detection (never noisy cross-origin).
  const forceDemo = params.get('demo') === '1';
  if (!forceDemo) {
    const bridge = await probeSameOriginBridge();
    if (bridge && !state.userChangedMode && state.mode === 'demo') {
      state.mode = 'live';
      state.baseUrl = bridge.baseUrl;
      state.token = null;
      state.latencyMs = bridge.latencyMs;
      state.health = bridge.health;
      state.liveOk = true;
      state.bridgeDetected = true;
      updateBridgeNote();
    }
  }
  configureAutoRefresh();

  // Initial route
  const screenParam = params.get('screen');
  const sessionParam = params.get('session');
  let initial = ALL_SCREENS.includes(screenParam) ? screenParam : sessionParam ? 'sesion' : 'ahora';
  if (initial === 'sesion' && !sessionParam) initial = 'ahora';

  if (initial === 'sesion') {
    openDetail(sessionParam, {
      origin: params.get('origin') === 'ahora' ? 'ahora' : 'sesiones',
      initial: true,
    });
  } else {
    ensureScreenData(initial);
    setActiveScreen(initial, 'none');
  }

  booted = true;
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      fitDevice();
      for (const key of ['ribbon', 'cauce', 'tide', 'pulse']) {
        if (charts[key]) {
          try {
            charts[key].drawStatic?.();
          } catch {
            /* ignore */
          }
        }
      }
      motion.kick();
    });
  }
}

boot().catch((err) => {
  // Never fail silently: surface a readable inline error in the phone.
  const content = document.getElementById('ahoraContent');
  if (content) {
    content.innerHTML = `<div style="padding:80px 16px"><div class="panel error-panel glass"><span class="error-icon">${icon('alert', 18)}</span><h3 class="error-title">No se pudo iniciar la vista previa</h3><p class="error-text">${esc(err?.message || 'Error inesperado.')}</p></div></div>`;
  }
  const screen = screenEls.ahora;
  if (screen) {
    screen.classList.add('is-active');
    screen.inert = false;
    screen.setAttribute('aria-hidden', 'false');
  }
  console.error('Cauce preview failed to boot', err);
});
