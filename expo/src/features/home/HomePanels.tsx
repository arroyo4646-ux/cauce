import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AppText,
  DeltaPill,
  EmptyState,
  FlowRibbon,
  Hairline,
  ModelOrb,
  Panel,
  PulseDot,
  SectionTitle,
  Skeleton,
  ft,
} from '../../components/Controls';
import {
  clamp,
  fmtCurrency,
  fmtPercent,
  fmtRelative,
  fmtTime,
  fmtTokens,
  modelDisplayMeta,
} from '../../format';
import { GlassPanel } from '../../components/Glass';
import { hapticLight } from '../../haptics';
import { PAGE_PADDING } from '../../theme';
import { useTheme } from '../../useTheme';
import type { ModelUsage, SessionSummary, Snapshot } from '../../types';
import { ElCauceChart } from './ElCauceChart';
import {
  CAUCE_LAYERS,
  STRAND_LAYERS,
  buildVitals,
  cauceLayerValues,
  layerColor,
  latestSessionActivityAt,
  modelShortNameOf,
  projectNameOf,
} from './HomeSupport';

// --- 1. El Cauce panel -------------------------------------------------------------

export function CaucePanel({
  snapshot,
  hapticsEnabled,
  reduceMotion,
}: {
  snapshot: Snapshot;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
}) {
  const theme = useTheme();
  const summary = snapshot.summary;
  const points = snapshot.series.points;

  const legend = useMemo(
    () => CAUCE_LAYERS.filter((layer) => layer.key !== 'cacheWriteTokens' || summary.cacheWriteTokens > 0),
    [summary.cacheWriteTokens],
  );
  const hasConsumption = useMemo(() => {
    const values = cauceLayerValues(points);
    return values.some((row) => row.some((value) => value > 0));
  }, [points]);

  return (
    <Panel contentStyle={{ padding: 18 }}>
      <AppText style={[ft('medium', 13.5, 18), { color: theme.muted }]}>Hoy · flujo por hora</AppText>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, marginTop: 4 }}>
        <View style={{ flex: 1, flexShrink: 1 }}>
          <AppText
            style={[ft('heavy', 46, 50), { color: theme.ink, letterSpacing: -1.2 }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.62}
            maxFontSizeMultiplier={1.2}
          >
            {fmtTokens(summary.totalTokens)}
          </AppText>
          <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, marginTop: 1 }]}>tokens hoy</AppText>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 5, paddingBottom: 3 }}>
          <DeltaPill value={snapshot.deltas.totalTokens} />
          <AppText style={[ft('medium', 12.5, 17), { color: theme.muted }]}>vs ayer</AppText>
        </View>
      </View>

      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9, marginTop: 10 }}
        accessibilityLabel="Capas de El Cauce"
      >
        {legend.map((layer) => (
          <View key={layer.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: layerColor(theme, layer) }} />
            <AppText style={[ft('medium', 12.5, 16), { color: theme.muted }]}>{layer.label}</AppText>
          </View>
        ))}
      </View>

      {hasConsumption ? (
        <ElCauceChart snapshot={snapshot} hapticsEnabled={hapticsEnabled} reduceMotion={reduceMotion} />
      ) : (
        <View style={{ height: 212, alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 6 }}>
          <FlowRibbon height={72} intensity={0.6} animated={false} showsBead={false} />
          <AppText style={[ft('bold', 16, 21), { color: theme.ink }]}>Aún no hay consumo hoy</AppText>
          <AppText style={[ft('regular', 13, 18), { color: theme.muted, textAlign: 'center', maxWidth: 280 }]}>
            El caudal aparecerá aquí en cuanto OpenCode empiece a trabajar.
          </AppText>
        </View>
      )}
    </Panel>
  );
}

// --- 2. Signos vitales -------------------------------------------------------------

