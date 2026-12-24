import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TextStyle,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCauce } from '../../store/CauceProvider';
import { useTheme } from '../../useTheme';
import { PAGE_PADDING } from '../../theme';
import { hapticLight, hapticSelection } from '../../haptics';
import {
  AppText,
  Chip,
  EmptyState,
  ErrorPanel,
  ft,
  Hairline,
  Panel,
  ScreenHeader,
  Skeleton,
} from '../../components/Controls';
import { GlassPanel } from '../../components/Glass';
import { SessionRow } from './SessionRow';
import {
  buildModelChips,
  filterSessions,
  groupSessionsByDay,
  offlineStripText,
  queryTokens,
  SCOPE_OPTIONS,
  sessionsSubtitle,
  type SessionScope,
} from './sessionsSupport';

/** Strip the browser focus ring from the search field; focus is shown on the row border. */
const WEB_INPUT_RESET: TextStyle | null =
  Platform.OS === 'web' ? ({ outlineStyle: 'none', borderWidth: 0 } as unknown as TextStyle) : null;

const SKELETON_GROUPS: readonly number[] = [3, 3, 2];

export function SessionsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    sessionsSnapshot: snapshot,
    loadingRanges,
    errors,
    isDemo,
    connectionStatus,
    lastSyncAt,
    searchQuery,
    setSearchQuery,
    refreshAll,
    loadRange,
    hapticsEnabled,
  } = useCauce();

  const [scope, setScope] = useState<SessionScope>('all');
  const [modelFilter, setModelFilter] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    void loadRange('all');
  }, [loadRange]);

  const loading = loadingRanges.has('all');
  const rangeError = errors.all;
  const subtitle = sessionsSubtitle(snapshot, loading, 'all', rangeError);
  const showDemo = isDemo || snapshot?.source.kind === 'demo';

  const tokens = useMemo(() => queryTokens(searchQuery), [searchQuery]);
  const filtered = useMemo(() => {
    if (!snapshot) return [];
    return filterSessions(snapshot.sessions ?? [], tokens, scope, modelFilter);
  }, [snapshot, tokens, scope, modelFilter]);
  const groups = useMemo(() => (snapshot ? groupSessionsByDay(filtered, snapshot) : []), [filtered, snapshot]);
  const modelChips = useMemo(() => buildModelChips(snapshot, modelFilter), [snapshot, modelFilter]);

  const activeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of snapshot?.active ?? []) ids.add(item.id);
    return ids;
  }, [snapshot]);
  // Live "en curso" row dots are only trustworthy while connected; demo data always shows them.
  const liveActive = isDemo || connectionStatus.kind !== 'offline';

  const clearSearch = useCallback(() => {
    hapticSelection(hapticsEnabled);
    setSearchQuery('');
  }, [hapticsEnabled, setSearchQuery]);

  const resetFilters = useCallback(() => {
    hapticSelection(hapticsEnabled);
    setSearchQuery('');
    setScope('all');
    setModelFilter(null);
  }, [hapticsEnabled, setSearchQuery]);

  const handleScope = useCallback(
    (next: SessionScope) => {
      if (next === scope) return;
      hapticSelection(hapticsEnabled);
      setScope(next);
    },
    [hapticsEnabled, scope],
  );

  const handleModel = useCallback(
    (modelId: string) => {
      hapticSelection(hapticsEnabled);
      setModelFilter((prev) => (prev === modelId ? null : modelId));
    },
    [hapticsEnabled],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } catch {
      // The provider reports failures through `errors`; never leave the spinner stuck.
    } finally {
      setRefreshing(false);
    }
  }, [refreshAll]);

  const openSession = useCallback(
    (sessionId: string) => {
      hapticLight(hapticsEnabled);
      router.push(`/session/${sessionId}`);
    },
    [hapticsEnabled, router],
  );

  const retry = useCallback(() => {
    void loadRange('all', true);
  }, [loadRange]);

  const newest = lastSyncAt;
  const offline = !!snapshot && !isDemo && connectionStatus.kind === 'offline';
  const showError = !snapshot && !loading && !!rangeError;
  const snapshotEmpty = !!snapshot && (snapshot.sessions ?? []).length === 0;
  const hasFilters = tokens.length > 0 || scope !== 'all' || modelFilter !== null;

  return (
    <View style={styles.root}>
      {/* Fixed top: header + search + chips stay visible while the list scrolls. */}
      <View style={[styles.topWrap, { borderBottomColor: theme.line }]}>
        <ScreenHeader
          title="Sesiones"
          subtitle={subtitle}
          showDemo={showDemo}
          topInset={insets.top}
        />

        <View
          style={[
            styles.searchRow,
            { backgroundColor: theme.inputFill, borderColor: focused ? theme.coral : theme.line },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={theme.muted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Título, modelo o proyecto"
            placeholderTextColor={theme.faint}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="search"
            clearButtonMode="never"
            selectionColor={theme.coral}
            accessibilityLabel="Buscar sesiones"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[ft('medium', 15.5, 20), styles.searchInput, { color: theme.ink }, WEB_INPUT_RESET]}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={clearSearch}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda"
              style={({ pressed }) => [styles.searchClear, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="close-circle" size={18} color={theme.muted} />
            </Pressable>
          ) : null}
        </View>

        {snapshot ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.chipsScroll}
            contentContainerStyle={styles.chipsContent}
            accessibilityLabel="Filtros de sesiones"
          >
            {SCOPE_OPTIONS.map((option) => (
              <Chip
                key={option.key}
                label={option.label}
                selected={scope === option.key}
                onPress={() => handleScope(option.key)}
                testID={`sessions-scope-${option.key}`}
              />
            ))}
            <View
              style={styles.chipsSeparator}
              accessibilityElementsHidden
              importantForAccessibility="no"
              pointerEvents="none"
            >
              <View style={{ width: 1, height: 24, backgroundColor: theme.line }} />
            </View>
            {modelChips.map((model) => (
              <Chip
                key={model.id}
                label={model.label}
                selected={modelFilter === model.id}
                icon={modelFilter === model.id ? 'checkmark' : undefined}
                onPress={() => handleModel(model.id)}
                testID={`sessions-model-${model.id}`}
              />
            ))}
          </ScrollView>
        ) : (
          <View style={styles.chipsSkeleton} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Skeleton height={36} width={82} corner={999} />
            <Skeleton height={36} width={116} corner={999} />
            <Skeleton height={36} width={110} corner={999} />
            <Skeleton height={36} width={92} corner={999} />
          </View>
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 112 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void onRefresh();
            }}
            tintColor={theme.coral}
            colors={[theme.coral]}
            progressBackgroundColor={theme.glassFallback}
          />
        }
      >
        {showError ? (
          <View style={styles.stateTop}>
            <ErrorPanel message={rangeError ?? 'No se pudieron cargar las sesiones.'} onRetry={retry} />
          </View>
        ) : !snapshot ? (
          <ListSkeleton />
        ) : (
          <>
            {offline ? (
              <View style={[styles.offlineStrip, { backgroundColor: theme.coralSoft }]}>
                <View style={[styles.offlineDot, { backgroundColor: theme.coral }]} />
                <AppText style={[ft('semibold', 12.5, 17), { color: theme.coral, flex: 1 }]}>
                  {offlineStripText(newest ?? null, snapshot, new Date().getTime())}
                </AppText>
              </View>
            ) : null}

            {filtered.length === 0 ? (
              <Panel corner={26} contentStyle={{ paddingVertical: 8, paddingHorizontal: 12 }}>
                {snapshotEmpty && !hasFilters ? (
                  <EmptyState
                    title="Sin sesiones todavía"
                    message="Cuando OpenCode registre actividad aparecerá aquí."
                  />
                ) : (
                  <EmptyState
                    title="Ninguna sesión coincide"
                    message="Prueba con otro término o quita algún filtro."
                    actionTitle="Limpiar filtros"
                    onAction={resetFilters}
                  />
                )}
              </Panel>
            ) : (
              <>
                {groups.map((group) => (
                  <View key={group.key}>
                    <View style={styles.groupHead}>
                      <AppText style={[ft('bold', 17.5, 23), { color: theme.ink }]} accessibilityRole="header">
                        {group.label}
                      </AppText>
                      <AppText style={[ft('medium', 12.5, 17), { color: theme.muted }]}>
                        {`${group.items.length} ${group.items.length === 1 ? 'sesión' : 'sesiones'}`}
                      </AppText>
                    </View>
                    <GlassPanel corner={26} contentStyle={{ paddingHorizontal: 16 }}>
                      {group.items.map((session, index) => (
                        <React.Fragment key={session.id}>
                          {index > 0 ? <Hairline style={{ marginLeft: 45 }} /> : null}
                          <SessionRow
                            session={session}
                            active={liveActive && activeIds.has(session.id)}
                            tz={snapshot.range.timezone || 'UTC'}
                            onOpen={openSession}
                          />
                        </React.Fragment>
                      ))}
                    </GlassPanel>
                  </View>
                ))}
                <AppText style={[ft('medium', 12, 17), styles.foot, { color: theme.muted }]}>
                  {isDemo
                    ? 'Datos de ejemplo · todas las sesiones del periodo'
                    : 'En vivo · todas las sesiones del bridge'}
                </AppText>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function ListSkeleton() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SKELETON_GROUPS.map((rows, groupIndex) => (
        <View key={groupIndex}>
          <View style={styles.skeletonGroupHead}>
            <Skeleton height={20} width={groupIndex === 0 ? 58 : groupIndex === 1 ? 52 : 98} corner={8} />
            <Skeleton height={13} width={74} corner={7} />
          </View>
          <GlassPanel corner={26} elevated={false} blur={false} contentStyle={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <React.Fragment key={rowIndex}>
                {rowIndex > 0 ? <Hairline style={{ marginLeft: 45 }} /> : null}
                <View style={styles.skeletonRow}>
                  <Skeleton height={34} width={34} corner={17} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Skeleton height={14} width="82%" corner={7} />
                    <Skeleton height={11} width="56%" corner={6} />
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Skeleton height={14} width={46} corner={7} />
                    <Skeleton height={10} width={56} corner={5} />
                  </View>
                </View>
              </React.Fragment>
            ))}
          </GlassPanel>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topWrap: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    marginHorizontal: PAGE_PADDING,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 16,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    height: 44,
  },
  searchClear: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsScroll: { flexGrow: 0 },
  chipsContent: {
    paddingHorizontal: PAGE_PADDING,
    paddingVertical: 6,
    gap: 8,
    alignItems: 'center',
  },
  chipsSeparator: {
    alignSelf: 'center',
    justifyContent: 'center',
    marginHorizontal: 2,
    height: 24,
  },
  chipsSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: PAGE_PADDING,
    paddingVertical: 6,
    minHeight: 56,
    overflow: 'hidden',
  },
  scroll: { flex: 1 },
  listContent: {
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 4,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
  },
  stateTop: { paddingTop: 6 },
  offlineStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 16,
    marginTop: 8,
    marginBottom: 4,
  },
  offlineDot: { width: 7, height: 7, borderRadius: 3.5 },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 8,
    gap: 10,
  },
  foot: {
    textAlign: 'center',
    marginTop: 14,
    paddingHorizontal: 8,
  },
  skeletonGroupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 8,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 66,
    paddingVertical: 10,
  },
});
