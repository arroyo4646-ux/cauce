import React, { useCallback } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCauce } from '../store/CauceProvider';
import { useTheme } from '../useTheme';
import { OceanBackground } from './Background';
import { GlassTabBar } from './TabBar';
import { HomeScreen } from '../features/home/HomeScreen';
import { SessionsScreen } from '../features/sessions/SessionsScreen';
import { InsightsScreen } from '../features/insights/InsightsScreen';
import { SystemScreen } from '../features/system/SystemScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { hapticSelection } from '../haptics';

export const TAB_BAR_SPACE = 96;

export function MainShell() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { selectedTab, setSelectedTab, hapticsEnabled } = useCauce();

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (selectedTab !== 'home') {
          setSelectedTab('home');
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [selectedTab, setSelectedTab]),
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.bgTop }]}>
      <OceanBackground />
      <View style={styles.screen}>
        {selectedTab === 'home' ? <HomeScreen /> : null}
        {selectedTab === 'sessions' ? <SessionsScreen /> : null}
        {selectedTab === 'insights' ? <InsightsScreen /> : null}
        {selectedTab === 'system' ? <SystemScreen /> : null}
        {selectedTab === 'settings' ? <SettingsScreen /> : null}
      </View>
      <GlassTabBar
        active={selectedTab}
        bottomInset={insets.bottom}
        onChange={(tab) => {
          if (tab === selectedTab) return;
          hapticSelection(hapticsEnabled);
          setSelectedTab(tab);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1 },
});