export function VitalsSection({ snapshot }: { snapshot: Snapshot }) {
  const theme = useTheme();
  const items = useMemo(() => buildVitals(theme, snapshot), [theme, snapshot]);

  return (
    <View style={{ marginTop: 22 }}>
      <AppText
        style={[ft('bold', 20, 25), { color: theme.ink, marginBottom: 10 }]}
        accessibilityRole="header"
      >
        Signos vitales
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -PAGE_PADDING }}
        contentContainerStyle={{ paddingHorizontal: PAGE_PADDING, gap: 10, paddingVertical: 2, alignItems: 'center' }}
        accessibilityLabel="Signos vitales de hoy"
      >
        {items.map((item) => (
          <View
            key={item.key}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${item.label}: ${item.value}, ${item.caption}`}
          >
            <GlassPanel
              corner={22}
              elevated={false}
              contentStyle={{
                padding: 14,
                minHeight: 84,
                width: item.width,
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: item.color }} />
                <AppText style={[ft('semibold', 12.5, 16), { color: theme.muted }]} numberOfLines={1}>
                  {item.label}
                </AppText>
              </View>
              <AppText
                style={[ft('heavy', 22, 26), { color: theme.ink, letterSpacing: -0.4 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {item.value}
              </AppText>
              <AppText style={[ft('regular', 12, 15), { color: theme.muted }]} numberOfLines={1}>
                {item.caption}
              </AppText>
            </GlassPanel>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// --- 3. Ahora mismo ----------------------------------------------------------------

export function NowPanel({
  snapshot,
  isDemo,
  offline,
  hapticsEnabled,
  onOpenSession,
}: {
  snapshot: Snapshot;
  isDemo: boolean;
  offline: boolean;
  hapticsEnabled: boolean;
  onOpenSession: (id: string) => void;
}) {
  const theme = useTheme();
  const tz = snapshot.range.timezone;
  const active = snapshot.active[0];
  const demoData = isDemo || snapshot.source.kind === 'demo';
  const title = offline ? 'Última sesión conocida' : 'Ahora mismo';
  const badge = offline ? 'Sin conexión' : demoData ? 'Datos de ejemplo' : null;

  return (
    <Panel style={{ marginTop: 22 }} contentStyle={{ padding: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
          <PulseDot active={!offline} color={theme.coral} size={8} />
          <AppText
            style={[ft('bold', 20, 25), { color: theme.ink, flexShrink: 1 }]}
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {title}
          </AppText>
        </View>
        {badge ? (
          <AppText style={[ft('medium', 12, 16), { color: theme.muted }]} numberOfLines={1}>
            {badge}
          </AppText>
        ) : null}
      </View>

      {active ? (
        <ActiveSession
          active={active}
          snapshot={snapshot}
          tz={tz}
          offline={offline}
          demoData={demoData}
          hapticsEnabled={hapticsEnabled}
          onOpenSession={onOpenSession}
          panelTitle={title}
        />
      ) : (
        <CalmState snapshot={snapshot} tz={tz} />
      )}
    </Panel>
  );
}

function ActiveSession({
  active,
  snapshot,
  tz,
  offline,
  demoData,
  hapticsEnabled,
  onOpenSession,
  panelTitle,
}: {
  active: SessionSummary;
  snapshot: Snapshot;
  tz: string;
  offline: boolean;
  demoData: boolean;
  hapticsEnabled: boolean;
  onOpenSession: (id: string) => void;
  panelTitle: string;
}) {
  const theme = useTheme();
  const relative = fmtRelative(active.updatedAt, snapshot.generatedAt, tz);
  const activityText = offline
    ? `sin conexión · ${relative}`
    : demoData
      ? `En curso · ejemplo · ${relative}`
      : `En curso · actualizada ${relative}`;
  const sessionTitle = active.title || 'Sesión sin título';
  const projectName = projectNameOf(active);
  const shortName = modelShortNameOf(active);
  const ratio = clamp(active.busyMs / Math.max(active.durationMs, 1), 0.12, 1);
  const width = `${ratio * 100}%` as `${number}%`;

  return (
    <Pressable
      onPress={() => {
        hapticLight(hapticsEnabled);
        onOpenSession(active.id);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${panelTitle}. ${sessionTitle}, ${projectName}, ${fmtTokens(active.totalTokens)} tokens. ${activityText}`}
      style={({ pressed }) => [
        { marginTop: 12, minHeight: 56, opacity: pressed ? 0.72 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] },
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
        <ModelOrb size={36} modelID={active.model.id} providerID={active.model.providerID} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText style={[ft('semibold', 16, 21), { color: theme.ink }]} numberOfLines={2}>
            {sessionTitle}
          </AppText>
          <AppText style={[ft('regular', 12.5, 17), { color: theme.muted, marginTop: 2 }]} numberOfLines={1}>
            {`${projectName} · ${shortName}`}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <AppText style={[ft('heavy', 18, 22), { color: theme.ink }]} numberOfLines={1}>
            {fmtTokens(active.totalTokens)}
          </AppText>
          <AppText style={[ft('regular', 12, 15), { color: theme.muted }]}>tokens</AppText>
        </View>
      </View>

      <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, marginTop: 9 }]} numberOfLines={1}>
        {activityText}
      </AppText>

      <View
        style={{
          height: 4,
          borderRadius: 999,
          backgroundColor: theme.track,
          overflow: 'hidden',
          marginTop: 10,
        }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <LinearGradient
          colors={[theme.aqua, theme.coral]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ height: '100%', width, borderRadius: 999 }}
        />
      </View>
    </Pressable>
  );
}

