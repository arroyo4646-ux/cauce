import React, { useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import {
  AppText,
  DeltaPill,
  ft,
  Hairline,
  ModelOrb,
  Panel,
  Skeleton,
} from '../../components/Controls';
import {
  clamp,
  fmtCurrency,
  fmtDuration,
  fmtInt,
  fmtLeverage,
  fmtMinutes,
  fmtPercent,
  fmtRelative,
  fmtSpeed,
  fmtTokens,
  hourLabel,
  modelDisplayMeta,
  weekdayLabel,
} from '../../format';
import { toolIcon } from '../../theme';
import { useTheme } from '../../useTheme';
import type { Insight, Snapshot } from '../../types';
import { pctWidth, weeklyPeak, type TideStats } from './InsightsSupport';
import { TideClock } from './TideClock';

// --- Shared shell -----------------------------------------------------------------

export function EnteringSection({
  children,
  reduceMotion,
  delay = 0,
}: {
  children: React.ReactNode;
  reduceMotion: boolean;
  delay?: number;
}) {
  if (reduceMotion) return <View>{children}</View>;
  return (
    <Animated.View entering={FadeInDown.duration(400).delay(delay)}>
      {children}
    </Animated.View>
  );
}

export function PanelHeader({ title, caption }: { title: string; caption?: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        marginBottom: 4,
      }}
    >
      <AppText
        style={[ft('bold', 20, 25), { color: theme.ink, flexShrink: 1 }]}
        accessibilityRole="header"
      >
        {title}
      </AppText>
      {caption ? (
        <AppText
          style={[
            ft('medium', 12.5, 17),
            { color: theme.muted, textAlign: 'right', flexShrink: 0 },
          ]}
          numberOfLines={1}
        >
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

function EmptyPanelMessage({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <AppText
      style={[ft('regular', 13.5, 19), { color: theme.muted, paddingVertical: 8 }]}
    >
      {children}
    </AppText>
  );
}

// --- 1. Reloj de marea ------------------------------------------------------------

function StatBox({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  const [boxWidth, setBoxWidth] = useState(0);
  const compact = boxWidth > 0 && boxWidth < 88;
  return (
    <View
      onLayout={(evt) => {
        const next = evt.nativeEvent.layout.width;
        setBoxWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
      }}
      style={{
        flex: 1,
        borderRadius: compact ? 14 : 16,
        backgroundColor: theme.panelFill,
        padding: compact ? 8 : 11,
        minHeight: compact ? 50 : 58,
      }}
    >
      <AppText
        style={[
          ft('semibold', compact ? 10 : 11.5, compact ? 13 : 15),
          { color: theme.muted },
        ]}
        numberOfLines={1}
      >
        {label}
      </AppText>
      <AppText
        style={[
          ft('bold', compact ? 12.5 : 16.5, compact ? 17 : 22),
          { color: theme.ink, marginTop: 2 },
        ]}
        numberOfLines={1}
      >
        {value}
      </AppText>
    </View>
  );
}

export function TidePanel({
  snapshot,
  stats,
  resetKey,
  hapticsEnabled,
  reduceMotion,
}: {
  snapshot: Snapshot;
  stats: TideStats;
  resetKey: string;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
}) {
  const peakWeekday = snapshot.summary.peakWeekday ?? weeklyPeak(snapshot.weekly);
  return (
    <Panel>
      <PanelHeader title="Reloj de marea" caption="24 horas · tokens" />
      <TideClock
        hourly={stats.hourly}
        summary={snapshot.summary}
        resetKey={resetKey}
        hapticsEnabled={hapticsEnabled}
        reduceMotion={reduceMotion}
      />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        <StatBox
          label="Hora pico"
          value={stats.peakHour === null ? '—' : hourLabel(stats.peakHour)}
        />
        <StatBox label="Día pico" value={weekdayLabel(peakWeekday)} />
        <StatBox label="Franja activa" value={stats.activeLabel} />
      </View>
    </Panel>
  );
}

// --- 2. Lecturas ------------------------------------------------------------------

function toneDotColor(
  theme: ReturnType<typeof useTheme>,
  tone: Insight['tone'],
): string {
  if (tone === 'positive') return theme.aqua;
  if (tone === 'warning') return theme.coral;
  return theme.muted;
}

export function ReadingsPanel({ insights }: { insights: Insight[] }) {
  const theme = useTheme();
  const rows = insights.slice(0, 5);
  if (rows.length === 0) return null;
  return (
    <Panel>
      <PanelHeader title="Lecturas" caption="Del periodo" />
      {rows.map((insight, index) => (
        <React.Fragment key={`${insight.id}-${index}`}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 10,
              paddingVertical: 11,
            }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                marginTop: 6,
                backgroundColor: toneDotColor(theme, insight.tone),
              }}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText style={[ft('bold', 15.5, 20), { color: theme.ink }]}>
                {insight.title}
              </AppText>
              <AppText
                style={[
                  ft('regular', 13.5, 19),
                  { color: theme.muted, marginTop: 3 },
                ]}
              >
                {insight.detail}
              </AppText>
            </View>
            {insight.value && insight.value.trim().length > 0 ? (
              <AppText
                style={[
                  ft('heavy', 22, 28),
                  { color: theme.ink, marginLeft: 4 },
                ]}
                numberOfLines={1}
              >
                {insight.value}
              </AppText>
            ) : null}
          </View>
          {index < rows.length - 1 ? <Hairline /> : null}
        </React.Fragment>
      ))}
    </Panel>
  );
}

// --- 3-5. Ledgers (Eficiencia / Actividad) ----------------------------------------

interface LedgerDelta {
  value: number | null | undefined;
  invertGood?: boolean;
}

interface LedgerRowSpec {
  label: string;
  caption: string;
  value: string;
  meter?: { value: number; color: string };
  delta?: LedgerDelta;
}

function hasFiniteDelta(delta: LedgerDelta | undefined): boolean {
  if (!delta) return false;
  const value = delta.value;
  return value !== null && value !== undefined && Number.isFinite(value);
}

function LedgerRow({ row, last }: { row: LedgerRowSpec; last: boolean }) {
  const theme = useTheme();
  return (
    <>
      <View
        style={{
          paddingVertical: 11,
          flexDirection: 'row',
          alignItems: 'flex-start',
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText style={[ft('semibold', 15, 20), { color: theme.ink }]}>
            {row.label}
          </AppText>
          <AppText
            style={[
              ft('regular', 12.5, 17),
              { color: theme.muted, marginTop: 2 },
            ]}
          >
            {row.caption}
          </AppText>
          {row.meter ? (
            <View
              style={{
                height: 4,
                borderRadius: 999,
                backgroundColor: theme.track,
                marginTop: 7,
                maxWidth: 190,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: pctWidth(row.meter.value),
                  height: '100%',
                  borderRadius: 999,
                  backgroundColor: row.meter.color,
                }}
              />
            </View>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-end', marginLeft: 10, flexShrink: 0 }}>
          <AppText
            style={[ft('heavy', 20, 25), { color: theme.ink }]}
            numberOfLines={1}
          >
            {row.value}
          </AppText>
          {hasFiniteDelta(row.delta) && row.delta ? (
            <View style={{ marginTop: 4 }}>
              <DeltaPill
                compact
                value={row.delta.value}
                invertGood={row.delta.invertGood}
              />
            </View>
          ) : null}
        </View>
      </View>
      {!last ? <Hairline /> : null}
    </>
  );
}

function LedgerPanel({
  title,
  caption,
  rows,
}: {
  title: string;
  caption: string;
  rows: LedgerRowSpec[];
}) {
  return (
    <Panel>
      <PanelHeader title={title} caption={caption} />
      {rows.map((row, index) => (
        <LedgerRow key={row.label} row={row} last={index === rows.length - 1} />
      ))}
    </Panel>
  );
}

export function EfficiencyPanel({ snapshot }: { snapshot: Snapshot }) {
  const theme = useTheme();
  const s = snapshot.summary;
  const d = snapshot.deltas;

  const savingsRow: LedgerRowSpec =
    s.estimatedCacheSavings !== null && s.estimatedCacheSavings !== undefined
      ? {
          label: 'Ahorro estimado por caché',
          caption: 'estimación con tarifas de ejemplo',
          value: fmtCurrency(s.estimatedCacheSavings),
        }
      : {
          label: 'Tokens desde caché',
          caption: 'leídos de la caché',
          value: fmtTokens(s.cacheReadTokens),
          meter: { value: s.cacheHitRate, color: theme.teal },
        };

  const rows: LedgerRowSpec[] = [
    {
      label: 'Aciertos de caché',
      caption: 'caché leída / entrada efectiva',
      value: fmtPercent(s.cacheHitRate),
      meter: { value: s.cacheHitRate, color: theme.teal },
    },
    {
      label: 'Apalancamiento de caché',
      caption: 'tokens leídos por cada token nuevo',
      value: fmtLeverage(s.cacheLeverage),
    },
    savingsRow,
    {
      label: 'Primer token (TTFT)',
      caption: 'mediana por paso',
      value: fmtDuration(s.medianFirstTokenMs),
      delta: { value: d.medianFirstTokenMs, invertGood: true },
    },
    {
      label: 'Velocidad de salida',
      caption: 'mediana por paso',
      value: fmtSpeed(s.medianOutputSpeed),
    },
    {
      label: 'Razonamiento',
      caption: 'sobre salida + razonamiento',
      value: fmtPercent(s.reasoningShare),
      delta: { value: d.reasoningShare },
      meter: { value: s.reasoningShare, color: theme.amber },
    },
  ];

  return (
    <LedgerPanel
      title="Eficiencia"
      caption="Rendimiento de cada paso"
      rows={rows}
    />
  );
}

export function ActivityPanel({ snapshot }: { snapshot: Snapshot }) {
  const s = snapshot.summary;
  const d = snapshot.deltas;
  const streak = Math.round(s.streakDays);
  const rows: LedgerRowSpec[] = [
    {
      label: 'Tokens por prompt',
      caption: 'flujo total / prompts',
      value: fmtTokens(s.tokensPerPrompt),
      delta: { value: d.tokensPerPrompt },
    },
    {
      label: 'Tokens por paso',
      caption: 'flujo total / pasos',
      value: fmtTokens(s.tokensPerStep),
    },
    {
      label: 'Tiempo activo',
      caption: `${fmtTokens(s.tokensPerBusyMinute)} tokens por minuto activo`,
      value: fmtMinutes(s.busyMinutes),
    },
    {
      label: 'Días activos',
      caption: `racha de ${fmtInt(s.streakDays)} ${streak === 1 ? 'día' : 'días'}`,
      value: fmtInt(s.activeDays),
    },
    {
      label: 'Éxito de herramientas',
      caption:
        s.toolFailed === 0
          ? `sin fallos en ${fmtInt(s.toolCalls)} llamadas`
          : `${fmtInt(s.toolFailed)} fallos en ${fmtInt(s.toolCalls)} llamadas`,
      value: fmtPercent(s.toolSuccessRate),
    },
  ];
  return (
    <LedgerPanel
      title="Actividad"
      caption="Ritmo y constancia"
      rows={rows}
    />
  );
}

// --- 7. Cartera de modelos --------------------------------------------------------

export function ModelsPanel({ snapshot }: { snapshot: Snapshot }) {
  const theme = useTheme();
  const models = [...snapshot.models].sort(
    (a, b) => b.totalTokens - a.totalTokens || b.share - a.share,
  );

  return (
    <Panel>
      <PanelHeader
        title="Cartera de modelos"
        caption={`${models.length} modelos`}
      />
      {models.length === 0 ? (
        <EmptyPanelMessage>Sin consumo por modelo en este periodo.</EmptyPanelMessage>
      ) : (
        models.map((model, index) => {
          const total = model.totalTokens;
          const segments = [
            { key: 'cache', value: model.cacheReadTokens, color: theme.tokenCache },
            {
              key: 'cacheWrite',
              value: model.cacheWriteTokens,
              color: theme.tokenCacheWrite,
            },
            { key: 'input', value: model.inputTokens, color: theme.tokenInput },
            {
              key: 'reasoning',
              value: model.reasoningTokens,
              color: theme.tokenReasoning,
            },
            { key: 'output', value: model.outputTokens, color: theme.tokenOutput },
          ];
          return (
            <React.Fragment
              key={`${model.id}-${model.providerID}-${model.variant ?? ''}-${index}`}
            >
              <View style={{ paddingVertical: 11 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 9,
                  }}
                >
                  <ModelOrb
                    modelID={model.id}
                    providerID={model.providerID}
                    size={30}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText
                      style={[
                        ft('semibold', 15.5, 20),
                        { color: theme.ink },
                      ]}
                      numberOfLines={1}
                    >
                      {model.name}
                    </AppText>
                    <AppText
                      style={[
                        ft('regular', 11.5, 15),
                        { color: theme.muted, marginTop: 1 },
                      ]}
                      numberOfLines={1}
                    >
                      {modelDisplayMeta(model)}
                    </AppText>
                  </View>
                  <AppText
                    style={[
                      ft('bold', 16, 21),
                      { color: theme.ink, marginLeft: 4 },
                    ]}
                    numberOfLines={1}
                  >
                    {fmtPercent(model.share, 1)}
                  </AppText>
                </View>

                <View
                  style={{
                    height: 9,
                    borderRadius: 999,
                    overflow: 'hidden',
                    flexDirection: 'row',
                    backgroundColor: theme.track,
                    marginTop: 8,
                    marginLeft: 39,
                  }}
                >
                  {total > 0
                    ? segments.map((segment) =>
                        segment.value > 0 ? (
                          <View
                            key={segment.key}
                            style={{
                              flex: segment.value,
                              minWidth: 2,
                              backgroundColor: segment.color,
                            }}
                          />
                        ) : null,
                      )
                    : null}
                </View>

                <AppText
                  style={[
                    ft('regular', 12.5, 17),
                    {
                      color: theme.muted,
                      marginTop: 6,
                      marginLeft: 39,
                    },
                  ]}
                >
                  {`${fmtTokens(model.totalTokens)} tokens · ${fmtInt(
                    model.steps,
                  )} pasos · caché ${fmtPercent(
                    model.cacheHitRate,
                    0,
                  )} · ${fmtCurrency(model.cost)}`}
                </AppText>
              </View>
              {index < models.length - 1 ? <Hairline /> : null}
            </React.Fragment>
          );
        })
      )}
    </Panel>
  );
}

// --- 8. Herramientas --------------------------------------------------------------

export function ToolsPanel({ snapshot }: { snapshot: Snapshot }) {
  const theme = useTheme();
  const tools = [...snapshot.tools]
    .sort((a, b) => b.calls - a.calls)
    .slice(0, 5);

  return (
    <Panel>
      <PanelHeader title="Herramientas" caption="Llamadas y fiabilidad" />
      {tools.length === 0 ? (
        <EmptyPanelMessage>
          Sin llamadas a herramientas en este periodo.
        </EmptyPanelMessage>
      ) : (
        tools.map((tool, index) => {
          const rate = Number.isFinite(tool.successRate)
            ? clamp(tool.successRate, 0, 1)
            : 0;
          return (
            <React.Fragment key={`${tool.name}-${index}`}>
              <View
                style={{
                  paddingVertical: 10,
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    backgroundColor: theme.panelFill,
                    borderWidth: 1,
                    borderColor: theme.line,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons
                    name={toolIcon(tool.name)}
                    size={16}
                    color={theme.aqua}
                  />
                </View>

                <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <AppText
                      style={[
                        ft('semibold', 14.5, 19),
                        { color: theme.ink, flex: 1 },
                      ]}
                      numberOfLines={1}
                    >
                      {tool.name}
                    </AppText>
                    <AppText
                      style={[
                        ft('semibold', 12.5, 17),
                        { color: theme.muted },
                      ]}
                      numberOfLines={1}
                    >
                      {`${fmtInt(tool.calls)} llamadas`}
                    </AppText>
                  </View>

                  {tool.calls > 0 ? (
                    <View
                      style={{
                        height: 4,
                        borderRadius: 999,
                        backgroundColor: theme.track,
                        marginTop: 6,
                        overflow: 'hidden',
                        flexDirection: 'row',
                      }}
                    >
                      <View
                        style={{
                          width: pctWidth(rate),
                          height: '100%',
                          backgroundColor: theme.aqua,
                        }}
                      />
                      {tool.failed > 0 ? (
                        <View
                          style={{
                            width: pctWidth(1 - rate),
                            height: '100%',
                            backgroundColor: theme.coral,
                            opacity: 0.9,
                          }}
                        />
                      ) : null}
                    </View>
                  ) : null}

                  <AppText
                    style={[
                      ft('regular', 12.5, 17),
                      { color: theme.muted, marginTop: 5 },
                    ]}
                  >
                    {`${fmtPercent(tool.successRate, 1)} éxito · ${fmtInt(
                      tool.failed,
                    )} ${tool.failed === 1 ? 'fallo' : 'fallos'}${
                      tool.avgDurationMs !== null &&
                      tool.avgDurationMs !== undefined
                        ? ` · media ${fmtDuration(tool.avgDurationMs)}`
                        : ''
                    }`}
                  </AppText>
                </View>
              </View>
              {index < tools.length - 1 ? <Hairline /> : null}
            </React.Fragment>
          );
        })
      )}
    </Panel>
  );
}

// --- 9. Proyectos -----------------------------------------------------------------

export function ProjectsPanel({ snapshot }: { snapshot: Snapshot }) {
  const theme = useTheme();
  const tz = snapshot.range.timezone;
  const projects = [...snapshot.projects]
    .sort((a, b) => b.totalTokens - a.totalTokens)
    .slice(0, 5);

  return (
    <Panel>
      <PanelHeader title="Proyectos" caption="Top 5" />
      {projects.length === 0 ? (
        <EmptyPanelMessage>
          Sin proyectos con actividad en este periodo.
        </EmptyPanelMessage>
      ) : (
        projects.map((project, index) => (
          <React.Fragment key={`${project.id}-${index}`}>
            <View style={{ paddingVertical: 10 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <AppText
                  style={[
                    ft('semibold', 14.5, 19),
                    { color: theme.ink, flex: 1 },
                  ]}
                  numberOfLines={1}
                >
                  {project.name}
                </AppText>
                <AppText
                  style={[ft('bold', 15, 20), { color: theme.ink }]}
                  numberOfLines={1}
                >
                  {fmtPercent(project.share, 1)}
                </AppText>
              </View>

              <View
                style={{
                  height: 4,
                  borderRadius: 999,
                  backgroundColor: theme.track,
                  marginTop: 6,
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    width: pctWidth(project.share),
                    height: '100%',
                    borderRadius: 999,
                    backgroundColor: theme.aqua,
                  }}
                />
              </View>

              <AppText
                style={[
                  ft('regular', 12.5, 17),
                  { color: theme.muted, marginTop: 5 },
                ]}
              >
                {`${fmtInt(project.sessions)} ${
                  project.sessions === 1 ? 'sesión' : 'sesiones'
                } · ${fmtTokens(project.totalTokens)} tokens · última actividad ${fmtRelative(
                  project.lastActiveAt,
                  snapshot.generatedAt,
                  tz,
                )}`}
              </AppText>
            </View>
            {index < projects.length - 1 ? <Hairline /> : null}
          </React.Fragment>
        ))
      )}
    </Panel>
  );
}

// --- Footer -----------------------------------------------------------------------

export function InsightsFooter({
  snapshot,
  isDemo,
  lastSyncAt,
  refreshSeconds,
}: {
  snapshot: Snapshot;
  isDemo: boolean;
  lastSyncAt: number | null;
  refreshSeconds: number;
}) {
  const theme = useTheme();
  const tz = snapshot.range.timezone;
  const demo = isDemo || snapshot.source.kind === 'demo';
  const text = demo
    ? 'Actualizado hace 2 min · datos de ejemplo'
    : `Actualizado ${fmtRelative(
        lastSyncAt ?? snapshot.generatedAt,
        new Date().getTime(),
        tz,
      )} · ${refreshSeconds > 0 ? `cada ${refreshSeconds} s` : 'manual'}`;
  return (
    <AppText
      style={[
        ft('regular', 12, 17),
        { color: theme.muted, textAlign: 'center', marginTop: 6 },
      ]}
    >
      {text}
    </AppText>
  );
}

// --- Loading skeleton -------------------------------------------------------------

export function InsightsSkeleton() {
  return (
    <View style={{ gap: 18 }}>
      <Panel>
        <Skeleton height={20} width={150} corner={10} />
        <View style={{ alignItems: 'center', marginTop: 14 }}>
          <Skeleton
            height={280}
            width="100%"
            corner={140}
            style={{ maxWidth: 280 }}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <View style={{ flex: 1 }}>
            <Skeleton height={58} corner={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Skeleton height={58} corner={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Skeleton height={58} corner={16} />
          </View>
        </View>
      </Panel>

      <Panel>
        <Skeleton height={20} width={120} corner={10} />
        <View style={{ gap: 12, marginTop: 14 }}>
          <Skeleton height={14} width="78%" corner={7} />
          <Skeleton height={14} width="60%" corner={7} />
          <Skeleton height={14} width="72%" corner={7} />
        </View>
      </Panel>

      <Panel>
        <Skeleton height={20} width={140} corner={10} />
        <Skeleton
          height={150}
          corner={16}
          style={{ marginTop: 14 }}
        />
      </Panel>

      <Panel>
        <Skeleton height={20} width={110} corner={10} />
        <View style={{ gap: 14, marginTop: 14 }}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={`eff-${i}`}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Skeleton height={14} width="46%" corner={7} />
              <Skeleton height={18} width={64} corner={9} />
            </View>
          ))}
        </View>
      </Panel>

      <Panel>
        <Skeleton height={20} width={100} corner={10} />
        <View style={{ gap: 14, marginTop: 14 }}>
          {[0, 1, 2].map((i) => (
            <View
              key={`act-${i}`}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Skeleton height={14} width="42%" corner={7} />
              <Skeleton height={18} width={56} corner={9} />
            </View>
          ))}
        </View>
      </Panel>

      <Panel>
        <Skeleton height={20} width={140} corner={10} />
        <View style={{ gap: 12, marginTop: 14 }}>
          <Skeleton height={34} width={132} corner={10} />
          <Skeleton height={48} corner={24} />
          <Skeleton height={14} width="74%" corner={7} />
        </View>
      </Panel>

      <Panel>
        <Skeleton height={20} width={160} corner={10} />
        <View style={{ gap: 14, marginTop: 14 }}>
          {[0, 1, 2].map((i) => (
            <View key={`list-${i}`} style={{ gap: 8 }}>
              <Skeleton height={14} width="52%" corner={7} />
              <Skeleton height={8} corner={4} />
            </View>
          ))}
        </View>
      </Panel>
    </View>
  );
}
