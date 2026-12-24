import React, { useCallback, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, View } from 'react-native';
import Svg, { Circle, G, Line, Rect } from 'react-native-svg';
import { fmtTokens } from '../../format';
import { finishLabel } from '../../theme';
import type { Step } from '../../types';
import { useTheme } from '../../useTheme';
import {
  maxStepTotal,
  PULSE_BASE_Y,
  PULSE_CHART_HEIGHT,
  PULSE_PLOT_HEIGHT,
  PULSE_PLOT_TOP,
  pulseBarTop,
  pulseGeometry,
  pulseIndexAt,
  pulseSegments,
  stepTotal,
} from './sessionsSupport';

export interface StepPulseChartProps {
  steps: Step[];
  selected: number;
  onSelect: (index: number) => void;
}

interface PanState {
  width: number;
  count: number;
}

/**
 * Per-step stacked bars (cache → cache write → input → reasoning → output)
 * drawn with react-native-svg. Dragging or tapping the plot scrubs the
 * selection through PanResponder; the selected bar stays at full opacity with
 * a coral bead above it while the rest dim to 52 %.
 */
export function StepPulseChart({ steps, selected, onSelect }: StepPulseChartProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const count = steps.length;
  const geo = pulseGeometry(width, count);
  const maxTotal = maxStepTotal(steps);
  const selectedSafe = count > 0 ? Math.min(Math.max(selected, 0), count - 1) : 0;
  const selectedStep = count > 0 ? steps[selectedSafe] : null;

  // Latest values for the long-lived PanResponder callbacks.
  const panStateRef = useRef<PanState>({ width: 0, count: 0 });
  panStateRef.current = { width, count };
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const selectAtX = (x: number) => {
    const state = panStateRef.current;
    if (state.count <= 0 || state.width <= 0) return;
    onSelectRef.current(pulseIndexAt(x, state.width, state.count));
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => panStateRef.current.count > 0,
      onMoveShouldSetPanResponder: () => panStateRef.current.count > 0,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => selectAtX(event.nativeEvent.locationX),
      onPanResponderMove: (event) => selectAtX(event.nativeEvent.locationX),
      onPanResponderRelease: () => {
        // Selection already follows the scrub; keep it on release.
      },
    }),
  ).current;

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setWidth((prev) => (prev === next ? prev : next));
  }, []);

  const bars = steps.map((step, i) => {
    const total = stepTotal(step);
    const fullHeight = total > 0 ? (total / maxTotal) * PULSE_PLOT_HEIGHT : 0;
    const segments = pulseSegments(step, fullHeight);
    const x = geo.offsetX + i * (geo.barW + geo.gap);
    return { step, i, x, cx: x + geo.barW / 2, segments, topY: pulseBarTop(segments) };
  });
  const selectedBar = count > 0 ? bars[selectedSafe] : null;
  const pitch = geo.barW + geo.gap;
  const highlightW = Math.min(Math.max(geo.barW + 7, 14), 34, count > 1 ? Math.max(pitch, geo.barW + 2) : 34);
  const barRx = Math.min(2, geo.barW / 2);
  const beadY = selectedBar ? Math.max(selectedBar.topY - 6.5, 4.5) : 0;

  const a11yLabel = selectedStep
    ? `Pulso de la sesión: ${count} ${count === 1 ? 'paso' : 'pasos'}. Paso ${selectedSafe + 1} seleccionado, ${fmtTokens(stepTotal(selectedStep))} tokens, ${finishLabel(selectedStep.finish)}.`
    : 'Pulso de la sesión: sin pasos registrados.';

  return (
    <View
      testID="step-pulse-chart"
      style={{ height: PULSE_CHART_HEIGHT, marginTop: 10, width: '100%' }}
      onLayout={handleLayout}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={a11yLabel}
      accessibilityActions={[
        { name: 'increment', label: 'Siguiente paso' },
        { name: 'decrement', label: 'Paso anterior' },
      ]}
      onAccessibilityAction={(event) => {
        const action = event.nativeEvent.actionName;
        if (action === 'increment') onSelect(Math.min(selectedSafe + 1, count - 1));
        else if (action === 'decrement') onSelect(Math.max(selectedSafe - 1, 0));
      }}
      {...panResponder.panHandlers}
    >
      {width > 0 && count > 0 && geo.barW > 0 ? (
        <Svg
          width={width}
          height={PULSE_CHART_HEIGHT}
          viewBox={`0 0 ${width} ${PULSE_CHART_HEIGHT}`}
          pointerEvents="none"
        >
          <Line
            x1={0}
            y1={PULSE_BASE_Y + 0.5}
            x2={width}
            y2={PULSE_BASE_Y + 0.5}
            stroke={theme.line}
            strokeWidth={1}
          />

          {selectedBar ? (
            <Rect
              x={selectedBar.cx - highlightW / 2}
              y={PULSE_PLOT_TOP - 6}
              width={highlightW}
              height={PULSE_PLOT_HEIGHT + 12}
              rx={Math.min(8, highlightW / 2)}
              fill={theme.ink}
              fillOpacity={theme.isDark ? 0.06 : 0.05}
            />
          ) : null}

          {bars.map(({ step, i, x, segments }) => (
            <G key={step.id || `step-${i}`} opacity={i === selectedSafe ? 1 : 0.52}>
              {segments.length === 0 ? (
                <Rect
                  x={x}
                  y={PULSE_BASE_Y - 2}
                  width={geo.barW}
                  height={2}
                  rx={Math.min(1, geo.barW / 2)}
                  fill={theme.muted}
                  fillOpacity={0.5}
                />
              ) : (
                segments.map((segment) => (
                  <Rect
                    key={segment.key}
                    x={x}
                    y={segment.y}
                    width={geo.barW}
                    height={Math.max(segment.height, 0.5)}
                    rx={segment.isTop ? barRx : 0}
                    fill={theme[segment.colorKey]}
                  />
                ))
              )}
            </G>
          ))}

          {selectedBar ? (
            <G>
              <Circle cx={selectedBar.cx} cy={beadY} r={6} fill={theme.coral} fillOpacity={0.16} />
              <Circle cx={selectedBar.cx} cy={beadY} r={3.5} fill={theme.coral} />
            </G>
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}
