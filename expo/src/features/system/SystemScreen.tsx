import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCauce } from '../../store/CauceProvider';
import { PAGE_PADDING, type Palette } from '../../theme';
import { useTheme } from '../../useTheme';
import {
  AppText,
  ErrorPanel,
  ft,
  Hairline,
  IconButton,
  InsetButton,
  Panel,
  ScreenHeader,
  Skeleton,
} from '../../components/Controls';
import { fmtInt, fmtRelative } from '../../format';
import { hapticLight } from '../../haptics';
import type {
  SystemBridgeInfo,
  SystemCpuInfo,
  SystemHostInfo,
  SystemInfo,
  SystemMemoryInfo,
  SystemNetworkInfo,
  SystemProcessesInfo,
  SystemServicesInfo,
  SystemStorageInfo,
} from '../../types';
import {
  buildSystemSubtitle,
  formatBootDate,
  formatBytes,
  formatFrequency,
  formatGeneratedAt,
  formatLoadAvg,
  formatMemoryPair,
  formatPercent,
  formatPorts,
  formatTemperature,
  formatUptime,
  hardwareLabel,
  interfaceLabel,
  interfaceState,
  loadPerCore,
  normalizePorts,
  pctWidth,
  serviceLabel,
  serviceTone,
  storageTone,
  usageTone,
  type SystemTone,
} from './SystemSupport';

const MAX_CORE_ROWS = 16;
const MAX_SERVICE_ROWS = 12;

function toneColor(theme: Palette, tone: SystemTone): string {
  switch (tone) {
    case 'positive':
      return theme.positive;
    case 'negative':
      return theme.negative;
    case 'amber':
      return theme.amber;
    default:
      return theme.muted;
  }
}

// --- Shared shell -----------------------------------------------------------------

function EnteringSection({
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
    <Animated.View entering={FadeInDown.duration(400).delay(delay)}>{children}</Animated.View>
  );
}

