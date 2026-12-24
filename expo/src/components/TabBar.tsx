import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../useTheme';
import { AppText, ft } from './Controls';
import { GlassPanel } from './Glass';
import type { TabKey } from '../types';
import type { IconName } from '../theme';
import { hapticSelection } from '../haptics';
import { useCauce } from '../store/CauceProvider';

export const TAB_ITEMS: { key: TabKey; label: string; icon: IconName; activeIcon: IconName }[] = [
  { key: 'home', label: 'Ahora', icon: 'water-outline', activeIcon: 'water' },
  { key: 'sessions', label: 'Sesiones', icon: 'layers-outline', activeIcon: 'layers' },
  { key: 'insights', label: 'Análisis', icon: 'compass-outline', activeIcon: 'compass' },
  { key: 'settings', label: 'Ajustes', icon: 'options-outline', activeIcon: 'options' },
];

export function GlassTabBar({
  active,
  onChange,
  bottomInset,
}: {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  bottomInset: number;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(bottomInset, 10) + 2 }]}>
      <GlassPanel
        corner={32}
        contentStyle={styles.bar}
        style={{ width: '100%' }}
        testID="tab-bar"
      >
        {TAB_ITEMS.map((item) => {
          const selected = item.key === active;
          return (
            <Pressable
              key={item.key}
              onPress={() => onChange(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={item.label}
              testID={`tab-${item.key}`}
              style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.72 : 1 }]}
            >
              {selected ? (
                <Animated.View
                  entering={reduceMotion ? undefined : FadeIn.duration(160)}
                  style={[styles.activePill, { backgroundColor: theme.coralSoft }]}
                />
              ) : null}
              <Ionicons
                name={selected ? item.activeIcon : item.icon}
                size={22}
                color={selected ? theme.coral : theme.muted}
              />
              <AppText
                style={[ft('semibold', 11.5, 14), { color: selected ? theme.coral : theme.muted }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.25}
              >
                {item.label}
              </AppText>
            </Pressable>
          );
        })}
      </GlassPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 14,
    right: 14,
  },
  bar: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  tab: {
    flex: 1,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: 26,
  },
  activePill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    right: 4,
    borderRadius: 24,
  },
});
