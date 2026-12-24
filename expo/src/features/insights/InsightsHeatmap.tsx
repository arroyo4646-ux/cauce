import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import Animated, { FadeIn } from 'react-native-reanimated';
import { AppText, ft, Panel } from '../../components/Controls';
import { clamp, fmtInt, fmtTokens } from '../../format';
import { hapticSelection } from '../../haptics';
import { WEEKDAYS_MIN, WEEKDAYS_SHORT } from '../../theme';
import { useTheme } from '../../useTheme';
import type { Snapshot } from '../../types';
import {
  buildHeatGrid,
  heatCellFill,
  heatRamp,
  pad2,
} from './InsightsSupport';
import { PanelHeader } from './InsightsPanels';

const LABEL_COL = 24;
const HOUR_ROW_H = 18;
const GAP = 2.2;
const HOUR_TICKS = [0, 6, 12, 18] as const;
const LEGEND_T = [0.22, 0.46, 0.66, 0.86, 1] as const;

export interface InsightsHeatmapProps {
  snapshot: Snapshot;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
}

interface CellRef {
  weekday: number;
  hour: number;
}

interface GridGeometry {
  gridW: number;
  cellW: number;
  cellH: number;
  gridH: number;
}

export function InsightsHeatmap({
  snapshot,
  hapticsEnabled,
  reduceMotion,
}: InsightsHeatmapProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<CellRef | null>(null);

  const { grid, max, peak } = useMemo(
    () => buildHeatGrid(snapshot.heatmap),
    [snapshot.heatmap],
  );

  const rangeKey = snapshot.range.key;

  const gridW = Math.max(0, width - LABEL_COL);
  const cellW = gridW > 0 ? (gridW - 23 * GAP) / 24 : 0;
  const cellH = cellW;
  const gridH = cellW > 0 ? 7 * cellH + 6 * GAP : 0;

  const geometry: GridGeometry = { gridW, cellW, cellH, gridH };
  const geometryRef = useRef<GridGeometry>(geometry);
  geometryRef.current = geometry;

  const selectedRef = useRef<CellRef | null>(selected);
  selectedRef.current = selected;
  const peakRef = useRef(peak);
  peakRef.current = peak;
  const hapticsRef = useRef(hapticsEnabled);
  hapticsRef.current = hapticsEnabled;

  useEffect(() => {
    selectedRef.current = null;
    setSelected(null);
  }, [rangeKey]);

  const chooseCell = useCallback((row: number, col: number) => {
    const weekday = clamp(Math.trunc(row), 0, 6);
    const hour = clamp(Math.trunc(col), 0, 23);
    const peakNow = peakRef.current;
    const prev = selectedRef.current ?? {
      weekday: peakNow.weekday,
      hour: peakNow.hour,
    };
    if (prev.weekday === weekday && prev.hour === hour) return;
    const next =
      weekday === peakNow.weekday && hour === peakNow.hour
        ? null
        : { weekday, hour };
    selectedRef.current = next;
    setSelected(next);
    hapticSelection(hapticsRef.current);
  }, []);

  const handleTouch = useCallback(
    (lx: number, ly: number) => {
      const g = geometryRef.current;
      if (g.gridW <= 0 || g.cellW <= 0 || g.gridH <= 0) return;
      if (!Number.isFinite(lx) || !Number.isFinite(ly)) return;
      if (lx < 0 || ly < HOUR_ROW_H) return;
      if (lx > g.gridW + 0.5 || ly > HOUR_ROW_H + g.gridH + 0.5) return;
      const col = clamp(Math.floor(lx / (g.cellW + GAP)), 0, 23);
      const row = clamp(Math.floor((ly - HOUR_ROW_H) / (g.cellH + GAP)), 0, 6);
      chooseCell(row, col);
    },
    [chooseCell],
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

  const onOuterLayout = useCallback((evt: LayoutChangeEvent) => {
    const next = evt.nativeEvent.layout.width;
    setWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
  }, []);

  const active = selected ?? { weekday: peak.weekday, hour: peak.hour };
  const activeCell = grid[active.weekday]?.[active.hour] ?? {
    weekday: active.weekday,
    hour: active.hour,
    totalTokens: 0,
    steps: 0,
  };
  const isPeak =
    selected === null ||
    (active.weekday === peak.weekday && active.hour === peak.hour);
  const stepsText = activeCell.steps === 1 ? 'paso' : 'pasos';
  const caption = `${isPeak ? 'Pico · ' : ''}${WEEKDAYS_SHORT[active.weekday]} · ${pad2(
    active.hour,
  )} h · ${fmtTokens(activeCell.totalTokens)} tokens · ${fmtInt(
    activeCell.steps,
  )} ${stepsText}`;
  const peakSummary = `Pico: ${WEEKDAYS_SHORT[peak.weekday]} ${pad2(
    peak.hour,
  )} h con ${fmtTokens(peak.totalTokens)} tokens.`;

  const moveHour = (delta: number) => {
    const peakNow = peakRef.current;
    const cur = selectedRef.current ?? {
      weekday: peakNow.weekday,
      hour: peakNow.hour,
    };
    const nextHour = ((cur.hour + delta) % 24 + 24) % 24;
    chooseCell(cur.weekday, nextHour);
  };

  return (
    <Animated.View
      key={rangeKey}
      entering={reduceMotion ? undefined : FadeIn.duration(260)}
    >
      <Panel>
        <PanelHeader title="Mapa de calor" caption="7 días × 24 h" />
        <View onLayout={onOuterLayout} style={{ marginTop: 4 }}>
          {gridW > 0 ? (
            <View style={{ flexDirection: 'row' }}>
              <View style={{ width: LABEL_COL }}>
                <View style={{ height: HOUR_ROW_H }} />
                {WEEKDAYS_MIN.map((label, weekday) => (
                  <View
                    key={`day-${weekday}`}
                    style={{
                      height: cellH,
                      marginBottom: weekday < 6 ? GAP : 0,
                      justifyContent: 'center',
                    }}
                  >
                    <AppText
                      style={[ft('semibold', 11.5, 12), { color: theme.muted }]}
                      numberOfLines={1}
                    >
                      {label}
                    </AppText>
                  </View>
                ))}
              </View>

              <View
                style={{ flex: 1, height: HOUR_ROW_H + gridH }}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={`Mapa de calor por día y hora. ${peakSummary}`}
                accessibilityHint="Desliza sobre la cuadrícula o usa las acciones para cambiar de hora."
                accessibilityValue={{ text: caption }}
                aria-valuemin={0}
                aria-valuemax={23}
                aria-valuenow={active.hour}
                aria-valuetext={caption}
                accessibilityActions={[
                  { name: 'increment', label: 'Hora siguiente' },
                  { name: 'decrement', label: 'Hora anterior' },
                ]}
                onAccessibilityAction={(event) => {
                  const action = event.nativeEvent.actionName;
                  if (action === 'increment') moveHour(1);
                  else if (action === 'decrement') moveHour(-1);
                }}
                {...panResponder.panHandlers}
              >
                <View
                  pointerEvents="none"
                  style={{ height: HOUR_ROW_H }}
                >
                  {HOUR_TICKS.map((hour) => (
                    <AppText
                      key={`tick-${hour}`}
                      style={[
                        ft('semibold', 11.5, 14),
                        {
                          color: theme.muted,
                          position: 'absolute',
                          left: hour * (cellW + GAP),
                          top: 0,
                        },
                      ]}
                    >
                      {pad2(hour)}
                    </AppText>
                  ))}
                </View>

                <Svg
                  width={gridW}
                  height={gridH}
                  viewBox={`0 0 ${gridW} ${gridH}`}
                  pointerEvents="none"
                >
                  {grid.map((row, weekday) =>
                    row.map((cell, hour) => {
                      const { fill, fillOpacity } = heatCellFill(
                        cell.totalTokens,
                        max,
                        theme,
                      );
                      return (
                        <Rect
                          key={`cell-${weekday}-${hour}`}
                          x={hour * (cellW + GAP)}
                          y={weekday * (cellH + GAP)}
                          width={cellW}
                          height={cellH}
                          rx={2.6}
                          fill={fill}
                          fillOpacity={fillOpacity}
                        />
                      );
                    }),
                  )}
                  <Rect
                    x={active.hour * (cellW + GAP) + 0.8}
                    y={active.weekday * (cellH + GAP) + 0.8}
                    width={Math.max(cellW - 1.6, 1)}
                    height={Math.max(cellH - 1.6, 1)}
                    rx={2}
                    fill="none"
                    stroke={theme.ink}
                    strokeOpacity={0.92}
                    strokeWidth={1.4}
                  />
                </Svg>
              </View>
            </View>
          ) : null}
        </View>

        <View
          style={{
            marginTop: 10,
            borderRadius: 14,
            backgroundColor: theme.panelFill,
            paddingHorizontal: 12,
            minHeight: 36,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <AppText
            style={[ft('semibold', 12.5, 17), { color: theme.ink, flexShrink: 1 }]}
          >
            {caption}
          </AppText>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            marginTop: 10,
          }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <AppText style={[ft('medium', 11.5, 15), { color: theme.muted }]}>
            menos
          </AppText>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 2.5,
              backgroundColor: theme.track,
            }}
          />
          {LEGEND_T.map((t) => (
            <View
              key={`legend-${t}`}
              style={{
                width: 8,
                height: 8,
                borderRadius: 2.5,
                backgroundColor: heatRamp(t, theme),
                opacity: 0.45 + 0.55 * Math.min(1, t * 2.2),
              }}
            />
          ))}
          <AppText style={[ft('medium', 11.5, 15), { color: theme.muted }]}>
            más
          </AppText>
        </View>
      </Panel>
    </Animated.View>
  );
}