function CalmState({ snapshot, tz }: { snapshot: Snapshot; tz: string }) {
  const theme = useTheme();
  const lastAt = useMemo(() => latestSessionActivityAt(snapshot), [snapshot]);
  const copy =
    lastAt !== null
      ? `Sin sesiones activas. Última actividad ${fmtRelative(lastAt, snapshot.generatedAt, tz)}.`
      : 'Sin sesiones activas. Aún no hay actividad hoy.';

  return (
    <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 4, gap: 4 }}>
      <FlowRibbon height={54} animated={false} intensity={0.65} showsBead />
      <AppText style={[ft('bold', 17, 22), { color: theme.ink, marginTop: 2 }]}>Marea en calma</AppText>
      <AppText style={[ft('regular', 13.5, 19), { color: theme.muted, textAlign: 'center', maxWidth: 300 }]}>
        {copy}
      </AppText>
    </View>
  );
}

// --- 4. Corrientes -----------------------------------------------------------------

export function CurrentsPanel({ snapshot }: { snapshot: Snapshot }) {
  const theme = useTheme();
  const models = snapshot.models.slice(0, 4);

  return (
    <Panel style={{ marginTop: 22 }} contentStyle={{ padding: 18 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <AppText
          style={[ft('bold', 20, 25), { color: theme.ink }]}
          accessibilityRole="header"
        >
          Corrientes
        </AppText>
        <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, flexShrink: 1 }]} numberOfLines={1}>
          Modelos con más flujo
        </AppText>
      </View>

      {models.length === 0 ? (
        <AppText style={[ft('regular', 13.5, 19), { color: theme.muted }]}>
          Sin consumo de modelos en este periodo.
        </AppText>
      ) : (
        <View>
          {models.map((model, index) => (
            <React.Fragment key={model.id}>
              {index > 0 ? <Hairline style={{ marginVertical: 12 }} /> : null}
              <CurrentRow model={model} />
            </React.Fragment>
          ))}
        </View>
      )}
    </Panel>
  );
}

function CurrentRow({ model }: { model: ModelUsage }) {
  const theme = useTheme();
  const strandTotal = STRAND_LAYERS.reduce((sum, { key }) => {
    const value = Number(model[key]);
    return sum + (Number.isFinite(value) && value > 0 ? value : 0);
  }, 0);
  return (
    <View
      accessible
      accessibilityLabel={`${model.name}, ${fmtPercent(model.share, 1)} del flujo, ${fmtTokens(model.totalTokens)} tokens, ${fmtCurrency(model.cost)}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <ModelOrb size={30} modelID={model.id} providerID={model.providerID} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText style={[ft('semibold', 15.5, 20), { color: theme.ink }]} numberOfLines={1}>
            {model.name}
          </AppText>
          <AppText style={[ft('regular', 11.5, 15), { color: theme.muted, marginTop: 1 }]} numberOfLines={1}>
            {modelDisplayMeta(model)}
          </AppText>
        </View>
        <AppText style={[ft('bold', 16, 21), { color: theme.ink }]} numberOfLines={1}>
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
          marginTop: 7,
        }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {STRAND_LAYERS.map(({ key, paletteKey }) => {
          const value = Number(model[key]);
          if (!Number.isFinite(value) || value <= 0) return null;
          const weight = strandTotal > 0 ? value / strandTotal : 0;
          return (
            <View
              key={key}
              style={{ flex: weight, minWidth: 2, backgroundColor: theme[paletteKey] }}
            />
          );
        })}
      </View>

      <AppText style={[ft('regular', 12.5, 17), { color: theme.muted, marginTop: 6 }]} numberOfLines={1}>
        {`${fmtTokens(model.totalTokens)} tokens · ${fmtCurrency(model.cost)}`}
      </AppText>
    </View>
  );
}

// --- 5. Últimas sesiones -----------------------------------------------------------

export function RecentSessions({
  snapshot,
  offline,
  hapticsEnabled,
  onOpenSession,
  onSeeAll,
}: {
  snapshot: Snapshot;
  offline: boolean;
  hapticsEnabled: boolean;
  onOpenSession: (id: string) => void;
  onSeeAll: () => void;
}) {
  const recent = snapshot.sessions.slice(0, 3);
  const activeIds = useMemo(() => new Set(snapshot.active.map((session) => session.id)), [snapshot.active]);
  const tz = snapshot.range.timezone;

  return (
    <View style={{ marginTop: 22 }}>
      <SectionTitle title="Últimas sesiones" actionTitle="Ver todas" onAction={onSeeAll} />
      <Panel contentStyle={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {recent.length === 0 ? (
          <EmptyState
            compact
            ribbon
            title="Sin sesiones todavía"
            message="Cuando OpenCode trabaje hoy, sus sesiones aparecerán aquí."
          />
        ) : (
          recent.map((session, index) => (
            <React.Fragment key={session.id}>
              {index > 0 ? <Hairline /> : null}
              <SessionRow
                session={session}
                tz={tz}
                showActiveDot={activeIds.has(session.id) && !offline}
                hapticsEnabled={hapticsEnabled}
                onOpenSession={onOpenSession}
              />
            </React.Fragment>
          ))
        )}
      </Panel>
    </View>
  );
}

function SessionRow({
  session,
  tz,
  showActiveDot,
  hapticsEnabled,
  onOpenSession,
}: {
  session: SessionSummary;
  tz: string;
  showActiveDot: boolean;
  hapticsEnabled: boolean;
  onOpenSession: (id: string) => void;
}) {
  const theme = useTheme();
  const title = session.title || 'Sesión sin título';
  const projectName = projectNameOf(session);
  const shortName = modelShortNameOf(session);
  const meta = `${projectName} · ${shortName} · ${fmtTime(session.updatedAt, tz)}`;

  return (
    <Pressable
      onPress={() => {
        hapticLight(hapticsEnabled);
        onOpenSession(session.id);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${meta}, ${fmtTokens(session.totalTokens)} tokens, caché ${fmtPercent(session.cacheHitRate, 0)}`}
      style={({ pressed }) => [
        {
          minHeight: 64,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 11,
          paddingVertical: 10,
          opacity: pressed ? 0.68 : 1,
        },
      ]}
    >
      <ModelOrb size={30} modelID={session.model.id} providerID={session.model.providerID} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText style={[ft('semibold', 15, 20), { color: theme.ink }]} numberOfLines={2}>
          {title}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
          {showActiveDot ? (
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.coral }} />
          ) : null}
          <AppText
            style={[ft('regular', 12.5, 17), { color: theme.muted, flexShrink: 1 }]}
            numberOfLines={1}
          >
            {meta}
          </AppText>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <AppText style={[ft('bold', 15.5, 20), { color: theme.ink }]} numberOfLines={1}>
          {fmtTokens(session.totalTokens)}
        </AppText>
        <AppText style={[ft('regular', 12, 16), { color: theme.muted, marginTop: 1 }]} numberOfLines={1}>
          {`caché ${fmtPercent(session.cacheHitRate, 0)}`}
        </AppText>
      </View>
    </Pressable>
  );
}

