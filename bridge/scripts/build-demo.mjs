#!/usr/bin/env node
// Deterministic synthetic demo data for Cauce. Never reads the real OpenCode DB.
// Run with: npm run demo (from bridge/).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeSessionDetail, computeSnapshot } from '../src/opencode.js';
import { MODEL_PRICING, SOURCE_DEMO } from '../src/format.js';
import { localDayStartWithOffset, localParts, zonedTimeToUtc } from '../src/time.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const FIXTURES_DIR = path.join(REPO_ROOT, 'fixtures');
const WEB_DATA_DIR = path.join(REPO_ROOT, 'web', 'data');
const IOS_DEMO_DIR = path.join(REPO_ROOT, 'ios', 'Cauce', 'Resources', 'Demo');

const TZ = 'Europe/Madrid';
const ANCHOR = Date.parse('2026-12-23T22:40:00+01:00');
const SEED = 20261223;

const TODAY_TOTAL = 22_000_000;
const WEEK_TOTAL = 150_000_000;
const MONTH_TOTAL = 620_000_000;
const ALL_TOTAL = 1_620_000_000;

const MODEL_SPECS = [
  { id: 'deepseek-v4.1-flash', providerID: 'opencode-go', variant: 'max', share: 0.38, speed: 49, ttft: 290 },
  { id: 'claude-haiku-5-5', providerID: 'opencode-go', variant: 'default', share: 0.18, speed: 60, ttft: 230 },
  { id: 'gpt-6-luna', providerID: 'opencode-go', variant: 'default', share: 0.14, speed: 45, ttft: 420 },
  { id: 'deepseek-v4-pro', providerID: 'opencode-go', variant: 'default', share: 0.11, speed: 44, ttft: 520 },
  { id: 'qwen/qwen4-35b-a3b', providerID: 'nvidia', variant: 'default', share: 0.09, speed: 54, ttft: 330 },
  { id: 'muse-ember-1.1', providerID: 'opencode-go', variant: 'default', share: 0.05, speed: 50, ttft: 350 },
  { id: 'beam-contributor', providerID: 'opencode', variant: 'default', share: 0.03, speed: 46, ttft: 400 },
  { id: 'hy4-flash-free', providerID: 'opencode', variant: 'default', share: 0.02, speed: 50, ttft: 340 },
];

const PROJECTS = [
  { id: 'proj_botanica', name: 'botanica-api', worktree: '/home/dev/repos/botanica-api' },
  { id: 'proj_cauce_ios', name: 'cauce-ios', worktree: '/home/dev/repos/cauce-ios' },
  { id: 'proj_panel_kiosko', name: 'panel-kiosko', worktree: '/home/dev/repos/panel-kiosko' },
  { id: 'proj_estudio_cbn', name: 'estudio-cbn', worktree: '/home/dev/repos/estudio-cbn' },
  { id: 'proj_motor_rutas', name: 'motor-rutas', worktree: '/home/dev/repos/motor-rutas' },
  { id: 'proj_huerto_urbano', name: 'huerto-urbano', worktree: '/home/dev/repos/huerto-urbano' },
  { id: 'proj_radio_taller', name: 'radio-taller', worktree: '/home/dev/repos/radio-taller' },
];