function PanelHeader({ title, caption }: { title: string; caption?: string }) {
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
          style={[ft('medium', 12.5, 17), { color: theme.muted, textAlign: 'right', flexShrink: 0 }]}
          numberOfLines={1}
        >
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

function NoteText({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <AppText style={[ft('regular', 13.5, 19), { color: theme.muted, paddingVertical: 8 }]}>
      {children}
    </AppText>
  );
}

function Meter({
  fraction,
  color,
  label,
  valueText,
  height = 8,
  style,
  testID,
}: {
  fraction: number | null | undefined;
  color: string;
  label: string;
  valueText?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const theme = useTheme();
  const safe =
    typeof fraction === 'number' && Number.isFinite(fraction)
      ? Math.min(Math.max(fraction, 0), 1)
      : 0;
  const pct = Math.round(safe * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: pct, text: valueText ?? `${pct} %` }}
      testID={testID}
      style={[
        { height, borderRadius: 999, backgroundColor: theme.track, overflow: 'hidden' },
        style,
      ]}
    >
      <View
        style={{
          width: pctWidth(safe),
          height: '100%',
          borderRadius: 999,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

function StatTile({
  label,
  value,
  valueColor,
  caption,
}: {
  label: string;
  value: string;
  valueColor?: string;
  caption?: string;
}) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${value}${caption ? `, ${caption}` : ''}`}
      style={{
        flexGrow: 1,
        flexBasis: '46%',
        minWidth: 0,
        borderRadius: 16,
        backgroundColor: theme.panelFill,
        borderWidth: 1,
        borderColor: theme.line,
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 2,
      }}
    >
      <AppText style={[ft('medium', 12, 16), { color: theme.muted }]} numberOfLines={1}>
        {label}
      </AppText>
      <AppText
        style={[ft('bold', 17, 22), { color: valueColor ?? theme.ink }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.72}
        maxFontSizeMultiplier={1.3}
      >
        {value}
      </AppText>
      {caption ? (
        <AppText style={[ft('regular', 11.5, 15), { color: theme.muted }]} numberOfLines={1}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

function InfoRow({
  label,
  value,
  valueColor,
  last = false,
  numberOfLines,
}: {
  label: string;
  value: string;
  valueColor?: string;
  last?: boolean;
  numberOfLines?: number;
}) {
  const theme = useTheme();
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 9 }}>
        <AppText style={[ft('medium', 12.5, 18), { color: theme.muted, width: 102 }]}>
          {label}
        </AppText>
        <AppText
          style={[
            ft('semibold', 13.5, 19),
            { color: valueColor ?? theme.ink, flex: 1, textAlign: 'right' },
          ]}
          numberOfLines={numberOfLines}
          ellipsizeMode={numberOfLines === 1 ? 'middle' : undefined}
        >
          {value}
        </AppText>
      </View>
      {!last ? <Hairline /> : null}
    </>
  );
}

// --- State banners ----------------------------------------------------------------

function DemoNote() {
  const theme = useTheme();
  return (
    <View
      testID="system-demo-note"
      accessibilityRole="text"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.line,
        backgroundColor: theme.panelFill,
      }}
    >
      <Ionicons name="information-circle-outline" size={16} color={theme.aqua} />
      <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, flex: 1 }]}>
        Datos de ejemplo · conecta tu bridge para ver tu VM real
      </AppText>
    </View>
  );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  const theme = useTheme();
  return (
    <View
      testID="system-error"
      accessibilityLiveRegion="polite"
      style={{
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.coral,
        backgroundColor: theme.coralSoft,
        padding: 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Ionicons
          name="alert-circle-outline"
          size={18}
          color={theme.coral}
          style={{ marginTop: 1 }}
        />
        <AppText style={[ft('medium', 13.5, 19), { color: theme.ink, flex: 1 }]}>
          {message}
        </AppText>
      </View>
      <InsetButton
        title="Reintentar"
        icon="refresh-outline"
        onPress={onRetry}
        tone="coral"
        testID="system-retry"
        accessibilityLabel="Reintentar carga del estado del servidor"
        style={{ alignSelf: 'flex-start' }}
      />
    </View>
  );
}

function SystemSkeleton() {
  return (
    <View
      testID="system-loading"
      accessible
      accessibilityLabel="Cargando estado del servidor"
      accessibilityState={{ busy: true }}
      style={{ gap: 18 }}
    >
      <Panel>
        <Skeleton height={14} width={140} corner={7} />
        <Skeleton height={52} width={190} corner={14} style={{ marginTop: 14 }} />
        <Skeleton height={18} width={120} corner={9} style={{ marginTop: 10 }} />
        <Skeleton height={14} width="72%" corner={7} style={{ marginTop: 14 }} />
      </Panel>
      <Panel>
        <Skeleton height={20} width={90} corner={10} />
        <View style={{ gap: 12, marginTop: 16 }}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={`host-${i}`}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <Skeleton height={13} width={72} corner={6} />
              <Skeleton height={15} width={140} corner={8} />
            </View>
          ))}
        </View>
      </Panel>
      <Panel>
        <Skeleton height={20} width={90} corner={10} />
        <Skeleton height={38} width={120} corner={12} style={{ marginTop: 14 }} />
        <Skeleton height={10} corner={5} style={{ marginTop: 10 }} />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <View style={{ flex: 1 }}>
            <Skeleton height={62} corner={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Skeleton height={62} corner={16} />
          </View>
        </View>
      </Panel>
    </View>
  );
}

// --- Hero: uptime -----------------------------------------------------------------

function UptimeHero({ info }: { info: SystemInfo }) {
  const theme = useTheme();
  const uptime = formatUptime(info.uptime.seconds);
  const bootDate = formatBootDate(info.uptime.bootedAt, info.host.timezone);
  const hasSecondary = uptime.secondary.length > 0;
  return (
    <Panel contentStyle={{ padding: 20 }} corner={28}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 }}>
          <View style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: theme.coral }} />
          <AppText
            style={[ft('semibold', 12, 16), { color: theme.muted, letterSpacing: 0.8 }]}
            numberOfLines={1}
          >
            ENCENDIDA DESDE
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 }}>
          <Ionicons name="server-outline" size={13} color={theme.aqua} />
          <AppText style={[ft('semibold', 12, 16), { color: theme.muted }]} numberOfLines={1}>
            {info.source.label || 'VM local'}
          </AppText>
        </View>
      </View>

      <AppText
        style={[ft('heavy', 48, 54), { color: theme.ink, letterSpacing: -1.2, marginTop: 12 }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
        maxFontSizeMultiplier={1.2}
        testID="system-uptime-days"
        accessibilityLabel={`Tiempo encendida: ${uptime.primary}${
          hasSecondary ? ` y ${uptime.secondary}` : ''
        }`}
      >
        {uptime.primary}
      </AppText>

      {hasSecondary ? (
        <AppText
          style={[ft('bold', 18, 24), { color: theme.ink, marginTop: 2 }]}
          numberOfLines={1}
        >
          {uptime.secondary}
        </AppText>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginTop: 12 }}>
        <Ionicons name="time-outline" size={15} color={theme.muted} style={{ marginTop: 2 }} />
        <AppText style={[ft('medium', 13, 18), { color: theme.muted, flex: 1 }]}>
          {`Arrancada el ${bootDate}`}
        </AppText>
      </View>

      {info.host.rebootRequired ? (
        <View
          testID="system-reboot-pending"
          accessibilityRole="alert"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginTop: 14,
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 14,
            backgroundColor: theme.amberSoft,
            borderWidth: 1,
            borderColor: theme.amber,
          }}
        >
          <Ionicons name="alert-circle-outline" size={17} color={theme.amber} />
          <AppText style={[ft('semibold', 13.5, 18), { color: theme.amber, flex: 1 }]}>
            Reinicio pendiente
          </AppText>
        </View>
      ) : null}
    </Panel>
  );
}

// --- Host identity ----------------------------------------------------------------

function HostPanel({ host }: { host: SystemHostInfo }) {
  const theme = useTheme();
  const hardware = hardwareLabel(host);
  return (
    <Panel>
      <PanelHeader title="Host" caption={host.platform || 'linux'} />
      <InfoRow label="Nombre" value={host.hostname || '—'} />
      <InfoRow label="Sistema" value={host.distro?.trim() || host.platform || '—'} />
      <InfoRow label="Kernel" value={host.kernel || '—'} />
      <InfoRow label="Arquitectura" value={host.arch || '—'} />
      <InfoRow
        label="Hardware"
        value={hardware ?? 'No disponible'}
        valueColor={hardware ? theme.ink : theme.muted}
      />
      <InfoRow label="Zona horaria" value={host.timezone || '—'} last />
    </Panel>
  );
}

// --- CPU --------------------------------------------------------------------------

function CpuPanel({ cpu }: { cpu: SystemCpuInfo }) {
  const theme = useTheme();
  if (!cpu.available) {
    return (
      <Panel>
        <PanelHeader title="CPU" />
        <NoteText>No se pudo leer el estado de la CPU en este host.</NoteText>
      </Panel>
    );
  }

  const usage = cpu.usage;
  const usageToneValue = usageTone(usage);
  const mainColor = toneColor(theme, usageToneValue);
  const perCore = Array.isArray(cpu.perCore) ? cpu.perCore : [];
  const visibleCores = perCore.slice(0, MAX_CORE_ROWS);
  const hiddenCores = Math.max(perCore.length - visibleCores.length, 0);
  const cores = Number.isFinite(cpu.cores) && cpu.cores > 0 ? Math.round(cpu.cores) : 0;
  const loadPct = loadPerCore(cpu.loadAverage?.[0], cores);
  const loadColor = loadPct === null ? undefined : toneColor(theme, usageTone(loadPct));
  const temperature =
    typeof cpu.temperatureC === 'number' && Number.isFinite(cpu.temperatureC)
      ? cpu.temperatureC
      : null;

  return (
    <Panel>
      <PanelHeader
        title="CPU"
        caption={cores > 0 ? `${fmtInt(cores)} ${cores === 1 ? 'núcleo' : 'núcleos'}` : undefined}
      />

      {usage === null || !Number.isFinite(usage) ? (
        <View style={{ paddingVertical: 6 }}>
          <AppText style={[ft('medium', 12.5, 17), { color: theme.muted }]}>
            Uso actual
          </AppText>
          <AppText style={[ft('semibold', 17, 22), { color: theme.muted, marginTop: 2 }]}>
            No disponible
          </AppText>
        </View>
      ) : (
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 10,
              marginTop: 2,
            }}
          >
            <AppText
              style={[ft('heavy', 34, 38), { color: mainColor, letterSpacing: -0.8 }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
              maxFontSizeMultiplier={1.25}
            >
              {formatPercent(usage, 1)}
            </AppText>
            <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, marginBottom: 4 }]}>
              uso actual
            </AppText>
          </View>
          <Meter
            fraction={usage}
            color={mainColor}
            label="Uso actual de CPU"
            valueText={formatPercent(usage, 1)}
            height={10}
            style={{ marginTop: 8 }}
            testID="system-cpu-meter"
          />
        </>
      )}

      {visibleCores.length > 0 ? (
        <View style={{ marginTop: 14 }}>
          <AppText style={[ft('semibold', 13, 18), { color: theme.ink }]}>Por núcleo</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {visibleCores.map((coreUsage, index) => {
              const safeCore =
                typeof coreUsage === 'number' && Number.isFinite(coreUsage)
                  ? Math.min(Math.max(coreUsage, 0), 1)
                  : 0;
              const coreColor = toneColor(theme, usageTone(safeCore));
              return (
                <View
                  key={`core-${index}`}
                  style={{
                    flexGrow: 1,
                    flexBasis: '46%',
                    minWidth: 0,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 7,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 12,
                    backgroundColor: theme.panelFill,
                    borderWidth: 1,
                    borderColor: theme.line,
                  }}
                >
                  <AppText
                    style={[ft('semibold', 11.5, 15), { color: theme.muted, width: 20 }]}
                    numberOfLines={1}
                  >
                    {`C${index + 1}`}
                  </AppText>
                  <Meter
                    fraction={safeCore}
                    color={coreColor}
                    label={`Núcleo ${index + 1}`}
                    valueText={formatPercent(safeCore, 1)}
                    height={5}
                    style={{ flex: 1 }}
                  />
                  <AppText
                    style={[ft('semibold', 11.5, 15), { color: theme.ink, minWidth: 34, textAlign: 'right' }]}
                    numberOfLines={1}
                  >
                    {formatPercent(safeCore, 0)}
                  </AppText>
                </View>
              );
            })}
          </View>
          {hiddenCores > 0 ? (
            <AppText style={[ft('medium', 12, 16), { color: theme.muted, marginTop: 8 }]}>
              {`y ${hiddenCores} ${hiddenCores === 1 ? 'núcleo más' : 'núcleos más'}`}
            </AppText>
          ) : null}
        </View>
      ) : usage === null ? (
        <NoteText>Uso por núcleo no disponible.</NoteText>
      ) : null}

      <View
        style={{
          marginTop: 14,
          borderRadius: 16,
          backgroundColor: theme.panelFill,
          borderWidth: 1,
          borderColor: theme.line,
          paddingHorizontal: 12,
          paddingVertical: 10,
        }}
      >
        <AppText style={[ft('medium', 12, 16), { color: theme.muted }]}>
          Carga media · 1 / 5 / 15 min
        </AppText>
        <AppText
          style={[ft('bold', 16, 21), { color: theme.ink, marginTop: 2 }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {formatLoadAvg(cpu.loadAverage)}
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        <StatTile
          label="Carga / núcleo"
          value={loadPct === null ? '—' : formatPercent(loadPct, 0)}
          caption="1 min / núcleos"
          valueColor={loadColor}
        />
        <StatTile
          label="Núcleos"
          value={cores > 0 ? fmtInt(cores) : '—'}
          caption={perCore.length > 0 ? `${perCore.length} leídos` : undefined}
        />
        <StatTile label="Frecuencia" value={formatFrequency(cpu.speedMHz)} />
        {temperature !== null ? (
          <StatTile label="Temperatura" value={formatTemperature(temperature)} />
        ) : null}
      </View>

      <View style={{ marginTop: 12 }}>
        <AppText style={[ft('medium', 12, 16), { color: theme.muted }]}>Modelo</AppText>
        <AppText
          style={[ft('semibold', 13.5, 19), { color: theme.ink, marginTop: 2 }]}
          numberOfLines={2}
        >
          {cpu.model?.trim() || 'No disponible'}
        </AppText>
      </View>
    </Panel>
  );
}

// --- Memory -----------------------------------------------------------------------

function MemoryPanel({ memory }: { memory: SystemMemoryInfo }) {
  const theme = useTheme();
  if (!memory.available) {
    return (
      <Panel>
        <PanelHeader title="Memoria" />
        <NoteText>No se pudo leer la memoria en este host.</NoteText>
      </Panel>
    );
  }

  const tone = usageTone(memory.usedPct);
  const color = toneColor(theme, tone);
  const swapTone = usageTone(memory.swapUsedPct);
  const swapColor = toneColor(theme, swapTone);

  return (
    <Panel>
      <PanelHeader title="Memoria" caption={formatBytes(memory.totalBytes)} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 10,
          marginTop: 2,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText
            style={[ft('heavy', 34, 38), { color, letterSpacing: -0.8 }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
            maxFontSizeMultiplier={1.25}
          >
            {formatPercent(memory.usedPct, 0)}
          </AppText>
          <AppText
            style={[ft('semibold', 14.5, 20), { color: theme.ink, marginTop: 2 }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {formatMemoryPair(memory.usedBytes, memory.totalBytes)}
          </AppText>
        </View>
        <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, marginBottom: 4 }]}>
          usada
        </AppText>
      </View>

      <Meter
        fraction={memory.usedPct}
        color={color}
        label="Uso de memoria"
        valueText={formatPercent(memory.usedPct, 0)}
        height={10}
        style={{ marginTop: 10 }}
        testID="system-memory-meter"
      />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        <StatTile label="Disponible" value={formatBytes(memory.availableBytes)} />
        <StatTile label="Caché" value={formatBytes(memory.cachedBytes)} />
        <StatTile label="Buffers" value={formatBytes(memory.buffersBytes)} />
        <StatTile label="Libre" value={formatBytes(memory.freeBytes)} />
      </View>

      <Hairline style={{ marginTop: 14 }} />

      {memory.swapTotalBytes > 0 ? (
        <View style={{ marginTop: 12 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <AppText style={[ft('semibold', 14, 19), { color: theme.ink }]}>Swap</AppText>
            <AppText
              style={[ft('bold', 14, 19), { color: swapColor }]}
              numberOfLines={1}
            >
              {formatPercent(memory.swapUsedPct, 0)}
            </AppText>
          </View>
          <Meter
            fraction={memory.swapUsedPct}
            color={swapColor}
            label="Uso de swap"
            valueText={formatPercent(memory.swapUsedPct, 0)}
            height={6}
            style={{ marginTop: 6 }}
          />
          <AppText
            style={[ft('regular', 12.5, 17), { color: theme.muted, marginTop: 5 }]}
            numberOfLines={1}
          >
            {formatMemoryPair(memory.swapUsedBytes, memory.swapTotalBytes)}
          </AppText>
        </View>
      ) : (
        <AppText
          style={[ft('regular', 12.5, 17), { color: theme.muted, marginTop: 12 }]}
        >
          Sin swap configurada
        </AppText>
      )}
    </Panel>
  );
}

// --- Storage ----------------------------------------------------------------------

function StoragePanel({ storage }: { storage: SystemStorageInfo }) {
  const theme = useTheme();
  const items = Array.isArray(storage.items) ? storage.items : [];
  return (
    <Panel>
      <PanelHeader
        title="Almacenamiento"
        caption={
          storage.available && items.length > 0
            ? `${items.length} ${items.length === 1 ? 'volumen' : 'volúmenes'}`
            : undefined
        }
      />
      {!storage.available || items.length === 0 ? (
        <NoteText>
          {storage.available
            ? 'Sin sistemas de archivos que mostrar.'
            : 'Almacenamiento no disponible en este host.'}
        </NoteText>
      ) : (
        items.map((item, index) => {
          const color = toneColor(theme, storageTone(item.usedPct));
          const pct = formatPercent(item.usedPct, 0);
          const meta = [item.device, item.filesystem]
            .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
            .join(' · ');
          return (
            <React.Fragment key={`${item.mount}-${index}`}>
              <View style={{ paddingVertical: 11 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText
                      style={[ft('semibold', 15.5, 20), { color: theme.ink }]}
                      numberOfLines={1}
                    >
                      {item.mount || '—'}
                    </AppText>
                    {meta ? (
                      <AppText
                        style={[ft('regular', 12, 16), { color: theme.muted, marginTop: 1 }]}
                        numberOfLines={1}
                      >
                        {meta}
                      </AppText>
                    ) : null}
                  </View>
                  <AppText style={[ft('heavy', 20, 25), { color }]} numberOfLines={1}>
                    {pct}
                  </AppText>
                </View>
                <Meter
                  fraction={item.usedPct}
                  color={color}
                  label={`Uso de ${item.mount || 'almacenamiento'}`}
                  valueText={pct}
                  height={7}
                  style={{ marginTop: 7 }}
                />
                <AppText
                  style={[ft('regular', 12.5, 17), { color: theme.muted, marginTop: 5 }]}
                >
                  {`${formatBytes(item.usedBytes)} de ${formatBytes(item.totalBytes)} · ${formatBytes(
                    item.availableBytes,
                  )} libres`}
                </AppText>
              </View>
              {index < items.length - 1 ? <Hairline /> : null}
            </React.Fragment>
          );
        })
      )}
    </Panel>
  );
}

// --- Network ----------------------------------------------------------------------

function NetworkPanel({ network }: { network: SystemNetworkInfo }) {
  const theme = useTheme();
  const interfaces = Array.isArray(network.interfaces) ? network.interfaces : [];
  const ports = normalizePorts(network.listeningPorts);
  return (
    <Panel>
      <PanelHeader
        title="Red"
        caption={
          network.available
            ? `${interfaces.length} ${interfaces.length === 1 ? 'interfaz' : 'interfaces'}`
            : undefined
        }
      />
      {!network.available ? (
        <NoteText>Red no disponible en este host.</NoteText>
      ) : interfaces.length === 0 ? (
        <NoteText>Sin interfaces de red visibles.</NoteText>
      ) : (
        interfaces.map((iface, index) => {
          const state = interfaceState(iface.state);
          const stateColor = toneColor(theme, state.tone);
          const addresses = Array.isArray(iface.addresses)
            ? iface.addresses
                .filter((address): address is string => typeof address === 'string')
                .map((address) => address.trim())
                .filter(Boolean)
            : [];
          return (
            <React.Fragment key={`${iface.name}-${index}`}>
              <View
                accessible
                accessibilityRole="text"
                accessibilityLabel={`${interfaceLabel(iface)}. Estado: ${
                  state.label
                }. Recepción ${formatBytes(iface.rxBytes)}, envío ${formatBytes(
                  iface.txBytes,
                )}.`}
                style={{ paddingVertical: 11 }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <Ionicons name="git-network-outline" size={15} color={theme.aqua} />
                    <AppText
                      style={[ft('semibold', 15.5, 20), { color: theme.ink }]}
                      numberOfLines={1}
                    >
                      {iface.name || 'Interfaz'}
                    </AppText>
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      flexShrink: 0,
                    }}
                  >
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 3.5,
                        backgroundColor: stateColor,
                      }}
                    />
                    <AppText
                      style={[ft('semibold', 12, 16), { color: stateColor }]}
                      numberOfLines={1}
                    >
                      {state.label}
                    </AppText>
                  </View>
                </View>

                {addresses.length > 0 ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: 6,
                      marginTop: 8,
                    }}
                  >
                    {addresses.map((address, addressIndex) => (
                      <View
                        key={`${address}-${addressIndex}`}
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 999,
                          backgroundColor: theme.panelFill,
                          borderWidth: 1,
                          borderColor: theme.line,
                        }}
                      >
                        <AppText
                          style={[ft('semibold', 12, 16), { color: theme.ink }]}
                          numberOfLines={1}
                        >
                          {address}
                        </AppText>
                      </View>
                    ))}
                  </View>
                ) : (
                  <AppText
                    style={[ft('regular', 12.5, 17), { color: theme.muted, marginTop: 6 }]}
                  >
                    Sin dirección asignada
                  </AppText>
                )}

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    marginTop: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="arrow-down-outline" size={13} color={theme.aqua} />
                    <AppText
                      style={[ft('medium', 12.5, 17), { color: theme.muted }]}
                      numberOfLines={1}
                    >
                      {`RX ${formatBytes(iface.rxBytes)}`}
                    </AppText>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="arrow-up-outline" size={13} color={theme.coral} />
                    <AppText
                      style={[ft('medium', 12.5, 17), { color: theme.muted }]}
                      numberOfLines={1}
                    >
                      {`TX ${formatBytes(iface.txBytes)}`}
                    </AppText>
                  </View>
                </View>
              </View>
              {index < interfaces.length - 1 ? <Hairline /> : null}
            </React.Fragment>
          );
        })
      )}

      <Hairline style={{ marginTop: 4 }} />

      <View style={{ marginTop: 12 }}>
        <AppText
          style={[ft('semibold', 13.5, 18), { color: theme.ink }]}
          accessibilityRole="header"
        >
          Puertos a la escucha
        </AppText>
        {ports.length > 0 ? (
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}
            accessibilityLabel={`Puertos a la escucha: ${formatPorts(ports)}`}
          >
            {ports.map((port) => (
              <View
                key={port}
                testID={`system-port-${port}`}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 10,
                  backgroundColor: theme.aquaSoft,
                  borderWidth: 1,
                  borderColor: theme.line,
                }}
              >
                <AppText style={[ft('semibold', 13, 17), { color: theme.ink }]}>
                  {String(port)}
                </AppText>
              </View>
            ))}
          </View>
        ) : (
          <AppText
            style={[ft('regular', 12.5, 17), { color: theme.muted, marginTop: 5 }]}
          >
            {formatPorts(ports)}
          </AppText>
        )}
      </View>
    </Panel>
  );
}

// --- Services ---------------------------------------------------------------------

function ServicesPanel({ services }: { services: SystemServicesInfo }) {
  const theme = useTheme();
  const items = Array.isArray(services.items) ? services.items : [];
  const visible = items.slice(0, MAX_SERVICE_ROWS);
  const remaining = Math.max(items.length - visible.length, 0);
  const failedColor = services.failed > 0 ? theme.negative : theme.muted;

  return (
    <Panel>
      <PanelHeader
        title="Servicios"
        caption={
          services.available
            ? `${items.length} ${items.length === 1 ? 'unidad' : 'unidades'}`
            : 'systemd'
        }
      />
      {!services.available ? (
        <NoteText>systemctl no disponible en este host.</NoteText>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 2, marginBottom: 6 }}>
            <View
              accessible
              accessibilityRole="text"
              accessibilityLabel={`Servicios activos: ${fmtInt(services.running)}`}
              style={{
                flex: 1,
                borderRadius: 16,
                backgroundColor: theme.aquaSoft,
                borderWidth: 1,
                borderColor: theme.line,
                paddingHorizontal: 12,
                paddingVertical: 9,
              }}
            >
              <AppText style={[ft('medium', 12, 16), { color: theme.muted }]} numberOfLines={1}>
                Activos
              </AppText>
              <AppText
                style={[ft('heavy', 22, 26), { color: theme.positive }]}
                numberOfLines={1}
              >
                {fmtInt(services.running)}
              </AppText>
            </View>
            <View
              accessible
              accessibilityRole="text"
              accessibilityLabel={`Servicios fallidos: ${fmtInt(services.failed)}`}
              style={{
                flex: 1,
                borderRadius: 16,
                backgroundColor: services.failed > 0 ? theme.coralSoft : theme.panelFill,
                borderWidth: 1,
                borderColor: theme.line,
                paddingHorizontal: 12,
                paddingVertical: 9,
              }}
            >
              <AppText style={[ft('medium', 12, 16), { color: theme.muted }]} numberOfLines={1}>
                Fallidos
              </AppText>
              <AppText style={[ft('heavy', 22, 26), { color: failedColor }]} numberOfLines={1}>
                {fmtInt(services.failed)}
              </AppText>
            </View>
          </View>

          {items.length === 0 ? (
            <NoteText>Sin servicios que mostrar.</NoteText>
          ) : (
            visible.map((item, index) => {
              const tone = serviceTone(item);
              const color = toneColor(theme, tone);
              const label = serviceLabel(item);
              return (
                <React.Fragment key={`${item.name}-${index}`}>
                  <View
                    accessible
                    accessibilityRole="text"
                    accessibilityLabel={`${item.name}: ${label}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 9,
                      paddingVertical: 9,
                    }}
                  >
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: color,
                      }}
                    />
                    <AppText
                      style={[ft('semibold', 13.5, 18), { color: theme.ink, flex: 1, minWidth: 0 }]}
                      numberOfLines={1}
                      ellipsizeMode="middle"
                    >
                      {item.name}
                    </AppText>
                    <AppText
                      style={[ft('medium', 12, 16), { color, flexShrink: 0 }]}
                      numberOfLines={1}
                    >
                      {label}
                    </AppText>
                  </View>
                  {index < visible.length - 1 ? <Hairline /> : null}
                </React.Fragment>
              );
            })
          )}

          {remaining > 0 ? (
            <AppText
              style={[ft('medium', 12.5, 17), { color: theme.muted, marginTop: 8 }]}
            >
              {`y ${remaining} ${remaining === 1 ? 'servicio más' : 'servicios más'}`}
            </AppText>
          ) : null}
        </>
      )}
    </Panel>
  );
}

