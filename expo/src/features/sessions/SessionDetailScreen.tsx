import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCauce } from '../../store/CauceProvider';
import { useTheme } from '../../useTheme';
import { PAGE_PADDING, finishLabel, sessionStatusInfo, toolIcon } from '../../theme';
import {
  clamp,
  fmtCurrency,
  fmtDuration,
  fmtInt,
  fmtPercent,
  fmtSpeed,
  fmtTime,
  fmtTokens,
} from '../../format';
import type { SessionStatus, SessionSummary, Step, ToolUsage } from '../../types';
import { hapticSelection } from '../../haptics';
import {
  AppText,
  DemoPill,
  ErrorPanel,
  ft,
  Hairline,
  IconButton,
  ModelOrb,
  PulseDot,
  Skeleton,
} from '../../components/Controls';
import { GlassPanel } from '../../components/Glass';
import { OceanBackground } from '../../components/Background';
import { PulsePanel } from './PulsePanel';
import {
  compositionAriaLabel,
  compositionBarWeights,
  compositionRows,
  countLabel,
  nonNeg,
  resolveDetailTimeZone,
  sessionDateRange,
  statusPalette,
  stepSpeedBits,
  stepTotal,
  tallestStepIndex,
  toolCaption,
  toolChipList,
  toolDisplay,
  toolSuccessRate,
} from './sessionsSupport';

const EMPTY_STEPS: Step[] = [];
const EMPTY_TOOLS: ToolUsage[] = [];

/**
 * Session detail (stack route, no tab bar):
 * OceanBackground → fixed back header → scrollable instrument panels.
 */
