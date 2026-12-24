import React from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { fmtTime, fmtTokens } from '../../format';
import { finishLabel } from '../../theme';
import type { Step } from '../../types';
import { useTheme } from '../../useTheme';
import { AppText, ft } from '../../components/Controls';
import { GlassPanel } from '../../components/Glass';
import { StepPulseChart } from './StepPulseChart';
import { countLabel, stepMetaBits, stepTotal, toolChipList } from './sessionsSupport';

export interface PulsePanelProps {
  steps: Step[];
  tz: string;
  selected: number;
  onSelect: (index: number) => void;
  /** Changes when the underlying detail changes, so the chart fades in again. */
  resetKey: string;
}

/** "Pulso de la sesión": callout for the selected step + scrubbable SVG bars. */
export function PulsePanel({ steps, tz, selected, onSelect, resetKey }: PulsePanelProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const count = steps.length;
  const safeIdx = count > 0 ? Math.min(Math.max(selected, 0), count - 1) : 0;
  const step = count > 0 ? steps[safeIdx] : null;
  const chips = toolChipList(step?.toolNames, 3);
  const chipStyle = { backgroundColor: theme.panelFill, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 };
  const chipText = [ft('semibold', 11.5, 15), { color: theme.muted }];

  return (
    <GlassPanel corner={28} contentStyle={{ padding: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <AppText style={[ft('bold', 20, 25), { color: theme.ink }]} accessibilityRole="header">
          Pulso de la sesión
        </AppText>
        <AppText style={[ft('medium', 12.5, 17), { color: theme.muted }]} numberOfLines={1}>
          {countLabel(count, 'paso', 'pasos')}
        </AppText>
      </View>

      {step ? (
        <>
          <Animated.View
            key={`callout-${safeIdx}`}
            entering={reduceMotion ? undefined : FadeIn.duration(180)}
            style={{
              backgroundColor: theme.panelFill,
              borderWidth: 1,
              borderColor: theme.line,
              borderRadius: 16,
              padding: 12,
              marginTop: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <AppText style={[ft('bold', 15, 20), { color: theme.ink, flex: 1 }]} numberOfLines={1}>
                {`Paso ${safeIdx + 1} · ${fmtTime(step.at, tz)}`}
              </AppText>
              <AppText
                style={[ft('bold', 14, 19), { color: theme.ink, fontVariant: ['tabular-nums'] }]}
                numberOfLines={1}
              >
                {fmtTokens(stepTotal(step))}
              </AppText>
            </View>
            <AppText style={[ft('medium', 13, 18), { color: theme.muted, marginTop: 4 }]} numberOfLines={2}>
              {stepMetaBits(step)}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 8 }}>
              <AppText
                style={[ft('semibold', 12.5, 17), { color: step.finish === 'error' ? theme.coral : theme.muted }]}
              >
                {finishLabel(step.finish)}
              </AppText>
              {chips.visible.map((name, i) => (
                <View key={`${name}-${i}`} style={chipStyle}>
                  <AppText style={chipText} numberOfLines={1}>
                    {name}
                  </AppText>
                </View>
              ))}
              {chips.more > 0 ? (
                <View style={chipStyle}>
                  <AppText style={chipText}>{`+${chips.more}`}</AppText>
                </View>
              ) : null}
            </View>
          </Animated.View>

          <Animated.View key={`chart-${resetKey}`} entering={reduceMotion ? undefined : FadeIn.duration(240)}>
            <StepPulseChart steps={steps} selected={safeIdx} onSelect={onSelect} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }} pointerEvents="none">
              <AppText style={[ft('medium', 11.5, 15), { color: theme.muted }]}>inicio</AppText>
              <AppText style={[ft('medium', 11.5, 15), { color: theme.muted }]}>fin</AppText>
            </View>
          </Animated.View>
        </>
      ) : (
        <View
          style={{
            backgroundColor: theme.panelFill,
            borderWidth: 1,
            borderColor: theme.line,
            borderRadius: 16,
            padding: 12,
            marginTop: 10,
          }}
        >
          <AppText style={[ft('bold', 15, 20), { color: theme.ink }]}>Sin pasos registrados</AppText>
          <AppText style={[ft('medium', 13, 18), { color: theme.muted, marginTop: 3 }]}>
            Esta sesión no tiene telemetría por paso.
          </AppText>
        </View>
      )}
    </GlassPanel>
  );
}