// --- Offline strip, footer, skeleton ------------------------------------------------

export function OfflineStrip({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 14,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.line,
        backgroundColor: theme.panelFill,
      }}
    >
      <Ionicons name="cloud-offline-outline" size={15} color={theme.muted} />
      <AppText style={[ft('medium', 12.5, 17), { color: theme.ink, flex: 1 }]} numberOfLines={2}>
        {text}
      </AppText>
    </View>
  );
}

export function HomeFooter({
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
  const demoData = isDemo || snapshot.source.kind === 'demo';
  const text = demoData
    ? `Actualizado ${fmtRelative(snapshot.generatedAt, snapshot.generatedAt + 120_000, tz)} · datos de ejemplo`
    : `Actualizado ${fmtRelative(lastSyncAt ?? snapshot.generatedAt, new Date().getTime(), tz)} · ${
        refreshSeconds > 0 ? `cada ${refreshSeconds} s` : 'manual'
      }`;

  return (
    <AppText
      style={[
        ft('regular', 12, 17),
        { color: theme.muted, textAlign: 'center', marginTop: 18, marginBottom: 4 },
      ]}
    >
      {text}
    </AppText>
  );
}

export function HomeSkeleton() {
  return (
    <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 4 }}>
      <Skeleton height={360} corner={28} />

      <View style={{ marginTop: 22 }}>
        <Skeleton height={22} width={150} corner={8} style={{ marginBottom: 10 }} />
        <View style={{ marginHorizontal: -PAGE_PADDING, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', gap: 10, paddingLeft: PAGE_PADDING }}>
            <Skeleton height={90} width={148} corner={22} />
            <Skeleton height={90} width={136} corner={22} />
            <Skeleton height={90} width={150} corner={22} />
            <Skeleton height={90} width={134} corner={22} />
          </View>
        </View>
      </View>

      <Skeleton height={146} corner={28} style={{ marginTop: 22 }} />
      <Skeleton height={286} corner={28} style={{ marginTop: 22 }} />
      <Skeleton height={214} corner={28} style={{ marginTop: 22 }} />
    </View>
  );
}