export function SessionDetailScreen({ id }: { id: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    details,
    detailErrors,
    loadDetail,
    isDemo,
    connectionStatus,
    hapticsEnabled,
    todaySnapshot,
    sessionsSnapshot,
  } = useCauce();

  const detail = details[id];
  const error = detailErrors[id];
  const existingDetail = details[id];
  const [loading, setLoading] = useState(!details[id]);
  const requestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    if (existingDetail) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
    const seq = ++requestRef.current;
    setLoading(true);
    void loadDetail(id).finally(() => {
      if (!cancelled && requestRef.current === seq) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [id, existingDetail, loadDetail]);

  const retry = useCallback(() => {
    const seq = ++requestRef.current;
    setLoading(true);
    void loadDetail(id).finally(() => {
      if (requestRef.current === seq) setLoading(false);
    });
  }, [id, loadDetail]);

  const goBack = useCallback(() => {
    const navigator = router as unknown as { canGoBack?: () => boolean };
    if (typeof navigator.canGoBack === 'function' && navigator.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const steps = detail && Array.isArray(detail.steps) ? detail.steps : EMPTY_STEPS;
  const tools = detail && Array.isArray(detail.tools) ? detail.tools : EMPTY_TOOLS;

  // Step selection is shared by the pulse chart and the chronology.
  const defaultIdx = useMemo(() => tallestStepIndex(steps), [steps]);
  const resetKey = detail ? `${detail.session.id}:${detail.generatedAt}:${steps.length}` : `none:${id}`;
  const [selectedIdx, setSelectedIdx] = useState(defaultIdx);
  const selectedRef = useRef(selectedIdx);

  useLayoutEffect(() => {
    selectedRef.current = defaultIdx;
    setSelectedIdx(defaultIdx);
  }, [defaultIdx, resetKey]);

  const selectStep = useCallback(
    (index: number) => {
      if (steps.length === 0) return;
      const next = clamp(Math.round(index), 0, steps.length - 1);
      if (next === selectedRef.current) return;
      selectedRef.current = next;
      setSelectedIdx(next);
      hapticSelection(hapticsEnabled);
    },
    [steps.length, hapticsEnabled],
  );

  const tz = resolveDetailTimeZone(todaySnapshot?.range.timezone, sessionsSnapshot?.range.timezone);
  const safeIdx = steps.length > 0 ? clamp(selectedIdx, 0, steps.length - 1) : 0;

  if (!detail) {
    return (
      <View style={[styles.root, { backgroundColor: theme.bgTop }]}>
        <OceanBackground />
        <DetailHeaderBar onBack={goBack} topInset={insets.top} />
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
            <DetailSkeleton />
          ) : (
            <ErrorPanel message={error ?? 'No se pudo cargar el detalle de la sesión.'} onRetry={retry} />
          )}
        </ScrollView>
      </View>
    );
  }

  const session = detail.session;
  const isDemoDetail = isDemo || detail.source?.kind === 'demo';
  const pulseActive = isDemoDetail || connectionStatus.kind !== 'offline';

  return (
    <View style={[styles.root, { backgroundColor: theme.bgTop }]}>
      <OceanBackground />
      <DetailHeaderBar onBack={goBack} topInset={insets.top} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <HeroPanel session={session} tz={tz} isDemo={isDemoDetail} pulseActive={pulseActive} />
        <CompositionPanel session={session} />
        <QuickFactsPanel session={session} stepCount={steps.length} />
        <PulsePanel steps={steps} tz={tz} selected={safeIdx} onSelect={selectStep} resetKey={resetKey} />
        <ToolsPanel tools={tools} />
        <ChronologyPanel steps={steps} tz={tz} selected={safeIdx} onSelect={selectStep} />
        <AppText
          style={[ft('medium', 12, 17), { color: theme.muted, textAlign: 'center', marginTop: 2, paddingHorizontal: 8 }]}
        >
          {isDemoDetail
            ? 'Sesión de datos de ejemplo · sin contenido de mensajes'
            : 'Sesión en vivo desde el bridge · sin contenido de mensajes'}
        </AppText>
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

function DetailHeaderBar({ onBack, topInset }: { onBack: () => void; topInset: number }) {
  const theme = useTheme();
  return (
    <View style={[styles.headerWrap, { paddingTop: topInset + 6 }]}>
      <View style={styles.headerRow}>
        <IconButton name="chevron-back" label="Volver" onPress={onBack} testID="detail-back" />
        <View style={styles.headerTitleWrap}>
          <AppText style={[ft('bold', 17, 22), { color: theme.ink }]} numberOfLines={1} accessibilityRole="header">
            Sesión
          </AppText>
        </View>
        <View style={styles.headerSpacer} />
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function StatusPill({ status, pulseActive }: { status: SessionStatus; pulseActive: boolean }) {
  const theme = useTheme();
  const info = sessionStatusInfo(status);
  const { color, bg } = statusPalette(theme, info.tone);
  const isActive = status === 'active';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        borderRadius: 999,
        backgroundColor: bg,
        paddingHorizontal: 10,
        paddingVertical: 5,
      }}
    >
      {isActive ? (
        <View style={{ marginHorizontal: -4 }}>
          <PulseDot color={color} size={6} active={pulseActive} />
        </View>
      ) : (
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      )}
      <AppText style={[ft('bold', 12, 16), { color }]} numberOfLines={1}>
        {info.label}
      </AppText>
    </View>
  );
}

function HeroPanel({
  session,
  tz,
  isDemo,
  pulseActive,
}: {
  session: SessionSummary;
  tz: string;
  isDemo: boolean;
  pulseActive: boolean;
}) {
  const theme = useTheme();
  const model = session.model;
  const title = session.title?.trim() || 'Sesión sin título';
  const isSub = session.isSubagent || !!session.parentID;
  const pillStyle = {
    backgroundColor: theme.panelFill,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  };
  const cache = fmtPercent(session.cacheHitRate, 0);
  return (
    <GlassPanel corner={28} contentStyle={{ padding: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <ModelOrb modelID={model?.id ?? ''} providerID={model?.providerID} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText style={[ft('semibold', 15.5, 20), { color: theme.ink }]} numberOfLines={1}>
            {model?.name || 'Modelo desconocido'}
          </AppText>
          <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, marginTop: 1 }]} numberOfLines={1}>
            {`${model?.providerID || 'OpenCode'}${session.agent ? ` · agente ${session.agent}` : ''}`}
          </AppText>
        </View>
        <StatusPill status={session.status ?? 'completed'} pulseActive={pulseActive} />
      </View>

      <AppText
        style={[ft('heavy', 24, 29), { color: theme.ink, letterSpacing: -0.3, marginTop: 12 }]}
        accessibilityRole="header"
      >
        {title}
      </AppText>

      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
        <AppText style={[ft('medium', 12.5, 17), { color: theme.muted }]}>
          {`${session.project?.name || 'Sin proyecto'} · ${sessionDateRange(session, tz)}`}
        </AppText>
        {isSub ? (
          <View style={{ backgroundColor: theme.panelFill, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 }}>
            <AppText style={[ft('semibold', 11, 15), { color: theme.muted }]}>subagente</AppText>
          </View>
        ) : null}
        {isDemo ? <DemoPill compact /> : null}
      </View>

      <Hairline style={{ marginVertical: 12 }} />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <View style={{ flexShrink: 1 }}>
          <AppText
            style={[ft('heavy', 40, 44), { color: theme.ink, letterSpacing: -0.8, fontVariant: ['tabular-nums'] }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {fmtTokens(session.totalTokens)}
          </AppText>
          <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, marginTop: 2 }]}>tokens totales</AppText>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, flexShrink: 1 }}>
          <View style={pillStyle}>
            <AppText style={[ft('semibold', 12.5, 17), { color: theme.ink, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
              {`coste ${fmtCurrency(session.cost)}`}
            </AppText>
          </View>
          <View style={pillStyle}>
            <AppText style={[ft('semibold', 12.5, 17), { color: theme.ink, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
              {`caché ${cache}`}
            </AppText>
          </View>
        </View>
      </View>
    </GlassPanel>
  );
}

function PanelHead({ title, caption }: { title: string; caption?: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
      <AppText style={[ft('bold', 20, 25), { color: theme.ink }]} accessibilityRole="header">
        {title}
      </AppText>
      {caption ? (
        <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, flexShrink: 1 }]} numberOfLines={1}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Composition                                                         */
/* ------------------------------------------------------------------ */

function CompositionPanel({ session }: { session: SessionSummary }) {
  const theme = useTheme();
  const rows = compositionRows(session, theme);
  const weights = compositionBarWeights(rows);
  return (
    <GlassPanel corner={28} contentStyle={{ padding: 18 }}>
      <PanelHead title="Composición" caption={`${fmtTokens(session.totalTokens)} tokens`} />
      <View
        style={{
          height: 14,
          flexDirection: 'row',
          borderRadius: 7,
          overflow: 'hidden',
          backgroundColor: theme.track,
          marginTop: 12,
        }}
        accessible
        accessibilityRole="image"
        accessibilityLabel={compositionAriaLabel(rows)}
      >
        {weights.map(({ row, weight }) => (
          <View key={row.key} style={{ flex: weight, minWidth: 3, backgroundColor: row.color }} />
        ))}
      </View>
      <View style={{ marginTop: 12 }}>
        {rows.map((row, index) => (
          <React.Fragment key={row.key}>
            {index > 0 ? <Hairline /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: row.color }} />
              <AppText style={[ft('medium', 14.5, 19), { color: theme.ink, flex: 1 }]} numberOfLines={1}>
                {row.label}
              </AppText>
              <AppText style={[ft('semibold', 14.5, 19), { color: theme.ink, fontVariant: ['tabular-nums'] }]}>
                {fmtTokens(row.value)}
              </AppText>
              <AppText
                style={[ft('medium', 12.5, 17), { color: theme.muted, width: 58, textAlign: 'right', fontVariant: ['tabular-nums'] }]}
              >
                {fmtPercent(row.share, 1)}
              </AppText>
            </View>
          </React.Fragment>
        ))}
      </View>
    </GlassPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Quick facts                                                         */
/* ------------------------------------------------------------------ */

function QuickFactsPanel({ session, stepCount }: { session: SessionSummary; stepCount: number }) {
  const theme = useTheme();
  const success = toolSuccessRate(session);
  const stepsShown = stepCount > 0 ? stepCount : nonNeg(session.steps);
  const calls = nonNeg(session.toolCalls);
  const tiles: { label: string; value: string; caption?: string }[] = [
    { label: 'TTFT medio', value: fmtDuration(session.avgFirstTokenMs) },
    { label: 'Velocidad', value: fmtSpeed(session.outputSpeed) },
    { label: 'Pasos', value: fmtInt(stepsShown) },
    {
      label: 'Herramientas',
      value: success === null ? '—' : fmtPercent(success),
      caption: calls > 0 ? countLabel(calls, 'llamada', 'llamadas') : 'sin llamadas',
    },
  ];
  return (
    <GlassPanel corner={28} contentStyle={{ padding: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {tiles.map((tile) => (
        <View
          key={tile.label}
          style={{ width: '48%', flexGrow: 1, backgroundColor: theme.panelFill, borderRadius: 16, padding: 12, minHeight: 68 }}
        >
          <AppText style={[ft('semibold', 12, 16), { color: theme.muted }]} numberOfLines={1}>
            {tile.label}
          </AppText>
          <AppText
            style={[ft('heavy', 19, 25), { color: theme.ink, marginTop: 3, fontVariant: ['tabular-nums'] }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {tile.value}
          </AppText>
          {tile.caption ? (
            <AppText style={[ft('medium', 11.5, 15), { color: theme.muted, marginTop: 1 }]} numberOfLines={1}>
              {tile.caption}
            </AppText>
          ) : null}
        </View>
      ))}
    </GlassPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Tools                                                               */
/* ------------------------------------------------------------------ */

function ToolsPanel({ tools }: { tools: ToolUsage[] }) {
  const theme = useTheme();
  const sorted = useMemo(
    () =>
      [...tools].sort((a, b) => {
        const byCalls = (b.calls ?? 0) - (a.calls ?? 0);
        if (byCalls !== 0) return byCalls;
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      }),
    [tools],
  );
  return (
    <GlassPanel corner={28} contentStyle={{ padding: 18 }}>
      <PanelHead title="Herramientas" caption="Llamadas y fiabilidad" />
      {sorted.length === 0 ? (
        <AppText style={[ft('medium', 14, 20), { color: theme.muted, marginTop: 10 }]}>
          Sin herramientas registradas.
        </AppText>
      ) : (
        <View style={{ marginTop: 4 }}>
          {sorted.map((tool, index) => {
            const display = toolDisplay(tool);
            return (
              <React.Fragment key={tool.name}>
                {index > 0 ? <Hairline /> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 11,
                      backgroundColor: theme.panelFill,
                      borderWidth: 1,
                      borderColor: theme.line,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name={toolIcon(tool.name)} size={17} color={theme.aqua} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                      <AppText style={[ft('semibold', 14.5, 19), { color: theme.ink, flexShrink: 1 }]} numberOfLines={1}>
                        {tool.name}
                      </AppText>
                      <AppText style={[ft('semibold', 12.5, 17), { color: theme.muted }]} numberOfLines={1}>
                        {countLabel(display.calls, 'llamada', 'llamadas')}
                      </AppText>
                    </View>
                    <View
                      style={{
                        height: 4,
                        borderRadius: 999,
                        backgroundColor: theme.track,
                        marginTop: 5,
                        overflow: 'hidden',
                        flexDirection: 'row',
                      }}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    >
                      {display.calls > 0 ? (
                        <>
                          {display.rate > 0 ? (
                            <View style={{ width: `${display.rate * 100}%`, backgroundColor: theme.aqua }} />
                          ) : null}
                          {display.rate < 1 ? (
                            <View style={{ flex: 1, backgroundColor: theme.coral, opacity: 0.85 }} />
                          ) : null}
                        </>
                      ) : null}
                    </View>
                    <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, marginTop: 5 }]} numberOfLines={2}>
                      {toolCaption(display)}
                    </AppText>
                  </View>
                </View>
              </React.Fragment>
            );
          })}
        </View>
      )}
    </GlassPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Chronology                                                          */
/* ------------------------------------------------------------------ */

function ChronologyPanel({
  steps,
  tz,
  selected,
  onSelect,
}: {
  steps: Step[];
  tz: string;
  selected: number;
  onSelect: (index: number) => void;
}) {
  const theme = useTheme();
  return (
    <GlassPanel corner={28} contentStyle={{ padding: 18 }}>
      <PanelHead title="Cronología" caption={countLabel(steps.length, 'paso', 'pasos')} />
      {steps.length === 0 ? (
        <AppText style={[ft('medium', 14, 20), { color: theme.muted, marginTop: 10 }]}>
          Esta sesión no registró pasos.
        </AppText>
      ) : (
        <View style={{ marginTop: 4 }}>
          {steps.map((step, index) => {
            const isSelected = index === selected;
            return (
              <React.Fragment key={step.id || `step-${index}`}>
                {index > 0 ? <Hairline style={{ marginLeft: 40 }} /> : null}
                <ChronologyRow
                  step={step}
                  index={index}
                  tz={tz}
                  selected={isSelected}
                  onPress={onSelect}
                />
              </React.Fragment>
            );
          })}
        </View>
      )}
    </GlassPanel>
  );
}

function ChronologyRow({
  step,
  index,
  tz,
  selected,
  onPress,
}: {
  step: Step;
  index: number;
  tz: string;
  selected: boolean;
  onPress: (index: number) => void;
}) {
  const theme = useTheme();
  const chips = toolChipList(step.toolNames, 3);
  const speed = stepSpeedBits(step);
  const tokens = fmtTokens(stepTotal(step));
  const finish = finishLabel(step.finish);
  const time = fmtTime(step.at, tz);
  return (
    <Pressable
      onPress={() => onPress(index)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Paso ${index + 1}, ${time}, ${finish}, ${tokens} tokens${selected ? ', seleccionado' : ''}`}
      testID={`chronology-step-${index + 1}`}
      style={({ pressed }) => [
        {
          minHeight: 54,
          paddingVertical: 9,
          paddingHorizontal: 6,
          borderRadius: 12,
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 8,
          backgroundColor: selected ? theme.coralSoft : pressed ? theme.panelFill : 'transparent',
        },
      ]}
    >
      <AppText
        style={[ft('bold', index >= 99 ? 12.5 : 14, 18), { width: 26, paddingTop: 1, color: selected ? theme.coral : theme.muted }]}
        numberOfLines={1}
      >
        {String(index + 1).padStart(2, '0')}
      </AppText>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, rowGap: 2 }}>
          <AppText style={[ft('semibold', 13.5, 18), { color: theme.ink }]}>{time}</AppText>
          <AppText style={[ft('medium', 12.5, 17), { color: step.finish === 'error' ? theme.coral : theme.muted }]}>
            {finish}
          </AppText>
        </View>
        {chips.visible.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
            {chips.visible.map((name, i) => (
              <View key={`${name}-${i}`} style={[styles.miniChip, { backgroundColor: theme.panelFill }]}>
                <AppText style={[ft('semibold', 11.5, 15), { color: theme.muted }]}>{name}</AppText>
              </View>
            ))}
            {chips.more > 0 ? (
              <View style={[styles.miniChip, { backgroundColor: theme.panelFill }]}>
                <AppText style={[ft('semibold', 11.5, 15), { color: theme.muted }]}>{`+${chips.more}`}</AppText>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
        <AppText style={[ft('bold', 14, 19), { color: theme.ink, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
          {tokens}
        </AppText>
        {speed ? (
          <AppText style={[ft('medium', 11.5, 15), { color: theme.muted, marginTop: 2 }]} numberOfLines={1}>
            {speed}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Skeleton                                                            */
/* ------------------------------------------------------------------ */

function DetailSkeleton() {
  const theme = useTheme();
  return (
    <>
      <GlassPanel corner={28} contentStyle={{ padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Skeleton height={44} width={44} corner={22} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton height={15} width="55%" corner={7} />
            <Skeleton height={11} width="38%" corner={6} />
          </View>
          <Skeleton height={28} width={82} corner={999} />
        </View>
        <Skeleton height={24} width="82%" corner={8} style={{ marginTop: 16 }} />
        <Skeleton height={13} width="58%" corner={6} style={{ marginTop: 10 }} />
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.line, marginVertical: 14 }} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
          <View>
            <Skeleton height={40} width={124} corner={10} />
            <Skeleton height={11} width={88} corner={6} style={{ marginTop: 8 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Skeleton height={30} width={96} corner={999} />
            <Skeleton height={30} width={88} corner={999} />
          </View>
        </View>
      </GlassPanel>

      <GlassPanel corner={28} contentStyle={{ padding: 18 }}>
        <Skeleton height={20} width={136} corner={8} />
        <Skeleton height={14} width="100%" corner={7} style={{ marginTop: 14 }} />
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
            <Skeleton height={8} width={8} corner={4} />
            <Skeleton height={13} width="34%" corner={6} />
            <View style={{ flex: 1 }} />
            <Skeleton height={13} width={54} corner={6} />
            <Skeleton height={12} width={46} corner={6} />
          </View>
        ))}
      </GlassPanel>

      <GlassPanel corner={28} contentStyle={{ padding: 18 }}>
        <Skeleton height={20} width={168} corner={8} />
        <Skeleton height={58} width="100%" corner={16} style={{ marginTop: 12 }} />
        <Skeleton height={152} width="100%" corner={16} style={{ marginTop: 12 }} />
      </GlassPanel>

      <GlassPanel corner={28} contentStyle={{ padding: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={68} width="48%" corner={16} style={{ flexGrow: 1 }} />
        ))}
      </GlassPanel>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 6,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    gap: 14,
  },
  headerWrap: {
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
  },
  headerRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },
  miniChip: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
});
