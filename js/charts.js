// Cauce — Canvas instruments: FlowRibbon, El Cauce, Reloj de marea, Pulso de la sesión.
// One shared rAF ticker; charts redraw only when their screen is active and motion is enabled.

import {
  clamp,
  easeOutCubic,
  lerp,
  fmtTokens,
  fmtPct,
  fmtMs,
  fmtSpeed,
  fmtTime,
  fmtDec,
  finishLabel,
  esc,
} from './format.js';

const STATIC_T = 1600;
const TAU = Math.PI * 2;

/* ---------- Colour helpers ---------- */

function parseColor(input) {
  if (!input) return [255, 255, 255, 1];
  const s = String(input).trim();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h.slice(0, 6), 16);
    if (Number.isNaN(n)) return [255, 255, 255, 1];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const m = s.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return [p[0] ?? 255, p[1] ?? 255, p[2] ?? 255, p[3] == null ? 1 : p[3]];
  }
  return [255, 255, 255, 1];
}

export function rgba(color, alpha) {
  const [r, g, b, a] = parseColor(color);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a * alpha)).toFixed(3)})`;
}

export function mixColor(a, b, t) {
  const A = parseColor(a);
  const B = parseColor(b);
  const k = clamp(t, 0, 1);
  return `rgb(${Math.round(lerp(A[0], B[0], k))}, ${Math.round(lerp(A[1], B[1], k))}, ${Math.round(lerp(A[2], B[2], k))})`;
}

export function readPalette(el) {
  const cs = getComputedStyle(el || document.documentElement);
  const v = (name, fallback) => {
    const raw = (cs.getPropertyValue(name) || '').trim();
    return raw || fallback;
  };
  return {
    ink: v('--ink', '#f4fbf7'),
    inkSoft: v('--ink-soft', '#d5e9e6'),
    muted: v('--muted', '#a6c4c6'),
    faint: v('--faint', '#8fb0b2'),
    teal: v('--teal', '#1e8c86'),
    aqua: v('--aqua', '#63e6d4'),
    coral: v('--coral', '#ff6b47'),
    amber: v('--amber', '#f6c56a'),
    sky: v('--sky', '#9dd7ec'),
    line: v('--line', 'rgba(244,251,247,0.11)'),
    track: v('--track', 'rgba(244,251,247,0.1)'),
    isLight: document.documentElement.dataset.theme === 'light',
  };
}

/* ---------- Shared geometry ---------- */

function monotoneTangents(pts) {
  const n = pts.length;
  const m = new Array(n).fill(0);
  if (n === 0) return m;
  if (n === 1) return m;
  if (n === 2) {
    const s = (pts[1].y - pts[0].y) / (pts[1].x - pts[0].x || 1e-6);
    m[0] = s;
    m[1] = s;
    return m;
  }
  const d = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dx = pts[i + 1].x - pts[i].x || 1e-6;
    d.push((pts[i + 1].y - pts[i].y) / dx);
  }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const h0 = pts[i].x - pts[i - 1].x || 1e-6;
      const h1 = pts[i + 1].x - pts[i].x || 1e-6;
      const w1 = 2 * h1 + h0;
      const w2 = h1 + 2 * h0;
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return m;
}

function traceMonotone(ctx, pts, move = true) {
  const n = pts.length;
  if (!n) return;
  if (move) ctx.moveTo(pts[0].x, pts[0].y);
  else ctx.lineTo(pts[0].x, pts[0].y);
  if (n === 1) return;
  const m = monotoneTangents(pts);
  for (let i = 0; i < n - 1; i += 1) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const h = p2.x - p1.x;
    ctx.bezierCurveTo(p1.x + h / 3, p1.y + (m[i] * h) / 3, p2.x - h / 3, p2.y - (m[i + 1] * h) / 3, p2.x, p2.y);
  }
}

function roundedTopRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

/* ---------- Shared rAF engine ---------- */

const charts = new Set();
const engine = { enabled: true, raf: 0 };

function schedule() {
  if (!engine.enabled || engine.raf || document.hidden) return;
  engine.raf = requestAnimationFrame(frame);
}

function frame(ts) {
  engine.raf = 0;
  if (!engine.enabled || document.hidden) return;
  let again = false;
  for (const chart of charts) {
    if (!chart.active) continue;
    chart.tick(ts);
    if (chart.wantsFrame(ts)) again = true;
  }
  if (again) engine.raf = requestAnimationFrame(frame);
}

export const motion = {
  register(chart) {
    charts.add(chart);
  },
  unregister(chart) {
    charts.delete(chart);
  },
  kick() {
    schedule();
  },
  get enabled() {
    return engine.enabled;
  },
  setEnabled(on) {
    const next = !!on;
    if (engine.enabled === next) return;
    engine.enabled = next;
    if (!next) {
      if (engine.raf) cancelAnimationFrame(engine.raf);
      engine.raf = 0;
      for (const chart of charts) chart.handleMotionOff();
    } else {
      for (const chart of charts) chart.handleMotionOn();
      schedule();
    }
  },
};

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (engine.raf) cancelAnimationFrame(engine.raf);
      engine.raf = 0;
    } else if (engine.enabled) {
      schedule();
    }
  });
}

/* ---------- Canvas sizing helper ---------- */

function makeSizer(canvas) {
  const state = { w: 0, h: 0, dpr: 1, ctx: canvas.getContext('2d') };
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    state.w = w;
    state.h = h;
    state.dpr = dpr;
    state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return state;
  }
  return { state, resize };
}

function observeResize(canvas, onChange) {
  if (typeof ResizeObserver === 'undefined') {
    window.addEventListener('resize', onChange);
    return { disconnect: () => window.removeEventListener('resize', onChange) };
  }
  const ro = new ResizeObserver(() => onChange());
  ro.observe(canvas);
  return ro;
}

/* ---------- 1. FlowRibbon (onboarding + calm states) ---------- */

export function createFlowRibbon(canvas, { revealMs = 900, calm = false } = {}) {
  const { state, resize } = makeSizer(canvas);
  let active = false;
  let revealed = false;
  let revealStart = null;
  let destroyed = false;
  let revealDur = revealMs;

  function draw(now, isStatic, revealP) {
    resize();
    const { ctx, w, h } = state;
    if (w < 2 || h < 2) return;
    const p = readPalette(canvas);
    ctx.clearRect(0, 0, w, h);
    const t = isStatic ? 2300 : now;
    const alphaScale = calm ? 0.7 : 1;

    ctx.save();
    if (revealP < 1) {
      ctx.beginPath();
      ctx.rect(0, 0, (w + 16) * easeOutCubic(revealP), h);
      ctx.clip();
    }

    const layers = [
      { base: h * 0.62, amp: h * 0.062, freq: 1.08, speed: 0.00042, phase: 0.4, width: Math.max(16, h * 0.1), color: rgba(p.teal, (p.isLight ? 0.2 : 0.24) * alphaScale) },
      { base: h * 0.69, amp: h * 0.05, freq: 1.34, speed: 0.00054, phase: 1.7, width: 3.2, color: rgba(p.aqua, 0.95 * alphaScale) },
      { base: h * 0.765, amp: h * 0.062, freq: 0.88, speed: 0.00036, phase: 2.9, width: 2.1, color: rgba(p.teal, 0.78 * alphaScale) },
      { base: h * 0.835, amp: h * 0.036, freq: 1.46, speed: 0.00048, phase: 0.9, width: 1.7, color: rgba(p.coral, 0.66 * alphaScale) },
      { base: h * 0.73, amp: h * 0.055, freq: 1.12, speed: 0.0003, phase: 3.6, width: 1.4, color: rgba(p.aqua, 0.4 * alphaScale) },
    ];

    const yAt = (layer, x) => {
      const u = x / Math.max(1, w);
      return (
        layer.base +
        Math.sin(u * TAU * layer.freq + t * layer.speed + layer.phase) * layer.amp +
        Math.sin(u * TAU * 2.2 * layer.freq + t * layer.speed * 1.55 + layer.phase * 1.3) * layer.amp * 0.32
      );
    };

    const trace = (layer) => {
      ctx.beginPath();
      for (let x = -12; x <= w + 12; x += 6) {
        const y = yAt(layer, x);
        if (x === -12) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    };

    // soft teal band
    trace(layers[0]);
    ctx.strokeStyle = layers[0].color;
    ctx.lineWidth = layers[0].width;
    ctx.lineCap = 'round';
    ctx.stroke();

    // flowing lines
    for (let i = 1; i < layers.length; i += 1) {
      trace(layers[i]);
      ctx.strokeStyle = layers[i].color;
      ctx.lineWidth = layers[i].width;
      ctx.stroke();
    }

    // luminous core on the main line
    trace(layers[1]);
    ctx.strokeStyle = rgba('#FFFFFF', p.isLight ? 0.4 : 0.34);
    ctx.lineWidth = 1;
    ctx.stroke();

    // token specks drifting with the current
    const specks = [
      { layer: 2, offset: 0.2, speed: 0.000045, r: 2.2 },
      { layer: 3, offset: 0.62, speed: 0.000032, r: 1.7 },
      { layer: 1, offset: 0.86, speed: 0.000062, r: 1.9 },
      { layer: 2, offset: 0.52, speed: 0.000028, r: 1.4 },
    ];
    for (const speck of specks) {
      const u = ((speck.offset + t * speck.speed) % 1 + 1) % 1;
      const x = u * w;
      const layer = layers[speck.layer];
      const y = yAt(layer, x);
      ctx.beginPath();
      ctx.arc(x, y, speck.r, 0, TAU);
      ctx.fillStyle = rgba(speck.layer === 3 ? p.coral : p.aqua, 0.62 * alphaScale);
      ctx.fill();
    }

    // coral bead riding the main current
    const beadU = isStatic ? 0.7 : 0.62 + 0.16 * Math.sin(t * 0.00024 - 0.4);
    const beadLayer = layers[1];
    const bx = beadU * w;
    const by = yAt(beadLayer, bx);
    const glowR = 24;
    const grad = ctx.createRadialGradient(bx, by, 0, bx, by, glowR);
    grad.addColorStop(0, rgba(p.coral, 0.5 * alphaScale));
    grad.addColorStop(0.55, rgba(p.coral, 0.2 * alphaScale));
    grad.addColorStop(1, rgba(p.coral, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, glowR, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, isStatic ? 5.4 : 5.4 + Math.sin(t * 0.003) * 0.4, 0, TAU);
    ctx.fillStyle = p.coral;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx - 1.6, by - 1.8, 1.6, 0, TAU);
    ctx.fillStyle = rgba('#FFFFFF', 0.62);
    ctx.fill();

    ctx.restore();
  }

  function drawStatic() {
    draw(STATIC_T, true, 1);
  }

  function tick(now) {
    if (!active) return;
    if (!revealed) {
      if (revealStart == null) revealStart = now;
      const p = clamp((now - revealStart) / revealDur, 0, 1);
      if (p >= 1) revealed = true;
      draw(now, false, p);
      return;
    }
    draw(now, false, 1);
  }

  const ro = observeResize(canvas, () => {
    if (!active || !engine.enabled) drawStatic();
    else if (engine.enabled) schedule();
  });

  const chart = {
    get active() {
      return active;
    },
    setActive(on) {
      active = !!on;
      if (active) {
        if (!revealed && engine.enabled) revealStart = null;
        if (engine.enabled) schedule();
        else drawStatic();
      }
    },
    tick,
    wantsFrame() {
      return active && engine.enabled;
    },
    handleMotionOff() {
      revealed = true;
      drawStatic();
    },
    handleMotionOn() {
      if (active && !revealed) revealStart = null;
      if (active) schedule();
    },
    destroy() {
      destroyed = true;
      active = false;
      ro.disconnect();
      motion.unregister(chart);
    },
    drawStatic,
  };
  motion.register(chart);
  drawStatic();
  return chart;
}

/* ---------- 2. El Cauce (hourly stacked streamgraph) ---------- */

const CAUCE_LAYERS = [
  { key: 'cacheReadTokens', label: 'Caché', colorKey: 'teal' },
  { key: 'cacheWriteTokens', label: 'Caché esc.', colorKey: 'sky' },
  { key: 'inputTokens', label: 'Entrada', colorKey: 'aqua' },
  { key: 'reasoningTokens', label: 'Razonamiento', colorKey: 'amber' },
  { key: 'outputTokens', label: 'Salida', colorKey: 'coral' },
];

function zeroHour(hour) {
  return {
    hour,
    totalTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    inputTokens: 0,
    reasoningTokens: 0,
    outputTokens: 0,
  };
}

export function createCauce(canvas, { calloutEl, onTick } = {}) {
  const { state, resize } = makeSizer(canvas);
  let data = null;
  let active = false;
  let selected = null;
  let dragging = false;
  let rectCache = null;
  let revealStart = null;
  let revealDur = 720;
  let revealed = false;
  let lastSelectedForTick = null;
  let destroyed = false;

  function normalizeHours(snapshot) {
    const src = Array.isArray(snapshot?.hourly) ? snapshot.hourly : [];
    const byHour = new Map(src.map((h) => [Number(h.hour), h]));
    const hours = [];
    for (let i = 0; i < 24; i += 1) {
      const h = byHour.get(i);
      hours.push(h ? { ...zeroHour(i), ...h, hour: i } : zeroHour(i));
    }
    return hours;
  }

  function setData(snapshot) {
    const hours = normalizeHours(snapshot);
    const totals = hours.map((h) => CAUCE_LAYERS.reduce((sum, layer) => sum + (Number(h[layer.key]) || 0), 0));
    const maxTotal = Math.max(1, ...totals);
    let latestHour = 0;
    for (let i = 0; i < totals.length; i += 1) if (totals[i] > 0) latestHour = i;
    let peakHour = 0;
    let peakVal = -1;
    for (let i = 0; i < totals.length; i += 1) {
      if (totals[i] > peakVal) {
        peakVal = totals[i];
        peakHour = i;
      }
    }
    data = { hours, totals, maxTotal, latestHour, peakHour, peakVal: Math.max(0, peakVal), total: totals.reduce((a, b) => a + b, 0) };
    selected = null;
    hideCallout();
    updateAria();
    drawStaticFrame();
  }

  function layout() {
    const w = state.w;
    const h = state.h;
    const padL = 44;
    const padR = 4;
    const padT = 8;
    const padB = 22;
    const xFirst = padL;
    const xLast = w - padR;
    const plotTop = padT;
    const plotBottom = h - padB;
    const plotH = Math.max(1, plotBottom - plotTop);
    return { w, h, xFirst, xLast, plotTop, plotBottom, plotH };
  }

  function hourX(i, geo) {
    return geo.xFirst + (i / 23) * (geo.xLast - geo.xFirst);
  }

  function drawFrame(now, isStatic, revealP) {
    resize();
    const { ctx, w, h } = state;
    if (w < 4 || h < 4 || !data) return;
    const p = readPalette(canvas);
    ctx.clearRect(0, 0, w, h);
    const geo = layout();
    const { xFirst, xLast, plotTop, plotBottom, plotH } = geo;
    const hours = data.hours;
    const n = hours.length;
    const maxVal = data.maxTotal;
    const yOf = (v) => plotBottom - (v / maxVal) * (plotH * 0.93);
    const t = isStatic ? STATIC_T : now;

    // horizontal reference grid + Y labels (max, half, zero)
    const yMax = yOf(maxVal);
    const yMid = yOf(maxVal / 2);
    ctx.lineWidth = 1;
    for (const y of [yMax, yMid, plotBottom]) {
      const yy = Math.round(y) + 0.5;
      const isBase = y === plotBottom;
      ctx.strokeStyle = rgba(p.ink, isBase ? (p.isLight ? 0.14 : 0.13) : p.isLight ? 0.085 : 0.08);
      ctx.beginPath();
      ctx.moveTo(xFirst, yy);
      ctx.lineTo(xLast, yy);
      ctx.stroke();
    }

    ctx.font = '600 12px Figtree, system-ui, sans-serif';
    ctx.fillStyle = p.muted;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillText(fmtTokens(maxVal), xFirst - 6, yMax);
    ctx.fillText(fmtTokens(maxVal / 2), xFirst - 6, yMid);
    ctx.fillText('0', xFirst - 6, plotBottom);

    // hour axis labels (00, 06, 12, 18)
    ctx.textBaseline = 'middle';
    for (const idx of [0, 6, 12, 18]) {
      const x = hourX(idx, geo);
      ctx.textAlign = idx === 0 ? 'left' : 'center';
      if (idx === 0) ctx.fillText('00', xFirst, h - 8);
      else ctx.fillText(String(idx).padStart(2, '0'), x, h - 8);
    }

    // stacked boundaries (values)
    const boundaries = [new Array(n).fill(0)];
    for (const layer of CAUCE_LAYERS) {
      const prev = boundaries[boundaries.length - 1];
      boundaries.push(hours.map((hr, i) => prev[i] + (Number(hr[layer.key]) || 0)));
    }

    // subtle undulation (only when motion is on, never in static frames)
    const amp = isStatic ? 0 : 0.95;
    const und = boundaries.map((row, k) => {
      if (k === 0) return row.map(() => 0);
      return row.map((v, i) => {
        if (v <= 0) return 0;
        return Math.sin(t * 0.0011 + i * 0.62 + k * 0.85) * amp;
      });
    });

    const ease = easeOutCubic(clamp(revealP, 0, 1));
    const xCut = xFirst + (xLast - xFirst + 8) * ease;

    // layers
    ctx.save();
    if (revealP < 1) {
      ctx.beginPath();
      ctx.rect(0, 0, Math.max(0, xCut), h);
      ctx.clip();
    }
    for (let k = 0; k < CAUCE_LAYERS.length; k += 1) {
      const layer = CAUCE_LAYERS[k];
      const color = p[layer.colorKey];
      const topRow = boundaries[k + 1];
      const botRow = boundaries[k];
      const layerMax = topRow[n - 1] - botRow[n - 1];
      const any = topRow.some((v, i) => v - botRow[i] > 0);
      if (!any) continue;
      const topPts = hours.map((_, i) => ({ x: hourX(i, geo), y: clamp(yOf(topRow[i]) + und[k + 1][i], plotTop - 6, plotBottom) }));
      const botPts = hours.map((_, i) => ({
        x: hourX(i, geo),
        y: k === 0 ? plotBottom : clamp(yOf(botRow[i]) + und[k][i], plotTop - 6, plotBottom),
      }));
      const topAlpha = layerMax > 0 ? 0.95 : 0.6;
      const topColor = p.isLight
        ? mixColor(color, '#FFFFFF', 0.12)
        : mixColor(color, layer.colorKey === 'teal' ? '#A9F5EA' : '#D8FFF9', layer.colorKey === 'teal' ? 0.3 : 0.16);
      const grad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
      grad.addColorStop(0, rgba(topColor, 0.95 * topAlpha));
      grad.addColorStop(0.52, rgba(color, 0.68 * topAlpha));
      grad.addColorStop(1, rgba(color, 0.36 * topAlpha));
      ctx.beginPath();
      traceMonotone(ctx, topPts, true);
      ctx.lineTo(botPts[n - 1].x, botPts[n - 1].y);
      traceMonotone(ctx, [...botPts].reverse(), false);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // bright boundary stroke
      const strokeColor = p.isLight ? mixColor(color, '#FFFFFF', 0.18) : mixColor(color, '#FFFFFF', 0.46);
      ctx.beginPath();
      traceMonotone(ctx, topPts, true);
      ctx.strokeStyle = rgba(strokeColor, p.isLight ? 0.78 : 0.9);
      ctx.lineWidth = 1.25;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();

    // hairline + bead
    const markerHour = selected != null ? selected : data.latestHour;
    const mx = hourX(markerHour, geo);
    const markerTopVal = boundaries[5][markerHour];
    const my = clamp(yOf(markerTopVal) + und[5][markerHour], plotTop, plotBottom);
    const markerAlpha = revealP >= 1 ? 1 : clamp((revealP - 0.35) / 0.5, 0, 1);
    if (markerAlpha > 0) {
      const lineGrad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
      lineGrad.addColorStop(0, rgba(p.coral, 0.5 * markerAlpha));
      lineGrad.addColorStop(0.6, rgba(p.coral, 0.26 * markerAlpha));
      lineGrad.addColorStop(1, rgba(p.coral, 0.04 * markerAlpha));
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(Math.round(mx) + 0.5, plotTop);
      ctx.lineTo(Math.round(mx) + 0.5, plotBottom);
      ctx.stroke();

      if (selected == null) {
        const breathe = isStatic ? 0 : Math.sin(t * 0.0031) * 3;
        const haloR = 12 + breathe;
        const glow = ctx.createRadialGradient(mx, my, 0, mx, my, haloR);
        glow.addColorStop(0, rgba(p.coral, 0.42 * markerAlpha));
        glow.addColorStop(0.55, rgba(p.coral, 0.18 * markerAlpha));
        glow.addColorStop(1, rgba(p.coral, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mx, my, haloR, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(mx, my, 4.6, 0, TAU);
        ctx.fillStyle = rgba(p.coral, markerAlpha);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(mx - 1.3, my - 1.5, 1.3, 0, TAU);
        ctx.fillStyle = rgba('#FFFFFF', 0.62 * markerAlpha);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(mx, my, 5.4, 0, TAU);
        ctx.fillStyle = rgba(p.ink, markerAlpha);
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = rgba(p.coral, markerAlpha);
        ctx.stroke();
      }
    }
  }

  function drawStaticFrame() {
    drawFrame(STATIC_T, true, 1);
  }

  function setSelected(hour, { tick = true } = {}) {
    const next = clamp(Math.round(hour), 0, 23);
    if (selected === next) return;
    selected = next;
    if (tick && lastSelectedForTick !== next) {
      lastSelectedForTick = next;
      onTick?.(next);
    }
    renderCallout();
    updateAria();
    if (engine.enabled && active) schedule();
    else drawStaticFrame();
  }

  function clearSelection() {
    if (selected == null) return;
    selected = null;
    lastSelectedForTick = null;
    hideCallout();
    updateAria();
    if (engine.enabled && active) schedule();
    else drawStaticFrame();
  }

  function renderCallout() {
    if (!calloutEl || selected == null || !data) return;
    const p = readPalette(canvas);
    const hr = data.hours[selected];
    const total = data.totals[selected];
    const rows = [];
    for (const layer of CAUCE_LAYERS) {
      const v = Number(hr[layer.key]) || 0;
      if (v > 0) rows.push({ label: layer.label, color: p[layer.colorKey], value: v });
    }
    const timeLabel = `${String(selected).padStart(2, '0')}:00`;
    if (!rows.length) {
      calloutEl.innerHTML = `
        <div class="callout-head"><span class="callout-hour">${timeLabel}</span><span class="callout-total">0 tokens</span></div>
        <div class="callout-grid"><span class="callout-key">Sin consumo en esta hora</span><span class="callout-val"></span></div>`;
    } else {
      calloutEl.innerHTML = `
        <div class="callout-head"><span class="callout-hour">${timeLabel}</span><span class="callout-total">${fmtTokens(total)} tokens</span></div>
        <div class="callout-grid">
          ${rows
            .map(
              (row) => `<span class="callout-key"><i style="background:${row.color}"></i>${esc(row.label)}</span><span class="callout-val">${fmtTokens(row.value)}</span>`,
            )
            .join('')}
        </div>`;
    }
    calloutEl.classList.add('is-visible');
    positionCallout();
  }

  function positionCallout() {
    if (!calloutEl || selected == null || !data || state.w < 4) return;
    const geo = layout();
    const cw = calloutEl.offsetWidth || 160;
    const x = hourX(selected, geo);
    const left = clamp(x - cw / 2, 4, Math.max(4, state.w - cw - 4));
    calloutEl.style.left = `${Math.round(left)}px`;
  }

  function hideCallout() {
    if (calloutEl) {
      calloutEl.classList.remove('is-visible');
      calloutEl.innerHTML = '';
    }
  }

  function updateAria() {
    if (!data) return;
    if (selected != null) {
      const hr = data.hours[selected];
      const parts = [];
      for (const layer of CAUCE_LAYERS) {
        const v = Number(hr[layer.key]) || 0;
        if (v > 0) parts.push(`${layer.label} ${fmtTokens(v)}`);
      }
      const timeLabel = `${String(selected).padStart(2, '0')}:00`;
      canvas.setAttribute(
        'aria-label',
        `El Cauce, hora ${timeLabel}: ${fmtTokens(data.totals[selected])} tokens${parts.length ? `. ${parts.join(', ')}` : ', sin consumo'}. Usa las flechas izquierda y derecha para cambiar de hora y Escape para volver a la hora actual.`,
      );
    } else {
      const peakLabel = `${String(data.peakHour).padStart(2, '0')}:00`;
      const nowLabel = `${String(data.latestHour).padStart(2, '0')}:00`;
      canvas.setAttribute(
        'aria-label',
        `El Cauce: ${fmtTokens(data.total)} tokens en el día. Hora pico ${peakLabel} con ${fmtTokens(data.peakVal)} tokens. Última hora con actividad ${nowLabel}. Arrastra o usa las flechas izquierda y derecha para leer cualquier hora.`,
      );
    }
  }

  function hourFromClientX(clientX) {
    const rect = rectCache || canvas.getBoundingClientRect();
    const geo = layout();
    const x = clamp(clientX - rect.left, geo.xFirst, geo.xLast);
    return Math.round(((x - geo.xFirst) / Math.max(1, geo.xLast - geo.xFirst)) * 23);
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    rectCache = canvas.getBoundingClientRect();
    dragging = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    setSelected(hourFromClientX(e.clientX));
  }
  function onPointerMove(e) {
    if (!dragging) return;
    setSelected(hourFromClientX(e.clientX));
  }
  function onPointerUp(e) {
    dragging = false;
    rectCache = null;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }
  function onKeyDown(e) {
    if (!data) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const start = selected == null ? data.latestHour : selected;
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      setSelected((start + dir + 24) % 24);
    } else if (e.key === 'Escape') {
      clearSelection();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelected(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSelected(23);
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('keydown', onKeyDown);

  const ro = observeResize(canvas, () => {
    if (!active || !engine.enabled) {
      drawStaticFrame();
    } else {
      schedule();
    }
    if (selected != null) positionCallout();
  });

  const chart = {
    get active() {
      return active;
    },
    setData,
    setActive(on) {
      active = !!on;
      if (!active) {
        dragging = false;
        return;
      }
      if (!revealed && engine.enabled) revealStart = null;
      if (engine.enabled) schedule();
      else drawStaticFrame();
    },
    tick(now) {
      if (!active) return;
      if (!revealed) {
        if (revealStart == null) revealStart = now;
        const p = clamp((now - revealStart) / revealDur, 0, 1);
        if (p >= 1) revealed = true;
        drawFrame(now, false, p);
        return;
      }
      drawFrame(now, false, 1);
    },
    wantsFrame() {
      return active && engine.enabled;
    },
    handleMotionOff() {
      revealed = true;
      drawStaticFrame();
    },
    handleMotionOn() {
      if (active && !revealed) revealStart = null;
      if (active) schedule();
    },
    restartReveal(duration = 460) {
      revealDur = duration;
      revealed = false;
      revealStart = null;
      if (engine.enabled && active) schedule();
      else drawStaticFrame();
    },
    drawStatic: drawStaticFrame,
    destroy() {
      destroyed = true;
      active = false;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('keydown', onKeyDown);
      ro.disconnect();
      motion.unregister(chart);
    },
  };
  motion.register(chart);
  return chart;
}

/* ---------- 3. Reloj de marea (24 radial spokes) ---------- */

const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function tideColor(frac, p) {
  const stops = [
    [0, p.teal],
    [0.28, mixColor(p.teal, p.aqua, 0.45)],
    [0.5, p.aqua],
    [0.72, mixColor(p.aqua, p.amber, 0.7)],
    [0.86, p.amber],
    [0.95, mixColor(p.amber, p.coral, 0.65)],
    [1, p.coral],
  ];
  const f = clamp(frac, 0, 1);
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [a0, c0] = stops[i];
    const [a1, c1] = stops[i + 1];
    if (f <= a1) return mixColor(c0, c1, (f - a0) / Math.max(1e-6, a1 - a0));
  }
  return stops[stops.length - 1][1];
}

export function createTideClock(canvas, { elements = {}, onTick, getWeekStats } = {}) {
  const { state, resize } = makeSizer(canvas);
  let active = false;
  let values = new Array(24).fill(0);
  let data = null;
  let selected = null;
  let dragging = false;
  let rectCache = null;
  let anim = null;
  let dirty = true;
  let lastTickHour = null;
  let destroyed = false;

  function normalize(hourly) {
    const src = Array.isArray(hourly) ? hourly : [];
    const byHour = new Map(src.map((h) => [Number(h.hour), h]));
    const out = [];
    for (let i = 0; i < 24; i += 1) {
      const h = byHour.get(i);
      out.push({ hour: i, totalTokens: Number(h?.totalTokens) || 0, steps: Number(h?.steps) || 0 });
    }
    return out;
  }

  function computeData(hourly, summary) {
    const hours = normalize(hourly);
    const totals = hours.map((h) => h.totalTokens);
    const sumFromHours = totals.reduce((a, b) => a + b, 0);
    const total = sumFromHours > 0 ? sumFromHours : Number(summary?.totalTokens) || 0;
    let peakHour = null;
    let peakVal = 0;
    for (let i = 0; i < 24; i += 1) {
      if (totals[i] > peakVal) {
        peakVal = totals[i];
        peakHour = i;
      }
    }
    return { hours, totals, total, peakHour, peakVal, avg: total / 24 };
  }

  function setData(hourly, summary, { animateFrom = null, animate = true } = {}) {
    const next = computeData(hourly, summary);
    data = next;
    selected = null;
    lastTickHour = null;
    updateCenter();
    updateAria();
    if (animate && animateFrom && engine.enabled) {
      const now = performance.now();
      anim = {
        start: now,
        from: animateFrom.slice(),
        to: next.totals.slice(),
        morphMs: 460,
        sweepMs: 540,
        until: now + 580,
      };
      dirty = true;
      if (active) schedule();
    } else {
      anim = null;
      values = next.totals.slice();
      dirty = true;
      drawStaticFrame();
    }
  }

  function draw(now, isStatic, localAnim) {
    resize();
    const { ctx, w, h } = state;
    if (w < 10 || h < 10 || !data) return;
    const p = readPalette(canvas);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) / 2 - 26;
    const r0 = R * 0.48;
    const maxLen = R - r0;
    const maxVal = Math.max(...data.totals, 1);

    let shown = values;
    let morphP = 1;
    let sweepP = 1;
    if (!isStatic && localAnim) {
      morphP = clamp((now - localAnim.start) / localAnim.morphMs, 0, 1);
      sweepP = clamp((now - localAnim.start) / localAnim.sweepMs, 0, 1);
      const eased = easeOutCubic(morphP);
      shown = localAnim.to.map((to, i) => lerp(localAnim.from[i] ?? 0, to, eased));
    } else {
      shown = data.totals;
    }

    // dotted guide rings
    ctx.save();
    ctx.setLineDash([1.6, 5.2]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(p.ink, p.isLight ? 0.16 : 0.14);
    for (const frac of [0.34, 0.66, 1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r0 + (R - r0) * frac, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    // supports for pointer
    const sweepPos = isStatic ? 1 : sweepP;
    const sweepEnabled = !isStatic && localAnim && sweepP < 1;
    for (let i = 0; i < 24; i += 1) {
      const pos = i / 24;
      if (sweepEnabled && pos > sweepPos + 0.0001) continue;
      const angle = -Math.PI / 2 + pos * TAU;
      const v = shown[i] ?? 0;
      const frac = v > 0 ? v / maxVal : 0;
      const len = v > 0 ? 9 + (maxLen - 9) * Math.pow(frac, 0.62) : 7;
      const x1 = cx + Math.cos(angle) * r0;
      const y1 = cy + Math.sin(angle) * r0;
      const x2 = cx + Math.cos(angle) * (r0 + len);
      const y2 = cy + Math.sin(angle) * (r0 + len);
      const isSelected = selected === i;
      const isPeak = data.peakHour === i && v > 0;
      const color = v > 0 ? tideColor(frac, p) : rgba(p.muted, 0.42);
      ctx.lineCap = 'round';

      if (isSelected) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = rgba(p.ink, 0.32);
        ctx.lineWidth = 12;
        ctx.stroke();
      } else if (isPeak) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = rgba(p.coral, 0.22);
        ctx.lineWidth = 11.5;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 8 : 7;
      ctx.stroke();

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(x2, y2, 3.4, 0, TAU);
        ctx.fillStyle = p.ink;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x2, y2, 1.8, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
      } else if (isPeak) {
        ctx.beginPath();
        ctx.arc(x2, y2, 2.2, 0, TAU);
        ctx.fillStyle = rgba('#FFFFFF', p.isLight ? 0.5 : 0.5);
        ctx.fill();
      }
    }

    // cardinal labels 00 / 06 / 12 / 18
    const labelR = R + 13;
    ctx.font = '600 12px Figtree, system-ui, sans-serif';
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('00', cx, cy - labelR);
    ctx.fillText('06', cx + labelR, cy);
    ctx.fillText('12', cx, cy + labelR);
    ctx.fillText('18', cx - labelR, cy);
  }

  function drawStaticFrame() {
    draw(STATIC_T, true, null);
  }

  function hourAtClient(clientX, clientY) {
    const rect = rectCache || canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    if (Math.hypot(dx, dy) < 14) return null;
    let angle = Math.atan2(dy, dx) + Math.PI / 2;
    angle = ((angle % TAU) + TAU) % TAU;
    return Math.round((angle / TAU) * 24) % 24;
  }

  function updateCenter() {
    if (!data) return;
    const els = elements;
    const hour = selected == null ? data.peakHour : selected;
    if (hour == null) {
      if (els.label) els.label.textContent = 'Sin actividad';
      if (els.time) els.time.textContent = '—';
      if (els.sub) els.sub.textContent = '0 % del flujo';
      if (els.delta) els.delta.textContent = 'Sin tokens';
      return;
    }
    const v = data.totals[hour] ?? 0;
    const share = data.total > 0 ? v / data.total : 0;
    const timeLabel = `${String(hour).padStart(2, '0')}:00`;
    if (selected == null) {
      if (els.label) els.label.textContent = 'Tu hora pico';
      if (els.time) els.time.textContent = timeLabel;
      if (els.sub) els.sub.textContent = `${fmtPct(share)} del flujo`;
      if (els.delta) els.delta.textContent = `${fmtTokens(v)} tokens`;
    } else {
      const ratio = data.avg > 0 ? v / data.avg : 0;
      if (els.label) els.label.textContent = 'Hora seleccionada';
      if (els.time) els.time.textContent = timeLabel;
      if (els.sub) els.sub.textContent = v <= 0 ? 'Sin consumo' : `${fmtPct(share)} · ${fmtTokens(v)} tok`;
      if (els.delta) {
        if (v <= 0) els.delta.textContent = '0 tokens';
        else if (ratio >= 1.5) els.delta.textContent = `×${fmtDec(ratio, 1)} la media`;
        else if (ratio > 0) els.delta.textContent = `×${fmtDec(ratio, 2)} la media`;
        else els.delta.textContent = 'Sin media';
      }
    }
  }

  function updateAria() {
    if (!data) return;
    if (selected == null) {
      const peak = data.peakHour;
      if (peak == null) {
        canvas.setAttribute('aria-label', 'Reloj de marea: sin actividad en el periodo.');
      } else {
        const share = data.total > 0 ? data.peakVal / data.total : 0;
        canvas.setAttribute(
          'aria-label',
          `Reloj de marea de 24 horas. Hora pico ${String(peak).padStart(2, '0')}:00 con ${fmtTokens(data.peakVal)} tokens, ${fmtPct(share)} del flujo. Usa las flechas izquierda y derecha para explorar las horas.`,
        );
      }
    } else {
      const v = data.totals[selected] ?? 0;
      const share = data.total > 0 ? v / data.total : 0;
      canvas.setAttribute(
        'aria-label',
        `Hora ${String(selected).padStart(2, '0')}:00 seleccionada: ${fmtTokens(v)} tokens, ${fmtPct(share)} del flujo. Usa las flechas izquierda y derecha para cambiar de hora.`,
      );
    }
  }

  function selectHour(hour, { tick = true } = {}) {
    if (hour == null || !data) return;
    const next = ((Math.round(hour) % 24) + 24) % 24;
    if (selected === next) return;
    selected = next;
    updateCenter();
    updateAria();
    if (tick && lastTickHour !== next) {
      lastTickHour = next;
      onTick?.(next);
    }
    if (engine.enabled && active) {
      anim = null;
      dirty = true;
      schedule();
    } else {
      drawStaticFrame();
    }
  }

  function clearSelection() {
    if (selected == null || !data) return;
    selected = null;
    lastTickHour = null;
    updateCenter();
    updateAria();
    if (engine.enabled && active) {
      dirty = true;
      schedule();
    } else {
      drawStaticFrame();
    }
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!data) return;
    rectCache = canvas.getBoundingClientRect();
    const hour = hourAtClient(e.clientX, e.clientY);
    if (hour == null) return;
    dragging = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    selectHour(hour);
  }
  function onPointerMove(e) {
    if (!dragging || !data) return;
    const hour = hourAtClient(e.clientX, e.clientY);
    if (hour != null) selectHour(hour);
  }
  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    rectCache = null;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }
  function onKeyDown(e) {
    if (!data) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const start = selected == null ? data.peakHour ?? 0 : selected;
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      selectHour((start + dir + 24) % 24);
    } else if (e.key === 'Escape') {
      clearSelection();
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectHour(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectHour(23);
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('keydown', onKeyDown);

  const ro = observeResize(canvas, () => {
    if (!active || !engine.enabled) drawStaticFrame();
    else {
      dirty = true;
      schedule();
    }
  });

  const chart = {
    get active() {
      return active;
    },
    setData,
    setActive(on) {
      active = !!on;
      if (!active) {
        dragging = false;
        return;
      }
      if (anim && performance.now() > anim.until) anim = null;
      if (engine.enabled) schedule();
      else drawStaticFrame();
    },
    tick(now) {
      if (!active) return;
      if (anim) {
        if (now < anim.until) {
          draw(now, false, anim);
          dirty = false;
          return;
        }
        anim = null;
        drawStaticFrame();
        dirty = false;
        return;
      }
      if (dirty) {
        drawStaticFrame();
        dirty = false;
      }
    },
    wantsFrame(now) {
      return active && engine.enabled && (dirty || (!!anim && now < anim.until));
    },
    handleMotionOff() {
      anim = null;
      drawStaticFrame();
    },
    handleMotionOn() {
      if (active) {
        dirty = true;
        schedule();
      }
    },
    drawStatic: drawStaticFrame,
    destroy() {
      destroyed = true;
      active = false;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('keydown', onKeyDown);
      ro.disconnect();
      motion.unregister(chart);
    },
  };
  motion.register(chart);
  return chart;
}

/* ---------- 4. Pulso de la sesión (per-step stacked vertical bars) ---------- */

const PULSE_LAYERS = [
  { key: 'cacheReadTokens', colorKey: 'teal' },
  { key: 'cacheWriteTokens', colorKey: 'sky' },
  { key: 'inputTokens', colorKey: 'aqua' },
  { key: 'reasoningTokens', colorKey: 'amber' },
  { key: 'outputTokens', colorKey: 'coral' },
];

export function createSessionPulse(canvas, { calloutEl, onTick, tz = 'Europe/Madrid' } = {}) {
  const { state, resize } = makeSizer(canvas);
  let active = false;
  let steps = [];
  let maxVal = 1;
  let selected = 0;
  let defaultIndex = 0;
  let dragging = false;
  let rectCache = null;
  let anim = null;
  let lastTickIndex = null;
  let destroyed = false;

  function setData(detail) {
    steps = Array.isArray(detail?.steps) ? detail.steps : [];
    maxVal = Math.max(1, ...steps.map((s) => Number(s.totalTokens) || 0));
    defaultIndex = 0;
    let best = -1;
    for (let i = 0; i < steps.length; i += 1) {
      const v = Number(steps[i].totalTokens) || 0;
      if (v > best) {
        best = v;
        defaultIndex = i;
      }
    }
    selected = defaultIndex;
    lastTickIndex = null;
    renderCallout();
    updateAria();
    if (engine.enabled) {
      const now = performance.now();
      anim = { start: now, dur: 420, until: now + 450 };
    } else {
      anim = null;
    }
    drawStaticFrame();
  }

  function slotGeometry() {
    const w = state.w;
    const h = state.h;
    const padX = 4;
    const n = Math.max(1, steps.length);
    const slot = (w - padX * 2) / n;
    const bw = clamp(slot * 0.62, 3, 22);
    return { w, h, padX, n, slot, bw, baseY: h - 8, topY: 10 };
  }

  function draw(now, isStatic, revealP) {
    resize();
    const { ctx, w, h } = state;
    if (w < 4 || h < 4) return;
    const p = readPalette(canvas);
    ctx.clearRect(0, 0, w, h);
    if (!steps.length) return;
    const geo = slotGeometry();
    const plotH = Math.max(1, geo.baseY - geo.topY);
    const reveal = isStatic ? 1 : clamp(revealP, 0, 1);

    // baseline
    ctx.strokeStyle = rgba(p.ink, p.isLight ? 0.13 : 0.12);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(geo.padX, Math.round(geo.baseY) + 0.5);
    ctx.lineTo(w - geo.padX, Math.round(geo.baseY) + 0.5);
    ctx.stroke();

    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      const total = Number(step.totalTokens) || 0;
      const xCenter = geo.padX + geo.slot * (i + 0.5);
      const x = xCenter - geo.bw / 2;
      const isSelected = i === selected;

      if (isSelected) {
        ctx.fillStyle = rgba(p.ink, p.isLight ? 0.055 : 0.06);
        ctx.beginPath();
        const hx = xCenter - Math.max(geo.slot * 0.48, geo.bw / 2 + 3);
        const hw = Math.max(geo.slot * 0.96, geo.bw + 6);
        ctx.roundRect ? ctx.roundRect(hx, geo.topY - 4, hw, plotH + 8, 8) : ctx.rect(hx, geo.topY - 4, hw, plotH + 8);
        ctx.fill();
      }

      const fullHeight = total > 0 ? (total / maxVal) * plotH * 0.94 * reveal : 2 * reveal;
      let cursor = geo.baseY;
      if (total <= 0) {
        ctx.fillStyle = rgba(p.muted, 0.5);
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x, cursor - 2, geo.bw, 2, 1) : ctx.rect(x, cursor - 2, geo.bw, 2);
        ctx.fill();
      } else {
        let topSegmentDrawn = false;
        for (let k = PULSE_LAYERS.length - 1; k >= 0; k -= 1) {
          const layer = PULSE_LAYERS[k];
          const v = Number(step[layer.key]) || 0;
          if (v <= 0) continue;
          let segH = (v / total) * fullHeight;
          if (segH < 1) segH = 1;
          const isTop = !topSegmentDrawn;
          const segTop = cursor - segH;
          ctx.fillStyle = rgba(p[layer.colorKey], isSelected ? 0.98 : 0.9);
          if (isTop) {
            roundedTopRect(ctx, x, segTop, geo.bw, Math.max(segH, 1), Math.min(4, geo.bw / 2));
            ctx.fill();
            topSegmentDrawn = true;
          } else {
            ctx.fillRect(x, segTop, geo.bw, Math.max(segH, 1));
          }
          cursor = segTop;
        }
      }

      if (isSelected && reveal > 0.7) {
        const yTop = Math.max(geo.topY - 1, geo.baseY - fullHeight - 7);
        ctx.beginPath();
        ctx.arc(xCenter, yTop, 2.3, 0, TAU);
        ctx.fillStyle = p.coral;
        ctx.fill();
      }
    }
  }

  function drawStaticFrame() {
    draw(STATIC_T, true, 1);
  }

  function renderCallout() {
    if (!calloutEl) return;
    if (!steps.length) {
      calloutEl.innerHTML = '<div class="pulse-callout-title">Sin pasos registrados</div><div class="pulse-callout-meta">Esta sesión no tiene telemetría por paso.</div>';
      return;
    }
    const step = steps[selected];
    const idx = selected;
    const bits = [`${fmtTokens(step.totalTokens)} tokens`];
    if (step.firstTokenMs != null) bits.push(`TTFT ${fmtMs(step.firstTokenMs)}`);
    if (step.outputSpeed != null) bits.push(fmtSpeed(step.outputSpeed));
    const tools = Array.isArray(step.toolNames) ? step.toolNames : [];
    const finish = finishLabel(step.finish);
    const finishClass = step.finish === 'error' ? ' style="color:var(--coral-text)"' : '';
    calloutEl.innerHTML = `
      <div class="pulse-callout-title">Paso ${idx + 1} · ${esc(fmtTime(step.at, tz))}</div>
      <div class="pulse-callout-meta">${esc(bits.join(' · '))}</div>
      <div class="pulse-callout-tools"><span${finishClass}>${esc(finish)}</span>${tools.length ? ` · ${esc(tools.join(' · '))}` : ''}</div>`;
  }

  function updateAria() {
    if (!steps.length) {
      canvas.setAttribute('aria-label', 'Pulso de la sesión: sin pasos registrados.');
      return;
    }
    const step = steps[selected];
    canvas.setAttribute(
      'aria-label',
      `Pulso de la sesión: ${steps.length} pasos. Paso ${selected + 1} seleccionado, ${fmtTokens(step.totalTokens)} tokens, ${finishLabel(step.finish)}. Usa las flechas izquierda y derecha para recorrer los pasos.`,
    );
  }

  function selectIndex(index, { tick = true } = {}) {
    if (!steps.length) return;
    const next = clamp(Math.round(index), 0, steps.length - 1);
    if (selected === next) return;
    selected = next;
    renderCallout();
    updateAria();
    if (tick && lastTickIndex !== next) {
      lastTickIndex = next;
      onTick?.(next);
    }
    if (engine.enabled && active) schedule();
    else drawStaticFrame();
  }

  function indexFromClientX(clientX) {
    const rect = rectCache || canvas.getBoundingClientRect();
    const geo = slotGeometry();
    const x = clamp(clientX - rect.left, 0, rect.width - 0.01);
    return clamp(Math.floor((x - geo.padX) / geo.slot), 0, steps.length - 1);
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!steps.length) return;
    rectCache = canvas.getBoundingClientRect();
    dragging = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    selectIndex(indexFromClientX(e.clientX));
  }
  function onPointerMove(e) {
    if (!dragging || !steps.length) return;
    selectIndex(indexFromClientX(e.clientX));
  }
  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    rectCache = null;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }
  function onKeyDown(e) {
    if (!steps.length) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      selectIndex(selected + (e.key === 'ArrowLeft' ? -1 : 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectIndex(steps.length - 1);
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('keydown', onKeyDown);

  const ro = observeResize(canvas, () => {
    if (!active || !engine.enabled) drawStaticFrame();
    else schedule();
  });

  const chart = {
    get active() {
      return active;
    },
    setData,
    setActive(on) {
      active = !!on;
      if (!active) {
        dragging = false;
        return;
      }
      if (engine.enabled && anim && anim.start < performance.now() - 5000) anim = null;
      if (engine.enabled) schedule();
      else drawStaticFrame();
    },
    tick(now) {
      if (!active) return;
      if (anim && now < anim.until) {
        const p = easeOutCubic(clamp((now - anim.start) / anim.dur, 0, 1));
        draw(now, false, p);
        return;
      }
      if (anim) anim = null;
      draw(now, false, 1);
    },
    wantsFrame(now) {
      return active && engine.enabled && !!anim && now < anim.until;
    },
    handleMotionOff() {
      anim = null;
      drawStaticFrame();
    },
    handleMotionOn() {
      if (active) schedule();
    },
    drawStatic: drawStaticFrame,
    destroy() {
      destroyed = true;
      active = false;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('keydown', onKeyDown);
      ro.disconnect();
      motion.unregister(chart);
    },
  };
  motion.register(chart);
  return chart;
}

/* ---------- 5. Heatmap sequential colour scale ---------- */

export function heatColor(value, max, theme) {
  const zero = theme === 'light' ? 'rgba(11, 42, 48, 0.09)' : 'rgba(244, 251, 247, 0.08)';
  if (!value || value <= 0 || !max) return zero;
  const t = clamp(Math.pow(value / max, 0.62), 0, 1);
  const stops =
    theme === 'light'
      ? [
          [0, '#CFE7E2'],
          [0.24, '#8ACFC7'],
          [0.48, '#3AA79F'],
          [0.66, '#0C8A80'],
          [0.86, '#B27A16'],
          [1, '#E14E2C'],
        ]
      : [
          [0, '#123F4A'],
          [0.24, '#1E8C86'],
          [0.48, '#34B3AD'],
          [0.66, '#63E6D4'],
          [0.86, '#F6C56A'],
          [1, '#FF6B47'],
        ];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [a0, c0] = stops[i];
    const [a1, c1] = stops[i + 1];
    if (t <= a1) return mixColor(c0, c1, (t - a0) / Math.max(1e-6, a1 - a0));
  }
  return stops[stops.length - 1][1];
}

export { WEEKDAYS_SHORT };
