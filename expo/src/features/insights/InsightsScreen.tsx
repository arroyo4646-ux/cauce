import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { useCauce } from '../../store/CauceProvider';
import { useTheme } from '../../useTheme';
import { PAGE_PADDING } from '../../theme';
import {
  EmptyState,
  ErrorPanel,
  Panel,
  RangeChips,
  ScreenHeader,
} from '../../components/Controls';
import { rangeDateCaption } from '../../format';
import { hapticLight, hapticSelection } from '../../haptics';
import { rangeLabel, type RangeKey } from '../../types';
import { InsightsBudgetPanel } from './InsightsBudget';
import { InsightsHeatmap } from './InsightsHeatmap';
import {
  ActivityPanel,
  EfficiencyPanel,
  EnteringSection,
  InsightsFooter,
  InsightsSkeleton,
  ModelsPanel,
  ProjectsPanel,
  ReadingsPanel,
  TidePanel,
  ToolsPanel,
} from './InsightsPanels';
import { computeHourlyStats } from './InsightsSupport';

export function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const {
    insightsRange,
    insightsSnapshot: snapshot,
    allSnapshot,
    loadingRanges,
    errors,
    isDemo,
    lastSyncAt,
    monthlyGoalMillions,
    refreshSeconds,
    hapticsEnabled,
    setSelectedTab,
    setInsightsRange,
    loadRange,
    refreshAll,
  } = useCauce();

  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void loadRange(insightsRange);
    void loadRange('all');
  }, [loadRange, insightsRange]);

  const stats = useMemo(
    () => (snapshot ? computeHourlyStats(snapshot) : null),
    [snapshot],
  );

  const loadingActive = loadingRanges.has(insightsRange);
  const activeError = errors[insightsRange];

  const handleRange = useCallback(
    (next: RangeKey) => {
      if (next === insightsRange) return;
      hapticSelection(hapticsEnabled);
      void setInsightsRange(next);
    },
    [hapticsEnabled, insightsRange, setInsightsRange],
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  }, [refreshAll]);

  const handleRetry = useCallback(() => {
    void loadRange(insightsRange, true);
  }, [insightsRange, loadRange]);

  const handleRetryAll = useCallback(() => {
    void loadRange('all', true);
  }, [loadRange]);

  const handleAdjustGoal = useCallback(() => {
    hapticLight(hapticsEnabled);
    setSelectedTab('settings');
  }, [hapticsEnabled, setSelectedTab]);

  const subtitle = snapshot
    ? rangeDateCaption(snapshot)
    : activeError && !loadingActive
      ? `${rangeLabel(insightsRange)} · sin datos`
      : `${rangeLabel(insightsRange)} · cargando…`;
  const showDemo = isDemo || snapshot?.source.kind === 'demo';

  const budgetPanel = (
    <InsightsBudgetPanel
      allSnapshot={allSnapshot}
      goalMillions={monthlyGoalMillions}
      loadingAll={loadingRanges.has('all')}
      allError={errors.all}
      onRetry={handleRetryAll}
      onAdjustGoal={handleAdjustGoal}
    />
  );

  const tideStats = stats ?? (snapshot ? computeHourlyStats(snapshot) : null);
  const resetKey = snapshot ? `${snapshot.range.key}-${insightsRange}` : '';

  return (
    <View style={{ flex: 1 }}>
      <View style={{ width: '100%', maxWidth: 620, alignSelf: 'center' }}>
        <ScreenHeader
          title="Análisis"
          subtitle={subtitle}
          showDemo={showDemo}
          topInset={insets.top}
        />
        <View style={{ paddingHorizontal: PAGE_PADDING, paddingBottom: 6 }}>
          <RangeChips value={insightsRange} onChange={handleRange} />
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
          {!snapshot ? (
            activeError && !loadingActive ? (
              <ErrorPanel message={activeError} onRetry={handleRetry} />
            ) : (
              <InsightsSkeleton />
            )
          ) : snapshot.summary.totalTokens === 0 ? (
            <>
              <EnteringSection reduceMotion={reduceMotion}>
                <Panel>
                  <EmptyState
                    title="Sin actividad en este periodo"
                    message="Prueba con otro rango o vuelve cuando OpenCode registre consumo."
                    ribbon
                  />
                </Panel>
              </EnteringSection>
              <EnteringSection reduceMotion={reduceMotion} delay={40}>
                {budgetPanel}
              </EnteringSection>
              <InsightsFooter
                snapshot={snapshot}
                isDemo={isDemo}
                lastSyncAt={lastSyncAt}
                refreshSeconds={refreshSeconds}
              />
            </>
          ) : tideStats ? (
            <>
              <EnteringSection reduceMotion={reduceMotion}>
                <TidePanel
                  snapshot={snapshot}
                  stats={tideStats}
                  resetKey={resetKey}
                  hapticsEnabled={hapticsEnabled}
                  reduceMotion={reduceMotion}
                />
              </EnteringSection>

              {snapshot.insights.length > 0 ? (
                <EnteringSection reduceMotion={reduceMotion} delay={30}>
                  <ReadingsPanel insights={snapshot.insights} />
                </EnteringSection>
              ) : null}

              <InsightsHeatmap
                snapshot={snapshot}
                hapticsEnabled={hapticsEnabled}
                reduceMotion={reduceMotion}
              />

              <EnteringSection reduceMotion={reduceMotion} delay={60}>
                <EfficiencyPanel snapshot={snapshot} />
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={80}>
                <ActivityPanel snapshot={snapshot} />
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={100}>
                {budgetPanel}
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={120}>
                <ModelsPanel snapshot={snapshot} />
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={140}>
                <ToolsPanel snapshot={snapshot} />
              </EnteringSection>

              <EnteringSection reduceMotion={reduceMotion} delay={160}>
                <ProjectsPanel snapshot={snapshot} />
              </EnteringSection>

              <InsightsFooter
                snapshot={snapshot}
                isDemo={isDemo}
                lastSyncAt={lastSyncAt}
                refreshSeconds={refreshSeconds}
              />
            </>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
