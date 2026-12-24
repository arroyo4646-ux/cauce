import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { ErrorPanel, IconButton, ScreenHeader } from '../../components/Controls';
import { GlassPanel } from '../../components/Glass';
import { fmtDateCaption, fmtRelative } from '../../format';
import { hapticLight, hapticSelection } from '../../haptics';
import { useCauce } from '../../store/CauceProvider';
import { PAGE_PADDING } from '../../theme';
import { useTheme } from '../../useTheme';
import {
  CaucePanel,
  CurrentsPanel,
  HomeFooter,
  HomeSkeleton,
  NowPanel,
  OfflineStrip,
  RecentSessions,
  VitalsSection,
} from './HomePanels';

const MIN_REFRESH_MS = 420;

function HeaderRefresh({ busy, onPress }: { busy: boolean; onPress: () => void }) {
  const theme = useTheme();
  if (busy) {
    return (
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel="Actualizando datos"
        accessibilityState={{ busy: true, disabled: true }}
      >
        <GlassPanel
          corner={22}
          elevated={false}
          contentStyle={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <ActivityIndicator size="small" color={theme.coral} />
        </GlassPanel>
      </View>
    );
  }
  return <IconButton name="refresh" label="Actualizar" onPress={onPress} testID="home-refresh" />;
}

export function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const {
    todaySnapshot: snapshot,
    loadingRanges,
    errors,
    isDemo,
    connectionStatus,
    refreshAll,
    loadRange,
    lastSyncAt,
    refreshSeconds,
    setSelectedTab,
    hapticsEnabled,
  } = useCauce();

  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void loadRange('today');
  }, [loadRange]);

  const onRefresh = useCallback(async () => {
    hapticLight(hapticsEnabled);
    setRefreshing(true);
    try {
      await Promise.all([
        refreshAll(),
        new Promise<void>((resolve) => {
          setTimeout(resolve, MIN_REFRESH_MS);
        }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [hapticsEnabled, refreshAll]);

  const handleRefreshPress = useCallback(() => {
    void onRefresh();
  }, [onRefresh]);

  const handleRetry = useCallback(() => {
    hapticLight(hapticsEnabled);
    void loadRange('today', true);
  }, [hapticsEnabled, loadRange]);

  const handleOpenSession = useCallback(
    (id: string) => {
      router.push(`/session/${id}`);
    },
    [router],
  );

  const handleSeeAll = useCallback(() => {
    hapticSelection(hapticsEnabled);
    setSelectedTab('sessions');
  }, [hapticsEnabled, setSelectedTab]);

  const todayLoading = loadingRanges.has('today');
  const busy = refreshing || todayLoading;
  const errorMessage = errors.today;
  const bottomPadding = insets.bottom + 112;

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={handleRefreshPress}
      tintColor={theme.coral}
      colors={[theme.coral]}
      progressBackgroundColor={theme.isDark ? '#0A303A' : '#FFFFFF'}
    />
  );

  if (!snapshot) {
    const showError = !todayLoading && Boolean(errorMessage);
    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        <View style={{ maxWidth: 620, width: '100%', alignSelf: 'center' }}>
          <ScreenHeader
            title="Ahora"
            subtitle={showError ? 'Sin datos disponibles' : 'Cargando tu marea…'}
            topInset={insets.top}
            right={<HeaderRefresh busy={busy} onPress={handleRefreshPress} />}
          />
          {showError && errorMessage ? (
            <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 6 }}>
              <ErrorPanel message={errorMessage} onRetry={handleRetry} />
            </View>
          ) : (
            <HomeSkeleton />
          )}
        </View>
      </ScrollView>
    );
  }

  const tz = snapshot.range.timezone;
  const demoData = isDemo || snapshot.source.kind === 'demo';
  const offline = !isDemo && connectionStatus.kind === 'offline';
  const offlineStripText = `Sin conexión · últimos datos de ${fmtRelative(
    lastSyncAt ?? snapshot.generatedAt,
    new Date().getTime(),
    tz,
  )}`;

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: bottomPadding }}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
    >
      <View style={{ maxWidth: 620, width: '100%', alignSelf: 'center' }}>
        <ScreenHeader
          title="Ahora"
          subtitle={fmtDateCaption(snapshot.generatedAt, tz)}
          showDemo={demoData}
          topInset={insets.top}
          right={<HeaderRefresh busy={busy} onPress={handleRefreshPress} />}
        />
        <View style={{ paddingHorizontal: PAGE_PADDING }}>
          {offline ? <OfflineStrip text={offlineStripText} /> : null}

          <CaucePanel snapshot={snapshot} hapticsEnabled={hapticsEnabled} reduceMotion={reduceMotion} />

          <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(420).delay(60)}>
            <VitalsSection snapshot={snapshot} />
            <NowPanel
              snapshot={snapshot}
              isDemo={isDemo}
              offline={offline}
              hapticsEnabled={hapticsEnabled}
              onOpenSession={handleOpenSession}
            />
            <CurrentsPanel snapshot={snapshot} />
            <RecentSessions
              snapshot={snapshot}
              offline={offline}
              hapticsEnabled={hapticsEnabled}
              onOpenSession={handleOpenSession}
              onSeeAll={handleSeeAll}
            />
            <HomeFooter
              snapshot={snapshot}
              isDemo={isDemo}
              lastSyncAt={lastSyncAt}
              refreshSeconds={refreshSeconds}
            />
          </Animated.View>
        </View>
      </View>
    </ScrollView>
  );
}