// --- Processes --------------------------------------------------------------------

function ProcessesPanel({
  processes,
  bridgePid,
}: {
  processes: SystemProcessesInfo;
  bridgePid: number;
}) {
  const theme = useTheme();
  const top = Array.isArray(processes.top) ? processes.top.slice(0, 5) : [];
  const maxRss = top.reduce(
    (max, proc) =>
      Math.max(max, Number.isFinite(proc.rssBytes) && proc.rssBytes > 0 ? proc.rssBytes : 0),
    0,
  );

  return (
    <Panel>
      <PanelHeader
        title="Procesos"
        caption={processes.available ? `${fmtInt(processes.total)} en total` : undefined}
      />
      {!processes.available ? (
        <NoteText>Procesos no disponibles en este host.</NoteText>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7, marginTop: 2 }}>
            <AppText
              style={[ft('heavy', 28, 32), { color: theme.ink, letterSpacing: -0.5 }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {fmtInt(processes.total)}
            </AppText>
            <AppText style={[ft('medium', 13, 18), { color: theme.muted }]} numberOfLines={1}>
              procesos visibles
            </AppText>
          </View>

          {top.length === 0 ? (
            <NoteText>Sin procesos que mostrar.</NoteText>
          ) : (
            top.map((proc, index) => {
              const rss =
                Number.isFinite(proc.rssBytes) && proc.rssBytes > 0 ? proc.rssBytes : 0;
              const fraction = maxRss > 0 ? rss / maxRss : 0;
              const isBridge = proc.pid === bridgePid;
              const color = isBridge ? theme.coral : theme.aqua;
              return (
                <React.Fragment key={`${proc.pid}-${index}`}>
                  <View style={{ paddingVertical: 9 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <AppText
                        style={[ft('semibold', 14.5, 19), { color: theme.ink, flex: 1, minWidth: 0 }]}
                        numberOfLines={1}
                      >
                        {proc.name || '—'}
                      </AppText>
                      {isBridge ? (
                        <View
                          style={{
                            paddingHorizontal: 6,
                            paddingVertical: 1,
                            borderRadius: 999,
                            backgroundColor: theme.coralSoft,
                          }}
                        >
                          <AppText style={[ft('semibold', 10, 13), { color: theme.coral }]}>
                            bridge
                          </AppText>
                        </View>
                      ) : null}
                      <AppText style={[ft('bold', 14, 19), { color: theme.ink }]} numberOfLines={1}>
                        {formatBytes(rss)}
                      </AppText>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        marginTop: 6,
                      }}
                    >
                      <AppText
                        style={[ft('medium', 11.5, 15), { color: theme.muted, width: 72 }]}
                        numberOfLines={1}
                      >
                        {`PID ${proc.pid}`}
                      </AppText>
                      <Meter
                        fraction={fraction}
                        color={color}
                        label={`Memoria de ${proc.name || 'proceso'}`}
                        valueText={formatBytes(rss)}
                        height={6}
                        style={{ flex: 1 }}
                      />
                    </View>
                  </View>
                  {index < top.length - 1 ? <Hairline /> : null}
                </React.Fragment>
              );
            })
          )}
        </>
      )}
    </Panel>
  );
}