const TITLES = [
  'Refinar transición de la sesión en iOS',
  'Optimizar consultas del panel de flota',
  'Revisar índices de la base de datos',
  'Migrar checkout a Stripe',
  'Buscar referencias de Stripe en el código',
  'Rediseño del panel de flota',
  'Script de migración de socios',
  'Optimizar cálculo de rutas',
  'Añadir alertas de riego',
  'Ajustar mezclador de audio',
  'Actualizar iconos de la app',
  'Investigar caché de consultas',
  'Añadir modo oscuro al kiosco',
  'Corregir sincronización de pedidos',
  'Configurar despliegue en Fly.io',
  'Refactorizar autenticación de la API',
  'Añadir pruebas al módulo de riego',
  'Revisar accesibilidad del carrito',
  'Preparar seed de datos de ejemplo',
  'Depurar error de zona horaria',
  'Implementar exportación a CSV',
  'Migrar base de datos a SQLite',
  'Ajustar gráficas del panel de uso',
  'Crear endpoint de salud del puente',
  'Integrar búsqueda de productos',
  'Revisar rendimiento del servidor',
  'Añadir notificaciones de pedido listo',
  'Corregir cálculo de envío',
  'Limpiar componentes sin usar',
  'Documentar la API interna',
  'Preparar el escaparate de Navidad',
  'Renombrar marca y logotipo',
  'Ajustar formato de fechas en español',
  'Implementar filtros de sesiones',
  'Revisar el flujo de pago móvil',
  'Corregir estilos del formulario de alta',
  'Añadir paginación a la lista de socios',
  'Optimizar imágenes del catálogo',
  'Reparar el test de integración',
  'Actualizar dependencias del proyecto',
  'Diseñar el estado vacío de análisis',
  'Configurar la radio del taller',
  'Añadir programación de parrilla semanal',
  'Crear ficha de podcast',
  'Revisar la guía de estilo',
  'Implementar el calendario de siembra',
  'Dibujar el mapa de bancales',
  'Sincronizar datos del huerto',
  'Corregir rutas de reparto',
  'Añadir seguimiento en vivo',
  'Revisar permisos de conductores',
  'Preparar entrega del panel de pedidos',
  'Investigar lentitud del listado de clientes',
  'Corregir el informe mensual de ventas',
  'Diseñar onboarding de la app',
  'Añadir soporte de reintentos',
  'Revisar logs del puente',
  'Crear componente de tarjeta',
  'Migrar iconos a SF Symbols',
  'Ajustar contraste de colores',
  'Corregir desbordamiento en móvil',
  'Preparar entorno de pruebas',
  'Analizar consultas lentas',
  'Revisar la caché de la base de datos',
  'Implementar modo sin conexión',
  'Añadir validación del token',
  'Corregir el cálculo de totales',
  'Crear pruebas del generador demo',
  'Revisar el diseño de la barra de pestañas',
  'Añadir atajos de teclado',
  'Optimizar el mapa de calor',
  'Depurar el reloj de marea',
  'Revisar el flujo de onboarding',
  'Preparar capturas del proyecto',
  'Documentar variables de entorno',
  'Revisar el streamgraph de El Cauce',
];

const TOOL_SPECS = [
  { name: 'shell', weight: 26, min: 180, max: 2400 },
  { name: 'read', weight: 18, min: 25, max: 220 },
  { name: 'edit', weight: 12, min: 35, max: 500 },
  { name: 'write', weight: 8, min: 45, max: 650 },
  { name: 'grep', weight: 7, min: 60, max: 900 },
  { name: 'glob', weight: 5, min: 20, max: 180 },
  { name: 'websearch', weight: 4, min: 900, max: 4200 },
  { name: 'webfetch', weight: 3, min: 300, max: 2600 },
  { name: 'execute', weight: 4, min: 500, max: 4800 },
  { name: 'subagent', weight: 3, min: 4000, max: 45000 },
  { name: 'task', weight: 2, min: 3000, max: 30000 },
  { name: 'patch', weight: 2, min: 40, max: 450 },
  { name: 'skill', weight: 1, min: 40, max: 250 },
  { name: 'question', weight: 1, min: 900, max: 9000 },
];
const TOOL_WEIGHT_TOTAL = TOOL_SPECS.reduce((acc, t) => acc + t.weight, 0);

function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    chance(p) {
      return this.next() < p;
    },
  };
}

function r6(n) {
  return Math.round(n * 1e6) / 1e6;
}

function allocateByWeights(total, weights) {
  const sumW = weights.reduce((acc, w) => acc + w, 0);
  const raw = weights.map((w) => (total * w) / sumW);
  const floors = raw.map((v) => Math.floor(v));
  let remaining = total - floors.reduce((acc, v) => acc + v, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; remaining > 0; k += 1, remaining -= 1) {
    floors[order[k % order.length].i] += 1;
  }
  return floors;
}

