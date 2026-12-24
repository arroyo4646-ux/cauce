import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import Animated, { FadeIn } from 'react-native-reanimated';
import { AppText, ft } from '../../components/Controls';
import { clamp, fmtPercent, fmtTokens, hourLabel } from '../../format';
import { hapticSelection } from '../../haptics';
import { useTheme } from '../../useTheme';
import type { HourlyPoint, SnapshotSummary } from '../../types';
import { computeTide, tideBarColor } from './InsightsSupport';

const VIEW = 310;
const CX = VIEW / 2;
const CY = VIEW / 2;
const R = VIEW / 2;
const RING_FRACTIONS = [0.40, 0.63, 0.86] as const;
const R0 = 0.46 * R;
const R_END = 0.84 * R;
const MIN_LEN = 5;
const GHOST_LEN = 4.5;
const TAU = Math.PI * 2;

export interface TideClockProps {
  hourly: HourlyPoint[];
  summary?: Pick<SnapshotSummary, 'peakHour' | 'totalTokens'> | null;
  /** Combined range key; changing it resets the selected hour back to the peak. */
  resetKey?: string;
  hapticsEnabled?: boolean;
  reduceMotion?: boolean;
  onSelect?: (hour: number) => void;
  timezone?: string;
}

interface SpokeGeometry {
  hour: number;
  value: number;
  norm: number;
  color: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function TideClock({
  hourly,
  summary,
  resetKey = '',
  hapticsEnabled = false,
  reduceMotion = false,
  onSelect,
}: TideClockProps) {
  const theme = useTheme();
  const [box, setBox] = useState(0);
  const [selectedHour, setSelectedHour] = useState<number | null>(null);

  const stats = useMemo(() => computeTide(hourly, summary), [hourly, summary]);
  const statsRef = useRef(stats);
  statsRef.current = stats;

  const boxRef = useRef(box);
  boxRef.current = box;
  const selectedRef = useRef<number | null>(selectedHour);
  selectedRef.current = selectedHour;
  const hapticsRef = useRef(hapticsEnabled);
  hapticsRef.current = hapticsEnabled;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    selectedRef.current = null;
    setSelectedHour(null);
  }, [resetKey]);

  const selectHour = useCallback((raw: number) => {
    const next = ((Math.round(raw) % 24) + 24) % 24;
    if (selectedRef.current === next) return;
    selectedRef.current = next;
    setSelectedHour(next);
    hapticSelection(hapticsRef.current);
    onSelectRef.current?.(next);
  }, []);

  const handleTouch = useCallback(
    (lx: number, ly: number) => {
      const size = boxRef.current;
      if (size <= 0) return;
      const dx = lx - size / 2;
      const dy = ly - size / 2;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      const radius = Math.sqrt(dx * dx + dy * dy);
      if (radius < size * 0.02) return;
      const angle = Math.atan2(dx, -dy);
      const normalized = ((angle % TAU) + TAU) % TAU;
      const idx = Math.round((normalized / TAU) * 24) % 24;
      selectHour(idx);
    },
    [selectHour],
  );
  const handleTouchRef = useRef(handleTouch);
  handleTouchRef.current = handleTouch;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        handleTouchRef.current(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
      },
      onPanResponderMove: (evt) => {
        handleTouchRef.current(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
      },
    }),
  ).current;

  const onDialLayout = useCallback((evt: LayoutChangeEvent) => {
    const next = Math.min(evt.nativeEvent.layout.width, VIEW);
    setBox((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
  }, []);

  const spokes = useMemo<SpokeGeometry[]>(() => {
    const list: SpokeGeometry[] = [];
    for (let hour = 0; hour < 24; hour += 1) {
      const angle = -Math.PI / 2 + (hour / 24) * TAU;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const value = stats.totals[hour] ?? 0;
      const norm = stats.peakValue > 0 ? clamp(value / stats.peakValue, 0, 1) : 0;
      const length =
        value > 0 ? MIN_LEN + norm * (R_END - R0 - MIN_LEN) : GHOST_LEN;
      const x1 = CX + cos * R0;
      const y1 = CY + sin * R0;
      const x2 = CX + cos * (R0 + length);
      const y2 = CY + sin * (R0 + length);
      const color = value > 0 ? tideBarColor(norm, theme) : theme.ink;
      list.push({ hour, value, norm, color, x1, y1, x2, y2 });
    }
    return list;
  }, [stats, theme]);

  const selectedSpoke =
    selectedHour === null ? null : spokes[selectedHour] ?? null;

  const activeHour = selectedHour ?? stats.peakHour;
  const showingPeak =
    activeHour === null || selectedHour === null || selectedHour === stats.peakHour;
  const activeTokens = activeHour === null ? 0 : stats.totals[activeHour] ?? 0;
  const share = stats.total > 0 && activeHour !== null ? activeTokens / stats.total : 0;
  const caption =
    activeHour === null ? 'Sin actividad' : showingPeak ? 'Tu hora pico' : `A las ${hourLabel(activeHour)}`;
  const bigHour = activeHour === null ? '—' : hourLabel(activeHour);
  const accessibilityText =
    activeHour === null
      ? 'Sin actividad'
      : `${hourLabel(activeHour)} · ${fmtPercent(share, 1)} del flujo · ${fmtTokens(activeTokens)} tokens`;
  const peakAccessibility =
    stats.peakHour === null
      ? 'Sin actividad registrada.'
      : `Hora pico ${hourLabel(stats.peakHour)} con ${fmtPercent(
          stats.total > 0 ? stats.peakValue / stats.total : 0,
          1,
        )} del flujo.`;

  const stepSelected = (delta: number) => {
    const base = selectedRef.current ?? statsRef.current.peakHour ?? 0;
    selectHour(base + delta);
  };

  const compactReadout = box > 0 && box < 270;

  const readout = (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.center]}
    >
      <AppText
        style={[
          ft('semibold', compactReadout ? 11.5 : 12.5, compactReadout ? 16 : 17),
          { color: theme.muted, letterSpacing: 0.2, textAlign: 'center' },
        ]}
        numberOfLines={1}
      >
        {caption}
      </AppText>
      <AppText
        style={[
          ft('heavy', compactReadout ? 29 : 34, compactReadout ? 33 : 38),
          { color: theme.ink, letterSpacing: -0.6, textAlign: 'center' },
        ]}
        numberOfLines={1}
      >
        {bigHour}
      </AppText>
      <AppText
        style={[
          ft('semibold', compactReadout ? 12.5 : 13.5, compactReadout ? 17 : 18),
          { color: theme.ink, textAlign: 'center' },
        ]}
        numberOfLines={1}
      >
        {`${fmtPercent(share, 1)} del flujo`}
      </AppText>
      <AppText
        style={[
          ft('regular', compactReadout ? 11.5 : 12.5, compactReadout ? 15 : 17),
          { color: theme.muted, textAlign: 'center', marginTop: 1 },
        ]}
        numberOfLines={1}
      >
        {`${fmtTokens(activeTokens)} tokens`}
      </AppText>
    </View>
  );

  return (
    <View
      onLayout={onDialLayout}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`Reloj de marea. ${peakAccessibility}`}
      accessibilityHint="Desliza alrededor del reloj para elegir una hora."
      accessibilityValue={{ min: 0, max: 23, now: activeHour ?? 0, text: accessibilityText }}
      aria-valuemin={0}
      aria-valuemax={23}
      aria-valuenow={activeHour ?? 0}
      aria-valuetext={accessibilityText}
      accessibilityActions={[
        { name: 'increment', label: 'Hora siguiente' },
        { name: 'decrement', label: 'Hora anterior' },
      ]}
      onAccessibilityAction={(event) => {
        const action = event.nativeEvent.actionName;
        if (action === 'increment') stepSelected(1);
        else if (action === 'decrement') stepSelected(-1);
      }}
      style={styles.dial}
      {...panResponder.panHandlers}
    >
      {box > 0 ? (
        <Animated.View
          key={resetKey}
          entering={reduceMotion ? undefined : FadeIn.duration(350)}
          style={StyleSheet.absoluteFill}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${VIEW} ${VIEW}`}
            pointerEvents="none"
          >
            {RING_FRACTIONS.map((fraction) => (
              <Circle
                key={`ring-${fraction}`}
                cx={CX}
                cy={CY}
                r={R * fraction}
                fill="none"
                stroke={theme.ink}
                strokeOpacity={0.15}
                strokeWidth={1}
                strokeDasharray="2 6"
              />
            ))}

            {selectedSpoke ? (
              <Line
                x1={selectedSpoke.x1}
                y1={selectedSpoke.y1}
                x2={selectedSpoke.x2}
                y2={selectedSpoke.y2}
                stroke={selectedSpoke.value > 0 ? selectedSpoke.color : theme.muted}
                strokeOpacity={0.22}
                strokeWidth={14}
                strokeLinecap="round"
              />
            ) : null}

            {spokes.map((spoke) => {
              const selected = selectedHour === spoke.hour;
              const hasSelection = selectedHour !== null;
              if (spoke.value <= 0) {
                return (
                  <Line
                    key={`spoke-${spoke.hour}`}
                    x1={spoke.x1}
                    y1={spoke.y1}
                    x2={spoke.x2}
                    y2={spoke.y2}
                    stroke={selected ? theme.muted : theme.ink}
                    strokeOpacity={
                      selected ? 0.9 : hasSelection ? 0.25 * 0.72 : 0.25
                    }
                    strokeWidth={3.2}
                    strokeLinecap="round"
                  />
                );
              }
              return (
                <Line
                  key={`spoke-${spoke.hour}`}
                  x1={spoke.x1}
                  y1={spoke.y1}
                  x2={spoke.x2}
                  y2={spoke.y2}
                  stroke={spoke.color}
                  strokeOpacity={selected ? 1 : hasSelection ? 0.72 : 1}
                  strokeWidth={7.5}
                  strokeLinecap="round"
                />
              );
            })}

            {selectedSpoke ? (
              <Circle
                cx={selectedSpoke.x2}
                cy={selectedSpoke.y2}
                r={3.2}
                fill={selectedSpoke.value > 0 ? selectedSpoke.color : theme.muted}
              />
            ) : null}
          </Svg>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <AppText
              style={[ft('semibold', 11.5, 14), styles.cardinalTop, { color: theme.muted }]}
              maxFontSizeMultiplier={1.15}
            >
              00
            </AppText>
            <AppText
              style={[ft('semibold', 11.5, 14), styles.cardinalRight, { color: theme.muted }]}
              maxFontSizeMultiplier={1.15}
            >
              06
            </AppText>
            <AppText
              style={[ft('semibold', 11.5, 14), styles.cardinalBottom, { color: theme.muted }]}
              maxFontSizeMultiplier={1.15}
            >
              12
            </AppText>
            <AppText
              style={[ft('semibold', 11.5, 14), styles.cardinalLeft, { color: theme.muted }]}
              maxFontSizeMultiplier={1.15}
            >
              18
            </AppText>
          </View>
          {readout}
        </Animated.View>
      ) : (
        readout
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dial: {
    width: '100%',
    maxWidth: VIEW,
    aspectRatio: 1,
    alignSelf: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  cardinalTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    textAlign: 'center',
  },
  cardinalBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    textAlign: 'center',
  },
  cardinalLeft: {
    position: 'absolute',
    left: 0,
    top: '50%',
    marginTop: -7,
    width: 16,
    textAlign: 'center',
  },
  cardinalRight: {
    position: 'absolute',
    right: 0,
    top: '50%',
    marginTop: -7,
    width: 16,
    textAlign: 'center',
  },
});
