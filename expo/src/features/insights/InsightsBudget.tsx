import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppText, ft, InsetButton, Panel, Skeleton } from '../../components/Controls';
import {
  clamp,
  computeMonthBudget,
  fmtDec,
  fmtTokens,
} from '../../format';
import { MONTHS_ES, type IconName } from '../../theme';
import { useTheme } from '../../useTheme';
import type { Snapshot } from '../../types';
import { pctWidth } from './InsightsSupport';
import { PanelHeader } from './InsightsPanels';

export interface InsightsBudgetPanelProps {
  allSnapshot: Snapshot | null | undefined;
  goalMillions: number;
  loadingAll: boolean;
  allError: string | undefined;
  onRetry: () => void;
  onAdjustGoal: () => void;
}

export function InsightsBudgetPanel({
  allSnapshot,
  goalMillions,
  loadingAll,
  allError,
  onRetry,
  onAdjustGoal,
}: InsightsBudgetPanelProps) {
  const theme = useTheme();
  const budget = useMemo(
    () => computeMonthBudget(allSnapshot, goalMillions),
    [allSnapshot, goalMillions],
  );

  const caption = budget
    ? `${MONTHS_ES[budget.month - 1]} ${budget.year}`
    : 'Objetivo mensual';

  return (
    <Panel>
      <PanelHeader title="Marea del mes" caption={caption} />

      {budget ? (
        <BudgetContent budget={budget} onAdjustGoal={onAdjustGoal} />
      ) : allError && !loadingAll ? (
        <View style={{ paddingTop: 6 }}>
          <AppText style={[ft('medium', 13.5, 19), { color: theme.muted }]}>
            No se pudo cargar la marea del mes.
          </AppText>
          <InsetButton
            title="Reintentar"
            icon="refresh-outline"
            tone="coral"
            onPress={onRetry}
            style={{ marginTop: 10, alignSelf: 'flex-start' }}
          />
        </View>
      ) : loadingAll || !allSnapshot ? (
        <View style={{ gap: 12, paddingTop: 8 }}>
          <Skeleton height={26} width={140} corner={13} />
          <Skeleton height={54} width="100%" corner={27} />
          <Skeleton height={16} width="80%" corner={8} />
        </View>
      ) : (
        <View style={{ paddingTop: 6 }}>
          <AppText style={[ft('medium', 13.5, 19), { color: theme.muted }]}>
            No se pudo cargar la marea del mes.
          </AppText>
          <InsetButton
            title="Reintentar"
            icon="refresh-outline"
            tone="coral"
            onPress={onRetry}
            style={{ marginTop: 10, alignSelf: 'flex-start' }}
          />
        </View>
      )}
    </Panel>
  );
}

function BudgetContent({
  budget,
  onAdjustGoal,
}: {
  budget: NonNullable<ReturnType<typeof computeMonthBudget>>;
  onAdjustGoal: () => void;
}) {
  const theme = useTheme();
  const pct = budget.pct;
  const pctLabel = `${fmtDec(pct * 100, 1)} %`;
  const overGoal = pct > 1;
  const fillPct = clamp(pct, 0, 1);
  const tubeColors: [string, string] = overGoal
    ? ['#F6C56A', theme.coral]
    : [theme.teal, theme.aqua];

  let paceIcon: IconName = 'remove';
  let paceColor = theme.muted;
  let paceText = 'Vas al ritmo del mes';
  if (pct > 1) {
    paceIcon = 'trending-up';
    paceColor = theme.coral;
    paceText = `Objetivo superado en ${fmtTokens(budget.mtd - budget.goal)} tokens`;
  } else if (budget.pacePct > 0.02) {
    paceIcon = 'trending-up';
    paceColor = theme.coral;
    paceText = `Vas un ${fmtDec(Math.abs(budget.pacePct) * 100, 1)} % por encima del ritmo`;
  } else if (budget.pacePct < -0.02) {
    paceIcon = 'trending-down';
    paceColor = theme.aqua;
    paceText = `Vas un ${fmtDec(Math.abs(budget.pacePct) * 100, 1)} % por debajo del ritmo`;
  }

  const remainingPct =
    budget.goal > 0
      ? Math.max(((budget.goal - budget.mtd) / budget.goal) * 100, 0)
      : 0;
  const projectionCaption = `Proyección a fin de mes: ${fmtTokens(
    budget.projection,
  )} tokens · día ${budget.dayOfMonth} de ${budget.daysInMonth}.`;
  const detail =
    pct <= 1
      ? `Te queda un margen del ${fmtDec(remainingPct, 1)} %. ${projectionCaption}`
      : projectionCaption;

  const ariaLabel = `Marea del mes: ${pctLabel} del objetivo, ${fmtTokens(
    budget.mtd,
  )} tokens de ${fmtTokens(budget.goal)}`;
  const nowProgress = Math.round(clamp(pct * 100, 0, 100));

  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 10,
          marginTop: 6,
        }}
      >
        <AppText
          style={[
            ft('heavy', 34, 38),
            { color: overGoal ? theme.coral : theme.ink, letterSpacing: -0.6 },
          ]}
          numberOfLines={1}
        >
          {pctLabel}
        </AppText>
        <AppText
          style={[
            ft('medium', 12.5, 17),
            {
              color: theme.muted,
              textAlign: 'right',
              flexShrink: 1,
              marginBottom: 4,
            },
          ]}
          numberOfLines={2}
        >
          {`${fmtTokens(budget.mtd)} de ${fmtTokens(budget.goal)} tokens`}
        </AppText>
      </View>

      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={ariaLabel}
        accessibilityValue={{ min: 0, max: 100, now: nowProgress }}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={nowProgress}
        aria-valuetext={`${pctLabel} del objetivo · ${fmtTokens(budget.mtd)} de ${fmtTokens(budget.goal)} tokens`}
        style={{
          marginTop: 12,
          height: 48,
          borderRadius: 999,
          overflow: 'hidden',
          backgroundColor: theme.track,
          borderWidth: 1,
          borderColor: theme.line,
        }}
      >
        {fillPct > 0 ? (
          <View
            style={{
              width: pctWidth(fillPct),
              height: '100%',
              borderRadius: 999,
              overflow: 'hidden',
            }}
          >
            <LinearGradient
              colors={tubeColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1 }}
            />
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 5,
                left: 16,
                right: 16,
                height: 2,
                borderRadius: 1,
                backgroundColor: 'rgba(255,255,255,0.28)',
              }}
            />
          </View>
        ) : null}
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          marginTop: 10,
        }}
      >
        <Ionicons name={paceIcon} size={15} color={paceColor} />
        <AppText
          style={[ft('semibold', 13.5, 19), { color: paceColor, flexShrink: 1 }]}
        >
          {paceText}
        </AppText>
      </View>

      <AppText
        style={[
          ft('regular', 12.5, 18),
          { color: theme.muted, marginTop: 5 },
        ]}
      >
        {detail}
      </AppText>

      <InsetButton
        title="Ajustar objetivo"
        icon="options-outline"
        tone="coral"
        onPress={onAdjustGoal}
        style={{ marginTop: 10, alignSelf: 'flex-start' }}
      />
    </>
  );
}