function chooseTool(rng) {
  let roll = rng.next() * TOOL_WEIGHT_TOTAL;
  for (const spec of TOOL_SPECS) {
    roll -= spec.weight;
    if (roll <= 0) return spec;
  }
  return TOOL_SPECS[0];
}

function chooseToolCount(rng) {
  const roll = rng.next();
  if (roll < 0.2) return 0;
  if (roll < 0.55) return 1;
  if (roll < 0.83) return 2;
  if (roll < 0.95) return 3;
  return 4;
}

function chooseStepCount(index, rng) {
  if (index % 17 === 0) return rng.int(30, 48);
  if (index % 7 === 0) return rng.int(20, 24);
  return rng.int(4, 20);
}

function chooseErrorStepIndex(steps, index) {
  if (steps >= 10 && (index % 7 === 3 || index % 11 === 0)) {
    return Math.max(2, Math.min(steps - 2, Math.floor(steps * 0.65)));
  }
  return -1;
}

function stepCostFor(spec, tokens) {
  const price = MODEL_PRICING.get(spec.id) || { input: 0, output: 0, cacheRead: 0 };
  const amount =
    (tokens.input * price.input +
      (tokens.output + tokens.reasoning) * price.output +
      tokens.cacheRead * price.cacheRead +
      tokens.cacheWrite * price.input) /
    1_000_000;
  return r6(amount);
}

let toolSerial = 0;

/**
 * Build the relative timeline for one session. Offsets are milliseconds
 * relative to the first assistant step creation (t0).
 */
