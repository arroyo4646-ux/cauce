import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Line,
  Path,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { AppText, ft } from '../../components/Controls';
import { hapticSelection } from '../../haptics';
import { clamp, fmtPercent, fmtTokens, hourLabel } from '../../format';
import { PAGE_PADDING } from '../../theme';
import { useTheme } from '../../useTheme';
import type { Snapshot } from '../../types';
import {
  CAUCE_LAYERS,
  CHART_HEIGHT,
  buildBoundaries,
  cauceLayerValues,
  cauceLayout,
  computeCauceStats,
  hourX,
  indexFromLocationX,
  layerColor,
  layerGradientStops,
  layerStroke,
  monotonePath,
  shortHourLabel,
  stackedAreaPath,
  valueY,
  type CauceLayerDef,
  type CauceLayout,
  type Pt,
} from './HomeSupport';

const CALLOUT_WIDTH = 174;
const CALLOUT_HIDE_MS = 2300;
const HALO_SIZE = 26;

interface ElCauceChartProps {
  snapshot: Snapshot;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
}

interface SelectedDot {
  key: string;
  x: number;
  y: number;
  color: string;
}

interface LayerShape {
  layer: CauceLayerDef;
  index: number;
  areaPath: string;
  strokePaths: string[];
  strokeColor: string;
  strokeOpacity: number;
  gradientId: string;
  stops: { offset: number; color: string; opacity: number }[];
}