// --- Bridge -----------------------------------------------------------------------

function BridgePanel({
  bridge,
  isDemo,
  serverUrl,
}: {
  bridge: SystemBridgeInfo;
  isDemo: boolean;
  serverUrl: string;
}) {
  const theme = useTheme();
  const uptime = formatUptime(bridge.uptimeSeconds);
  const protectedColor = bridge.tokenProtected ? theme.aqua : theme.amber;
  return (
    <Panel>
      <PanelHeader title="Bridge" caption={`v${bridge.version || '—'}`} />
      <InfoRow label="PID" value={fmtInt(bridge.pid)} />
      <InfoRow label="Versión" value={bridge.version || '—'} />
      <InfoRow label="Node" value={bridge.nodeVersion || '—'} />
      <InfoRow label="Tiempo activo" value={uptime.exact} />
      <InfoRow label="Memoria RSS" value={formatBytes(bridge.rssBytes)} />
      {!isDemo && serverUrl ? (
        <InfoRow label="Servidor" value={serverUrl} numberOfLines={1} />
      ) : null}
      <InfoRow
        label="Token protegido"
        value={bridge.tokenProtected ? 'Sí' : 'No'}
        valueColor={protectedColor}
        last
      />
    </Panel>
  );
}

// --- Screen -----------------------------------------------------------------------