function buildTimeline(plan, spec, rng) {
  const stepCount = plan.steps;
  const errorStepIndex = chooseErrorStepIndex(stepCount, plan.index);
  const nonErrorIndices = [];
  for (let i = 0; i < stepCount; i += 1) {
    if (i !== errorStepIndex) nonErrorIndices.push(i);
  }

  // Distribute the exact session token budget over non-error steps.
  const stepWeights = nonErrorIndices.map(() => 0.72 + rng.next() * 0.56);
  const stepTotals = allocateByWeights(plan.tokens, stepWeights);
  const tokensByStep = new Map();
  nonErrorIndices.forEach((stepIdx, pos) => {
    const stepTotal = stepTotals[pos];
    const crWeight = 0.892 + rng.next() * 0.03;
    const inputWeight = 0.035 + rng.next() * 0.012;
    const outputWeight = 0.025 + rng.next() * 0.012;
    const reasoningWeight = 0.012 + rng.next() * 0.01;
    const writeWeight = 0.006 + rng.next() * 0.01;
    const [cacheRead, input, output, reasoning, cacheWrite] = allocateByWeights(stepTotal, [
      crWeight,
      inputWeight,
      outputWeight,
      reasoningWeight,
      writeWeight,
    ]);
    tokensByStep.set(stepIdx, { input, output, reasoning, cacheRead, cacheWrite });
  });

  // Timings and tools per step.
  const stepPlans = [];
  let prevCompletedOffset = 0;
  let gapBeforeStep = 0;

  for (let i = 0; i < stepCount; i += 1) {
    const isError = i === errorStepIndex;
    const tokens = isError
      ? { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 }
      : tokensByStep.get(i);
    const createdAtOffset = i === 0 ? 0 : prevCompletedOffset + gapBeforeStep;

    let ttftMs;
    let durationMs;
    let firstTokenOffset = null;
    if (isError) {
      ttftMs = null;
      durationMs = rng.int(900, 3200);
    } else {
      ttftMs = Math.max(130, spec.ttft + rng.int(-65, 150));
      const outReason = tokens.output + tokens.reasoning;
      const speed = Math.max(34, spec.speed + rng.int(-7, 9));
      durationMs = Math.max(1400, Math.round((outReason * 1000) / speed));
      if (ttftMs >= durationMs - 200) ttftMs = Math.max(130, durationMs - 300);
      firstTokenOffset = createdAtOffset + ttftMs;
    }

    const streamedOffset = isError ? null : createdAtOffset + durationMs;
    const completedOffset =
      createdAtOffset + durationMs + (isError ? 0 : rng.int(5, 25));

    // Tool calls live inside the step, after the first token.
    const tools = [];
    if (!isError) {
      const toolCount = chooseToolCount(rng);
      const stepBudget = Math.max(100, durationMs - (ttftMs ?? 0) - 80);
      for (let k = 0; k < toolCount; k += 1) {
        const toolSpec = chooseTool(rng);
        let toolDuration = rng.int(toolSpec.min, toolSpec.max);
        toolDuration = Math.min(toolDuration, Math.max(40, stepBudget));
        const latestStart = Math.max(0, stepBudget - toolDuration);
        const toolStart = createdAtOffset + (ttftMs ?? 0) + rng.int(0, latestStart);
        toolSerial += 1;
        const status = toolSerial % 59 === 17 ? 'error' : 'completed';
        tools.push({
          name: toolSpec.name,
          status,
          durationMs: toolDuration,
          createdAtOffset: toolStart,
        });
      }
    }
    tools.sort((a, b) => a.createdAtOffset - b.createdAtOffset);

    stepPlans.push({
      index: i,
      isError,
      tokens,
      cost: isError ? 0 : stepCostFor(spec, tokens),
      ttftMs,
      durationMs,
      createdAtOffset,
      firstTokenOffset,
      streamedOffset,
      completedOffset,
      tools,
    });

    prevCompletedOffset = completedOffset;
    if (i > 0) {
      // gapBeforeStep was consumed by this step; prepare the next gap.
      gapBeforeStep = 0;
    }
    if (i < stepCount - 1) {
      gapBeforeStep = rng.int(3500, 13000);
    }
  }

  // Prompts are placed before some steps (timestamps only, never text).
  const promptCount = Math.max(1, Math.round(stepCount / rng.int(3, 5)));
  const promptStepIndices = [];
  const usedPromptIndices = new Set();
  for (let k = 0; k < promptCount; k += 1) {
    let idx = Math.floor((k * stepCount) / promptCount);
    while (usedPromptIndices.has(idx) && idx < stepCount - 1) idx += 1;
    if (!usedPromptIndices.has(idx)) {
      usedPromptIndices.add(idx);
      promptStepIndices.push(idx);
    }
  }
  if (promptStepIndices.length === 0) promptStepIndices.push(0);
  const preDelay = rng.int(2200, 4800);
  const prompts = promptStepIndices.map((stepIdx, k) => {
    if (k === 0 || stepIdx === 0) {
      return { stepIndex: stepIdx, offset: stepIdx === 0 ? -preDelay : -preDelay };
    }
    const step = stepPlans[stepIdx];
    const prev = stepPlans[stepIdx - 1];
    const gap = step.createdAtOffset - prev.completedOffset;
    return { stepIndex: stepIdx, offset: prev.completedOffset + Math.round(gap * 0.35) };
  });
  prompts.sort((a, b) => a.offset - b.offset);

  const totalEndOffset = stepPlans[stepPlans.length - 1].completedOffset;
  const firstPromptOffset = prompts[0].offset;

  return {
    stepPlans,
    prompts,
    totalEndOffset,
    firstPromptOffset,
    preDelay,
  };
}

function dayPartsForOffset(offsetDays) {
  const dayStart = localDayStartWithOffset(ANCHOR, offsetDays, TZ);
  const p = localParts(dayStart, TZ);
  return {
    offsetDays,
    dayStart,
    year: p.year,
    month: p.month,
    day: p.day,
  };
}