export function ElCauceChart({ snapshot, hapticsEnabled, reduceMotion }: ElCauceChartProps) {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const rawId = useId();
  const uid = useMemo(() => rawId.replace(/[^a-zA-Z0-9]/g, ''), [rawId]);

  const points = snapshot.series.points;
  const n = points.length;
  const dataKey = `${snapshot.range.key}:${snapshot.range.from}`;

  const fallbackWidth = Math.max(200, Math.min(windowWidth, 620) - PAGE_PADDING * 2 - 36);
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth > 0 ? measuredWidth : fallbackWidth;
  const layout = useMemo(() => cauceLayout(width, n, CHART_HEIGHT), [width, n]);

  const values = useMemo(() => cauceLayerValues(points), [points]);
  const boundaries = useMemo(() => buildBoundaries(values), [values]);
  const stats = useMemo(() => computeCauceStats(points), [points]);
  const { totals, maxTotal, total, peakIndex, peakValue, latestIndex, cacheShare } = stats;

  const [selected, setSelected] = useState<number | null>(null);
  const selectedRef = useRef<number | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimer.current !== null) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimer.current = setTimeout(() => {
      hideTimer.current = null;
      selectedRef.current = null;
      setSelected(null);
    }, CALLOUT_HIDE_MS);
  }, [clearHideTimer]);

  useEffect(() => () => clearHideTimer(), [clearHideTimer]);

  // Reset the callout when the range/day changes; clamp a persisted selection otherwise.
  useEffect(() => {
    selectedRef.current = null;
    setSelected(null);
    clearHideTimer();
  }, [dataKey, clearHideTimer]);

  useEffect(() => {
    if (selectedRef.current !== null) {
      const clamped = clamp(selectedRef.current, 0, Math.max(0, n - 1));
      selectedRef.current = clamped;
      setSelected(clamped);
    }
  }, [n]);

  const selectRef = useRef<(index: number, withHaptic?: boolean) => void>(() => {});
  selectRef.current = (index: number, withHaptic = true) => {
    if (n <= 0) return;
    const next = clamp(Math.round(index), 0, n - 1);
    if (next !== selectedRef.current) {
      selectedRef.current = next;
      setSelected(next);
      if (withHaptic) hapticSelection(hapticsEnabled);
    }
    scheduleHide();
  };

  const scrubAtX = useCallback(
    (locationX: number) => {
      if (n <= 0) return;
      const next = indexFromLocationX(locationX, layout);
      selectRef.current(next, true);
    },
    [layout, n],
  );
  const scrubRef = useRef(scrubAtX);
  scrubRef.current = scrubAtX;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => false,
        onPanResponderTerminationRequest: () => true,
        onShouldBlockNativeResponder: () => false,
        onPanResponderGrant: (evt) => {
          scrubRef.current(evt.nativeEvent.locationX);
        },
        onPanResponderMove: (evt) => {
          scrubRef.current(evt.nativeEvent.locationX);
        },
        onPanResponderRelease: () => {},
        onPanResponderTerminate: () => {},
      }),
    [],
  );

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0) {
      setMeasuredWidth((prev) => (prev === next ? prev : next));
    }
  }, []);

  // Authored reveal once per mount / range change.
  const reveal = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(reveal);
      reveal.value = 1;
      return;
    }
    reveal.value = 0;
    reveal.value = withTiming(1, { duration: 750, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(reveal);
  }, [dataKey, reduceMotion, reveal]);

  const revealStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: (1 - reveal.value) * 6 }, { scale: 0.985 + reveal.value * 0.015 }],
  }));

  const selectedIndex = selected === null ? null : clamp(selected, 0, Math.max(0, n - 1));
  const sliderIndex = selectedIndex ?? (latestIndex >= 0 ? latestIndex : 0);
  const markerIndex = selectedIndex !== null ? selectedIndex : latestIndex;
  const hasMarker = markerIndex >= 0;
  const markerX = hasMarker ? hourX(markerIndex, layout) : layout.plotLeft;
  const markerTotal = hasMarker ? totals[markerIndex] ?? 0 : 0;
  const markerY = valueY(markerTotal, maxTotal, layout);
  const showBead = selectedIndex === null && hasMarker;

  // Breathing halo for the living "ahora" bead.
  const pulse = useSharedValue(reduceMotion ? 0.45 : 0);
  useEffect(() => {
    if (reduceMotion || !showBead) {
      cancelAnimation(pulse);
      pulse.value = reduceMotion ? 0.45 : 0;
      return;
    }
    pulse.value = 0;
    pulse.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion, showBead]);

  const haloStyle = useAnimatedStyle(() => {
    if (!showBead) return { opacity: 0, transform: [{ scale: 1 }] };
    if (reduceMotion) return { opacity: 0.3, transform: [{ scale: 1 }] };
    return {
      opacity: (1 - pulse.value) * 0.5,
      transform: [{ scale: 0.8 + pulse.value * 1.25 }],
    };
  });

  const layerShapes = useMemo<LayerShape[]>(() => {
    if (n === 0) return [];
    const shapes: LayerShape[] = [];
    for (let k = 0; k < CAUCE_LAYERS.length; k += 1) {
      const layer = CAUCE_LAYERS[k];
      const any = values.some((row) => (row[k] ?? 0) > 0);
      if (!any) continue;
      const topPts: Pt[] = points.map((_, i) => ({
        x: hourX(i, layout),
        y: valueY(boundaries[k + 1]?.[i] ?? 0, maxTotal, layout),
      }));
      const bottomPts: Pt[] = points.map((_, i) => ({
        x: hourX(i, layout),
        y: valueY(boundaries[k]?.[i] ?? 0, maxTotal, layout),
      }));

      // Stroke the layer boundary only around hours where the layer actually has flow,
      // extending one point into the neighbouring zero hours so rising/falling edges read.
      // Zero-token stretches stay as the calm baseline gridline.
      const runs: { start: number; end: number }[] = [];
      let runStart = -1;
      for (let i = 0; i < n; i += 1) {
        const active = (values[i]?.[k] ?? 0) > 0;
        if (active && runStart < 0) runStart = i;
        if (!active && runStart >= 0) {
          runs.push({ start: runStart, end: i - 1 });
          runStart = -1;
        }
      }
      if (runStart >= 0) runs.push({ start: runStart, end: n - 1 });
      const strokePaths = runs.map((run) => {
        const from = Math.max(0, run.start - 1);
        const to = Math.min(n - 1, run.end + 1);
        const pts: Pt[] = [];
        for (let i = from; i <= to; i += 1) {
          pts.push(topPts[i]);
        }
        return monotonePath(pts);
      });

      const stroke = layerStroke(theme, layer);
      shapes.push({
        layer,
        index: k,
        areaPath: stackedAreaPath(topPts, bottomPts),
        strokePaths,
        strokeColor: stroke.color,
        strokeOpacity: stroke.opacity,
        gradientId: `cauce-${uid}-grad-${k}`,
        stops: layerGradientStops(theme, layer),
      });
    }
    return shapes;
  }, [boundaries, layout, maxTotal, n, points, theme, uid, values]);

  const selectedDots = useMemo<SelectedDot[]>(() => {
    if (selectedIndex === null || n === 0) return [];
    const dots: SelectedDot[] = [];
    for (let k = 0; k < CAUCE_LAYERS.length; k += 1) {
      const value = values[selectedIndex]?.[k] ?? 0;
      if (!(value > 0)) continue;
      dots.push({
        key: CAUCE_LAYERS[k].key,
        x: hourX(selectedIndex, layout),
        y: valueY(boundaries[k + 1]?.[selectedIndex] ?? 0, maxTotal, layout),
        color: layerColor(theme, CAUCE_LAYERS[k]),
      });
    }
    return dots;
  }, [boundaries, layout, maxTotal, n, selectedIndex, theme, values]);

  // --- Accessibility summary -------------------------------------------------------
  const peakLabel = n > 0 ? points[peakIndex]?.label || hourLabel(peakIndex) : '—';
  const latestLabel = latestIndex >= 0 && n > 0 ? points[latestIndex]?.label || hourLabel(latestIndex) : '—';

  const summaryLabel = useMemo(() => {
    if (total <= 0) return 'El Cauce: sin consumo hoy.';
    return `El Cauce: ${fmtTokens(total)} tokens hoy. Hora pico ${peakLabel} con ${fmtTokens(peakValue)} tokens. ${fmtPercent(cacheShare, 0)} proviene de caché.`;
  }, [cacheShare, peakLabel, peakValue, total]);

  const accessibilityValueText = useMemo(() => {
    if (selectedIndex !== null && n > 0) {
      const point = points[selectedIndex];
      const hour = point?.label || hourLabel(selectedIndex);
      const hourTotal = totals[selectedIndex] ?? 0;
      if (hourTotal <= 0) return `${hour}: sin consumo en esta hora`;
      const parts: string[] = [];
      for (let k = 0; k < CAUCE_LAYERS.length; k += 1) {
        const value = values[selectedIndex]?.[k] ?? 0;
        if (value > 0) parts.push(`${CAUCE_LAYERS[k].label} ${fmtTokens(value)}`);
      }
      return `${hour}: ${fmtTokens(hourTotal)} tokens. ${parts.join(', ')}`;
    }
    if (latestIndex < 0) return 'Sin consumo hoy';
    return `Hora pico ${peakLabel} con ${fmtTokens(peakValue)} tokens. Última actividad ${latestLabel}.`;
  }, [latestIndex, latestLabel, n, peakLabel, peakValue, points, selectedIndex, totals, values]);

  const onAccessibilityAction = useCallback(
    (event: AccessibilityActionEvent) => {
      if (n <= 0) return;
      const action = event.nativeEvent.actionName;
      if (action !== 'increment' && action !== 'decrement') return;
      const base = selectedRef.current ?? (latestIndex >= 0 ? latestIndex : 0);
      const next = clamp(base + (action === 'increment' ? 1 : -1), 0, n - 1);
      selectRef.current(next, true);
    },
    [latestIndex, n],
  );

  // --- Labels ----------------------------------------------------------------------
  const yLabels = useMemo(
    () => [
      { key: 'max', text: fmtTokens(maxTotal), y: valueY(maxTotal, maxTotal, layout) },
      { key: 'mid', text: fmtTokens(maxTotal / 2), y: valueY(maxTotal / 2, maxTotal, layout) },
      { key: 'zero', text: '0', y: layout.plotBottom },
    ],
    [layout, maxTotal],
  );

  const xLabelIndices = useMemo(() => [0, 6, 12, 18].filter((i) => i < n), [n]);

  // --- Callout ---------------------------------------------------------------------
  const selectedPoint = selectedIndex !== null ? points[selectedIndex] : undefined;
  const selectedHour = selectedPoint?.label || (selectedIndex !== null ? hourLabel(selectedIndex) : '');
  const selectedTotal = selectedIndex !== null ? totals[selectedIndex] ?? 0 : 0;
  const calloutRows = useMemo(() => {
    if (selectedIndex === null) return [];
    const rows: { key: string; label: string; value: number; color: string }[] = [];
    for (let k = 0; k < CAUCE_LAYERS.length; k += 1) {
      const value = values[selectedIndex]?.[k] ?? 0;
      if (!(value > 0)) continue;
      rows.push({
        key: CAUCE_LAYERS[k].key,
        label: CAUCE_LAYERS[k].label,
        value,
        color: layerColor(theme, CAUCE_LAYERS[k]),
      });
    }
    return rows;
  }, [selectedIndex, theme, values]);

  const maxCalloutLeft = Math.max(4, layout.width - 6 - CALLOUT_WIDTH);
  const nearRightEdge = markerX > layout.width - CALLOUT_WIDTH - 28;
  const calloutLeft = nearRightEdge
    ? maxCalloutLeft
    : Math.min(layout.plotLeft + 2, maxCalloutLeft);

  if (n === 0) return null;

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={summaryLabel}
      accessibilityValue={{
        min: 0,
        max: Math.max(0, n - 1),
        now: sliderIndex,
        text: accessibilityValueText,
      }}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, n - 1)}
      aria-valuenow={sliderIndex}
      aria-valuetext={accessibilityValueText}
      accessibilityHint="Desliza sobre el gráfico o usa incrementar y decrementar para revisar cada hora."
      accessibilityActions={[
        { name: 'increment', label: 'Hora siguiente' },
        { name: 'decrement', label: 'Hora anterior' },
      ]}
      onAccessibilityAction={onAccessibilityAction}
      focusable
      style={{ marginTop: 8 }}
      testID="el-cauce"
    >
      <Animated.View style={revealStyle} onLayout={handleLayout}>
        <View style={{ height: CHART_HEIGHT, width: '100%' }}>
          {/* Pulsing halo sits behind the SVG bead. */}
          {hasMarker ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.halo,
                {
                  left: markerX - HALO_SIZE / 2,
                  top: markerY - HALO_SIZE / 2,
                  width: HALO_SIZE,
                  height: HALO_SIZE,
                  borderRadius: HALO_SIZE / 2,
                  backgroundColor: theme.coral,
                },
                haloStyle,
              ]}
            />
          ) : null}

          <Svg
            width={layout.width}
            height={CHART_HEIGHT}
            style={{ position: 'absolute', left: 0, top: 0 }}
            pointerEvents="none"
          >
            <Defs>
              {layerShapes.map((shape) => (
                <SvgLinearGradient
                  key={shape.gradientId}
                  id={shape.gradientId}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  {shape.stops.map((stop, stopIndex) => (
                    <Stop
                      key={`${shape.gradientId}-${stopIndex}`}
                      offset={stop.offset}
                      stopColor={stop.color}
                      stopOpacity={stop.opacity}
                    />
                  ))}
                </SvgLinearGradient>
              ))}
            </Defs>

            {/* Reference grid: max, mid, baseline */}
            {yLabels.map((label) => (
              <Line
                key={label.key}
                x1={layout.plotLeft}
                y1={label.y}
                x2={layout.plotRight}
                y2={label.y}
                stroke={theme.line}
                strokeWidth={1}
                strokeOpacity={label.key === 'zero' ? 1 : 0.85}
              />
            ))}

            {/* Stacked layers, bottom -> top */}
            {layerShapes.map((shape) => (
              <React.Fragment key={shape.layer.key}>
                <Path d={shape.areaPath} fill={`url(#${shape.gradientId})`} />
                {shape.strokePaths.map((d, strokeIndex) => (
                  <Path
                    key={`${shape.layer.key}-stroke-${strokeIndex}`}
                    d={d}
                    fill="none"
                    stroke={shape.strokeColor}
                    strokeOpacity={shape.strokeOpacity}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </React.Fragment>
            ))}

            {/* Hairline at the selected hour, or at the latest active hour. */}
            {hasMarker ? (
              <Line
                x1={markerX}
                y1={layout.plotTop}
                x2={markerX}
                y2={layout.plotBottom}
                stroke={theme.coral}
                strokeOpacity={selectedIndex !== null ? 0.62 : 0.42}
                strokeWidth={selectedIndex !== null ? 1.3 : 1.1}
              />
            ) : null}

            {/* Living "ahora" bead when not scrubbing */}
            {showBead ? (
              <>
                <Circle cx={markerX} cy={markerY} r={4.7} fill={theme.coral} />
                <Circle cx={markerX - 1.3} cy={markerY - 1.5} r={1.35} fill="#FFFFFF" opacity={0.66} />
              </>
            ) : null}

            {/* Emphasized dots on each non-empty layer boundary while scrubbing */}
            {selectedIndex !== null && selectedDots.length > 0
              ? selectedDots.map((dot) => (
                  <Circle
                    key={dot.key}
                    cx={dot.x}
                    cy={dot.y}
                    r={4.2}
                    fill={dot.color}
                    stroke={theme.ink}
                    strokeOpacity={0.92}
                    strokeWidth={1.5}
                  />
                ))
              : null}

            {/* Selected hour with no flow: calm coral ring on the baseline */}
            {selectedIndex !== null && selectedDots.length === 0 ? (
              <Circle
                cx={markerX}
                cy={layout.plotBottom}
                r={4.2}
                fill={theme.bgTop}
                stroke={theme.coral}
                strokeWidth={1.8}
              />
            ) : null}
          </Svg>

          {/* Y reference labels */}
          {yLabels.map((label) => (
            <AppText
              key={label.key}
              color={theme.muted}
              style={[
                ft('medium', 11, 14),
                styles.yLabel,
                { top: label.y - 7, width: layout.plotLeft - 8 },
              ]}
              numberOfLines={1}
            >
              {label.text}
            </AppText>
          ))}

          {/* X hour labels */}
          {xLabelIndices.map((idx) => (
            <AppText
              key={idx}
              color={theme.muted}
              style={[
                ft('medium', 11.5, 15),
                styles.xLabel,
                { left: hourX(idx, layout) - 18, top: layout.plotBottom + 7 },
              ]}
              numberOfLines={1}
            >
              {shortHourLabel(points[idx]?.label, idx)}
            </AppText>
          ))}

          {/* Scrub responder over the whole chart */}
          <View
            {...panResponder.panHandlers}
            style={StyleSheet.absoluteFill}
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID="el-cauce-scrub"
          />

          {/* Floating glass callout */}
          {selectedIndex !== null && selectedPoint !== undefined ? (
            <View
              pointerEvents="none"
              style={[
                styles.callout,
                {
                  left: calloutLeft,
                  top: 4,
                  width: CALLOUT_WIDTH,
                  backgroundColor: theme.glassFallback,
                  borderColor: theme.glassBorder,
                  shadowColor: theme.shadow,
                  shadowOpacity: theme.isDark ? 0.32 : 0.16,
                },
              ]}
            >
              <View style={styles.calloutHead}>
                <AppText color={theme.ink} style={[ft('bold', 14, 18)]} numberOfLines={1}>
                  {selectedHour}
                </AppText>
                <AppText color={theme.ink} style={[ft('bold', 13, 18)]} numberOfLines={1}>
                  {selectedTotal > 0 ? `${fmtTokens(selectedTotal)} tokens` : '0 tokens'}
                </AppText>
              </View>
              {calloutRows.length === 0 ? (
                <AppText color={theme.muted} style={[ft('medium', 12.5, 17), { marginTop: 4 }]}>
                  Sin consumo en esta hora
                </AppText>
              ) : (
                <View style={{ marginTop: 5, gap: 3 }}>
                  {calloutRows.map((row) => (
                    <View key={row.key} style={styles.calloutRow}>
                      <View style={[styles.calloutDot, { backgroundColor: row.color }]} />
                      <AppText color={theme.muted} style={[ft('regular', 12, 16), { flex: 1 }]} numberOfLines={1}>
                        {row.label}
                      </AppText>
                      <AppText color={theme.ink} style={[ft('semibold', 12, 16)]} numberOfLines={1}>
                        {fmtTokens(row.value)}
                      </AppText>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  halo: {
    position: 'absolute',
  },
  yLabel: {
    position: 'absolute',
    left: 0,
    textAlign: 'right',
  },
  xLabel: {
    position: 'absolute',
    width: 36,
    textAlign: 'center',
  },
  callout: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    zIndex: 20,
    elevation: 8,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  calloutHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  calloutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calloutDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