export function SystemScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const {
    systemInfo: info,
    systemLoading,
    systemError,
    systemUpdatedAt,
    loadSystemInfo,
    isDemo,
    refreshSeconds,
    hapticsEnabled,
    serverUrl,
  } = useCauce();

  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void loadSystemInfo(true);
  }, [loadSystemInfo]);

  const handleRefresh = useCallback(async () => {
    hapticLight(hapticsEnabled);
    setRefreshing(true);
    try {
      await Promise.all([
        loadSystemInfo(true),
        new Promise<void>((resolve) => {
          setTimeout(resolve, 420);
        }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [hapticsEnabled, loadSystemInfo]);

  const handleRefreshPress = useCallback(() => {
    void handleRefresh();
  }, [handleRefresh]);

  const handleRetry = useCallback(() => {
    hapticLight(hapticsEnabled);
    void loadSystemInfo(true);
  }, [hapticsEnabled, loadSystemInfo]);

  const now = new Date().getTime();
  const busy = refreshing || systemLoading;
  const subtitle = buildSystemSubtitle({
    isDemo,
    updatedAt: systemUpdatedAt,
    now,
    error: systemError,
  });
  const relative = systemUpdatedAt === null ? null : fmtRelative(systemUpdatedAt, now);
  const updatedLabel =
    relative === null ? 'Sin actualizar' : relative === 'ahora' ? 'Actualizado ahora' : `Actualizado ${relative}`;
  const tz = info?.host.timezone;

  return (
    <View style={{ flex: 1 }} testID="system-screen">
      <View style={{ width: '100%', maxWidth: 620, alignSelf: 'center' }}>
        <ScreenHeader
          title="Sistema"
          subtitle={subtitle}
          showDemo={isDemo}
          topInset={insets.top}
          right={
            <IconButton
              name="refresh-outline"
              label="Actualizar estado del servidor"
              onPress={handleRefreshPress}
              disabled={busy}
              testID="system-refresh"
            />
          }
        />
        <View
          style={{
            paddingHorizontal: PAGE_PADDING,
            paddingBottom: 6,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <View
            testID="system-updated"
            accessibilityRole="text"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: theme.panelFill,
              borderWidth: 1,
              borderColor: theme.line,
            }}
          >
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: systemError ? theme.amber : theme.aqua,
              }}
            />
            <AppText
              style={[ft('medium', 12, 16), { color: theme.muted }]}
              numberOfLines={1}
            >
              {updatedLabel}
            </AppText>
          </View>
          {systemLoading && info ? (
            <View
              testID="system-updating"
              accessibilityLiveRegion="polite"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
            >
              <ActivityIndicator size="small" color={theme.aqua} />
              <AppText style={[ft('medium', 12, 16), { color: theme.aqua }]} numberOfLines={1}>
                Actualizando…
              </AppText>
            </View>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: PAGE_PADDING,
          paddingTop: 6,
          paddingBottom: insets.bottom + 112,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.coral}
            colors={[theme.coral]}
            progressBackgroundColor={theme.glassFallback}
          />
        }
      >
        <View
          style={{
            width: '100%',
            maxWidth: 620 - PAGE_PADDING * 2,
            alignSelf: 'center',
            gap: 18,
          }}
        >
          {!info ? (
            systemError && !systemLoading ? (
              <View testID="system-error">
                <ErrorPanel message={systemError} onRetry={handleRetry} />
              </View>
            ) : (
              <SystemSkeleton />
            )
          ) : (
            <>
              {isDemo ? <DemoNote /> : null}
              {systemError ? <ErrorBanner message={systemError} onRetry={handleRetry} /> : null}

              <EnteringSection reduceMotion={reduceMotion}>
                <View testID="system-uptime">
                  <UptimeHero info={info} />
                </View>
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={35}>
                <View testID="system-host">
                  <HostPanel host={info.host} />
                </View>
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={55}>
                <View testID="system-cpu">
                  <CpuPanel cpu={info.cpu} />
                </View>
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={75}>
                <View testID="system-memory">
                  <MemoryPanel memory={info.memory} />
                </View>
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={95}>
                <View testID="system-storage">
                  <StoragePanel storage={info.storage} />
                </View>
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={115}>
                <View testID="system-network">
                  <NetworkPanel network={info.network} />
                </View>
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={135}>
                <View testID="system-services">
                  <ServicesPanel services={info.services} />
                </View>
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={155}>
                <View testID="system-processes">
                  <ProcessesPanel processes={info.processes} bridgePid={info.bridge.pid} />
                </View>
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={175}>
                <View testID="system-bridge">
                  <BridgePanel bridge={info.bridge} isDemo={isDemo} serverUrl={serverUrl} />
                </View>
              </EnteringSection>

              <AppText
                style={[
                  ft('regular', 12, 17),
                  { color: theme.muted, textAlign: 'center', marginTop: 2 },
                ]}
              >
                {`Generado ${formatGeneratedAt(info.generatedAt, tz)}${
                  isDemo
                    ? ' · datos de ejemplo'
                    : refreshSeconds > 0
                      ? ` · cada ${refreshSeconds} s`
                      : ' · manual'
                }`}
              </AppText>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