function main() {
  const rng = makeRng(SEED);
  const todayParts = dayPartsForOffset(0);

  const projectsMap = new Map(PROJECTS.map((p) => [p.id, { id: p.id, name: p.name }]));

  const plans = [];

  // ---- Today: hand-scheduled rhythm with a clear 22 h peak ----------------
  const todaySpecs = [
    {
      modelIdx: 0,
      tokens: 4_400_000,
      steps: 34,
      projectId: 'proj_cauce_ios',
      titleIdx: 0,
      agent: 'build',
      active: true,
      end: null,
      outcome: null,
    },
    {
      modelIdx: 0,
      tokens: 2_200_000,
      steps: 18,
      projectId: 'proj_panel_kiosko',
      titleIdx: 1,
      agent: 'build',
      end: [20, 55, 0],
      outcome: 'succeeded',
    },
    {
      modelIdx: 0,
      tokens: 1_760_000,
      steps: 12,
      projectId: 'proj_panel_kiosko',
      titleIdx: 2,
      agent: 'explore',
      end: [20, 48, 0],
      outcome: 'succeeded',
      parentIndex: 1,
    },
    {
      modelIdx: 2,
      tokens: 2_080_000,
      steps: 16,
      projectId: 'proj_botanica',
      titleIdx: 3,
      agent: 'build',
      end: [22, 32, 0],
      outcome: 'succeeded',
    },
    {
      modelIdx: 2,
      tokens: 1_000_000,
      steps: 8,
      projectId: 'proj_botanica',
      titleIdx: 4,
      agent: 'general',
      end: [22, 28, 0],
      outcome: 'succeeded',
      parentIndex: 3,
    },
    {
      modelIdx: 1,
      tokens: 3_960_000,
      steps: 24,
      projectId: 'proj_estudio_cbn',
      titleIdx: 5,
      agent: 'build',
      end: [11, 25, 0],
      outcome: 'succeeded',
    },
    {
      modelIdx: 3,
      tokens: 2_420_000,
      steps: 14,
      projectId: 'proj_botanica',
      titleIdx: 6,
      agent: 'build',
      end: [13, 35, 0],
      outcome: 'succeeded',
    },
    {
      modelIdx: 4,
      tokens: 1_980_000,
      steps: 12,
      projectId: 'proj_motor_rutas',
      titleIdx: 7,
      agent: 'build',
      end: [19, 5, 0],
      outcome: 'interrupted',
    },
    {
      modelIdx: 5,
      tokens: 1_100_000,
      steps: 9,
      projectId: 'proj_huerto_urbano',
      titleIdx: 8,
      agent: 'general',
      end: [15, 10, 0],
      outcome: 'succeeded',
    },
    {
      modelIdx: 6,
      tokens: 660_000,
      steps: 6,
      projectId: 'proj_radio_taller',
      titleIdx: 9,
      agent: 'build',
      end: [9, 35, 0],
      outcome: 'succeeded',
    },
    {
      modelIdx: 7,
      tokens: 440_000,
      steps: 5,
      projectId: 'proj_cauce_ios',
      titleIdx: 10,
      agent: 'explore',
      end: [8, 45, 0],
      outcome: 'succeeded',
    },
  ];

  for (let i = 0; i < todaySpecs.length; i += 1) {
    const item = todaySpecs[i];
    const spec = MODEL_SPECS[item.modelIdx];
    let endAt = null;
    if (item.active) {
      endAt = ANCHOR - 45_000;
    } else {
      const [hour, minute, second] = item.end;
      endAt = zonedTimeToUtc(todayParts.year, todayParts.month, todayParts.day, hour, minute, second, 0, TZ);
    }
    plans.push({
      index: i,
      id: i === 0 ? 'ses_demo_live' : `ses_demo_${String(i).padStart(4, '0')}`,
      spec,
      tokens: item.tokens,
      steps: item.steps,
      projectId: item.projectId,
      title: TITLES[item.titleIdx],
      agent: item.agent,
      active: Boolean(item.active),
      dayParts: todayParts,
      endAt,
      outcome: item.outcome,
      parentIndex: item.parentIndex ?? null,
      bucket: 'today',
    });
  }

  // ---- Earlier buckets ----------------------------------------------------
  const earlierBuckets = [
    {
      name: 'prior6',
      offsets: [-6, -5, -4, -3, -2, -1],
      total: WEEK_TOTAL - TODAY_TOTAL,
      counts: [2, 2, 1, 1, 1, 1, 1, 1],
      startIndex: 11,
      assignOffset: (i) => [-6, -5, -4, -3, -2, -1][i % 6],
    },
    {
      name: 'days23',
      offsets: Array.from({ length: 23 }, (_, i) => -29 + i),
      total: MONTH_TOTAL - WEEK_TOTAL,
      counts: [5, 3, 2, 2, 2, 1, 1, 2],
      startIndex: 21,
      assignOffset: (i, count, offsets) => offsets[Math.floor((i * offsets.length) / count)],
    },
    {
      name: 'days60',
      offsets: Array.from({ length: 60 }, (_, i) => -89 + i),
      total: ALL_TOTAL - MONTH_TOTAL,
      counts: [11, 6, 4, 4, 3, 3, 3, 3],
      startIndex: 39,
      assignOffset: (i, count, offsets) => offsets[Math.floor((i * offsets.length) / count)],
    },
  ];

  for (const bucket of earlierBuckets) {
    const modelTotals = allocateByWeights(
      bucket.total,
      MODEL_SPECS.map((s) => s.share),
    );
    const bucketPlans = [];
    let index = bucket.startIndex;
    for (let m = 0; m < MODEL_SPECS.length; m += 1) {
      const spec = MODEL_SPECS[m];
      const count = bucket.counts[m];
      const weights = Array.from({ length: count }, () => 0.65 + rng.next() * 0.7);
      const totals = allocateByWeights(modelTotals[m], weights);
      for (let k = 0; k < count; k += 1) {
        const project = PROJECTS[index % PROJECTS.length];
        bucketPlans.push({
          index,
          id: `ses_demo_${String(index).padStart(4, '0')}`,
          spec,
          tokens: totals[k],
          steps: chooseStepCount(index, rng),
          projectId: project.id,
          title: TITLES[index],
          agent: 'build',
          active: false,
          outcome: null,
          parentIndex: null,
          bucket: bucket.name,
          offsetDays: 0,
        });
        index += 1;
      }
    }
    bucketPlans.forEach((plan, i) => {
      plan.offsetDays = bucket.assignOffset(i, bucketPlans.length, bucket.offsets);
    });
    // Link some sessions as subagents of a same-day top-level session.
    for (let i = 1; i < bucketPlans.length; i += 1) {
      if (i % 6 === 5) {
        const prev = bucketPlans[i - 1];
        if (prev.offsetDays === bucketPlans[i].offsetDays && prev.parentIndex === null) {
          bucketPlans[i].parentIndex = prev.index;
          bucketPlans[i].agent = rng.pick(['explore', 'general']);
        }
      }
    }
    for (const plan of bucketPlans) {
      plan.dayParts = dayPartsForOffset(plan.offsetDays);
      const endHour = rng.int(10, 22);
      const endMinute = rng.int(0, 59);
      plan.endAt = zonedTimeToUtc(
        plan.dayParts.year,
        plan.dayParts.month,
        plan.dayParts.day,
        endHour,
        endMinute,
        0,
        0,
        TZ,
      );
      plans.push(plan);
    }
  }

  plans.sort((a, b) => a.index - b.index);
  if (plans.length !== TITLES.length) {
    throw new Error(`Unexpected plan count: ${plans.length}`);
  }

  // Ensure top-level agents vary a little on earlier sessions.
  for (const plan of plans) {
    if (plan.bucket !== 'today' && plan.parentIndex === null && plan.index % 9 === 4) {
      plan.agent = 'general';
    }
  }

  // Resolve parent ids.
  const planByIndex = new Map(plans.map((p) => [p.index, p]));
  for (const plan of plans) {
    if (plan.parentIndex !== null) {
      const parent = planByIndex.get(plan.parentIndex);
      if (parent) plan.parentId = parent.id;
      else plan.parentIndex = null;
    }
    if (!plan.parentId) plan.parentId = null;
  }

  const data = {
    sessions: [],
    projects: projectsMap,
    userMessages: [],
    assistantMessages: [],
    toolParts: [],
    activity: [],
  };

  // Generate each session's events.
  let globalMessageCounter = 0;
  for (const plan of plans) {
    const spec = plan.spec;
    const timeline = buildTimeline(plan, spec, rng);

    // Choose/clamp the session end so it stays inside its local day.
    let endAt = plan.endAt;
    if (!plan.active) {
      const totalSpan = timeline.totalEndOffset - timeline.firstPromptOffset;
      const earliest = zonedTimeToUtc(
        plan.dayParts.year,
        plan.dayParts.month,
        plan.dayParts.day,
        7,
        0,
        0,
        0,
        TZ,
      );
      const latest = zonedTimeToUtc(
        plan.dayParts.year,
        plan.dayParts.month,
        plan.dayParts.day,
        23,
        45,
        0,
        0,
        TZ,
      );
      if (endAt - totalSpan < earliest) endAt = earliest + totalSpan;
      if (endAt > latest) endAt = latest;
      if (endAt - totalSpan < earliest) {
        // Extremely rare: compress timing to fit the day window.
        const scale = (latest - earliest) / totalSpan;
        const rescale = (offset) => Math.round(offset * scale);
        timeline.totalEndOffset = rescale(timeline.totalEndOffset);
        timeline.firstPromptOffset = rescale(timeline.firstPromptOffset);
        timeline.prompts = timeline.prompts.map((p) => ({ ...p, offset: rescale(p.offset) }));
        for (const step of timeline.stepPlans) {
          step.createdAtOffset = rescale(step.createdAtOffset);
          step.completedOffset = rescale(step.completedOffset);
          if (step.streamedOffset !== null) step.streamedOffset = rescale(step.streamedOffset);
          if (step.firstTokenOffset !== null) step.firstTokenOffset = rescale(step.firstTokenOffset);
          for (const tool of step.tools) tool.createdAtOffset = rescale(tool.createdAtOffset);
        }
        endAt = latest;
      }
      plan.endAt = endAt;
    }

    const t0 = endAt - timeline.totalEndOffset;
    const sessionStart = t0 + timeline.firstPromptOffset;
    const sessionEnd = endAt; // last step completed offset

    const sessionId = plan.id;
    const title = plan.title;

    // Fields for session row (fallback columns mirror step sums).
    const colTokens = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };
    let colCost = 0;
    const stepRows = [];

    for (const step of timeline.stepPlans) {
      globalMessageCounter += 1;
      const stepId = `msg_demo_${String(plan.index).padStart(3, '0')}_${String(step.index).padStart(3, '0')}`;
      const createdAt = t0 + step.createdAtOffset;
      const firstTokenAt = step.firstTokenOffset === null ? null : t0 + step.firstTokenOffset;
      const streamedAt = step.streamedOffset === null ? null : t0 + step.streamedOffset;
      const completedAt = t0 + step.completedOffset;

      colTokens.input += step.tokens.input;
      colTokens.output += step.tokens.output;
      colTokens.reasoning += step.tokens.reasoning;
      colTokens.cacheRead += step.tokens.cacheRead;
      colTokens.cacheWrite += step.tokens.cacheWrite;
      colCost += step.cost;

      data.activity.push({ sessionId, at: createdAt });

      const toolRows = step.tools.map((tool, ordinal) => {
        const createdAtTool = t0 + tool.createdAtOffset;
        data.activity.push({ sessionId, at: createdAtTool });
        return {
          sessionId,
          messageId: stepId,
          name: tool.name,
          status: tool.status,
          createdAt: createdAtTool,
          durationMs: tool.durationMs,
          ordinal: globalMessageCounter * 100 + ordinal,
        };
      });
      data.toolParts.push(...toolRows);

      const finish = step.isError ? 'error' : toolRows.length > 0 ? 'tool-calls' : 'stop';
      stepRows.push({
        id: stepId,
        sessionId,
        seq: step.index,
        at: createdAt,
        createdAt,
        firstTokenAt,
        streamedAt,
        completedAt,
        firstTokenMs: firstTokenAt !== null ? firstTokenAt - createdAt : null,
        durationMs: streamedAt !== null ? streamedAt - createdAt : completedAt - createdAt,
        agent: plan.agent,
        modelRaw: {
          id: spec.id,
          providerID: spec.providerID,
          variant: spec.variant,
        },
        tokens: step.tokens,
        hasTokens: !step.isError,
        cost: step.cost,
        finish,
        rawFinish: finish,
        hasModel: true,
      });
    }
    data.assistantMessages.push(...stepRows);

    for (const prompt of timeline.prompts) {
      const at = t0 + prompt.offset;
      data.userMessages.push({ sessionId, at });
      data.activity.push({ sessionId, at });
    }

    let outcome = plan.outcome;
    if (!plan.active && !outcome) {
      if (plan.index % 13 === 0) outcome = 'failed';
      else if (plan.index % 17 === 0) outcome = 'interrupted';
      else outcome = 'succeeded';
    }

    data.sessions.push({
      id: sessionId,
      projectId: plan.projectId,
      parentId: plan.parentId,
      title,
      version: '2.6.4',
      agent: plan.agent,
      modelRaw: { id: spec.id, providerID: spec.providerID, variant: spec.variant },
      colCost: r6(colCost),
      colTokens,
      timeCreated: sessionStart,
      timeUpdated: sessionEnd,
      timeBusy: sessionStart,
      timeIdle: plan.active ? null : sessionEnd,
      idleOutcome: plan.active ? null : outcome,
    });
  }

  const now = ANCHOR;
  const snapshotOptions = { tz: TZ, now, limit: 100, source: SOURCE_DEMO };
  const snapshots = {
    today: computeSnapshot(data, { ...snapshotOptions, range: 'today' }),
    '7d': computeSnapshot(data, { ...snapshotOptions, range: '7d' }),
    '30d': computeSnapshot(data, { ...snapshotOptions, range: '30d' }),
    all: computeSnapshot(data, { ...snapshotOptions, range: 'all' }),
  };

  // Details for every session id that appears in any snapshot (plus all data
  // sessions, which are all reachable from demo-all with limit 100).
  const detailIds = new Set();
  for (const snap of Object.values(snapshots)) {
    for (const session of snap.sessions) detailIds.add(session.id);
    for (const session of snap.active) detailIds.add(session.id);
  }
  for (const session of data.sessions) detailIds.add(session.id);
  const orderedIds = Array.from(detailIds).sort();
  const details = {};
  for (const id of orderedIds.slice(0, 80)) {
    const detail = computeSessionDetail(data, id, { now, tz: TZ, source: SOURCE_DEMO });
    if (detail) details[id] = detail;
  }

  const outputs = new Map([
    ['demo-today.json', snapshots.today],
    ['demo-7d.json', snapshots['7d']],
    ['demo-30d.json', snapshots['30d']],
    ['demo-all.json', snapshots.all],
    ['demo-session-details.json', details],
  ]);

  const dirs = [FIXTURES_DIR, WEB_DATA_DIR, IOS_DEMO_DIR];
  for (const dir of dirs) fs.mkdirSync(dir, { recursive: true });

  for (const [name, payload] of outputs) {
    const text = `${JSON.stringify(payload, null, 2)}\n`;
    for (const dir of dirs) {
      fs.writeFileSync(path.join(dir, name), text, 'utf8');
    }
  }

  const summaryLine = Object.entries(snapshots)
    .map(([key, snap]) => `${key}: ${snap.summary.totalTokens} tok / $${snap.summary.cost.toFixed(2)} / ${snap.sessionTotal} sesiones / peak ${snap.summary.peakHour}h`)
    .join(' · ');
  console.log(`Demo generado (${plans.length} sesiones, ${data.assistantMessages.length} pasos): ${summaryLine}`);
}

main();
