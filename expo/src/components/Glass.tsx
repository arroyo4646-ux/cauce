import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassContainer, GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useTheme } from '../useTheme';
import { shadowSoft } from '../theme';

export const LIQUID_GLASS: boolean = (() => {
  if (Platform.OS !== 'ios') return false;
  try {
    return isLiquidGlassAvailable();
  } catch {
    return false;
  }
})();

export interface GlassPanelProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  corner?: number;
  tint?: string;
  interactive?: boolean;
  elevated?: boolean;
  blur?: boolean;
  /** Solid fallback behind overlay sheets so text from the screen underneath never bleeds through. */
  opaqueFallback?: boolean;
  testID?: string;
}

/**
 * Cross-platform glass surface.
 * - iOS 26+: real Liquid Glass (`GlassView`).
 * - Android / older iOS / web: native blur + translucent fill + specular hairline.
 */
export function GlassPanel({
  children,
  style,
  contentStyle,
  corner = 28,
  tint,
  interactive = false,
  elevated = true,
  blur = true,
  opaqueFallback = false,
  testID,
}: GlassPanelProps) {
  const theme = useTheme();
  const rounded: ViewStyle = { borderRadius: corner };
  const shadowStyle: ViewStyle | null = elevated
    ? {
        ...shadowSoft,
        shadowColor: theme.shadow,
        shadowOpacity: theme.isDark ? 0.28 : 0.14,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 12 },
        elevation: 9,
      }
    : null;

  if (LIQUID_GLASS) {
    return (
      <View style={[shadowStyle, rounded, style]} testID={testID}>
        <GlassView
          glassEffectStyle="regular"
          tintColor={tint}
          isInteractive={interactive}
          colorScheme={theme.isDark ? 'dark' : 'light'}
          style={[
            {
              borderRadius: corner,
              overflow: 'hidden',
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: theme.glassBorder,
            },
            contentStyle,
          ]}
        >
          {children}
        </GlassView>
      </View>
    );
  }

  // expo-blur on Android requires a BlurTargetView behind each BlurView; without one it
  // falls back to no blur. Android uses the translucent fill + sheen instead; iOS uses
  // native blur before iOS 26 and real Liquid Glass on iOS 26+.
  const useBlur = blur && Platform.OS === 'ios';
  return (
    <View
      style={[
        shadowStyle,
        rounded,
        {
          backgroundColor: opaqueFallback
            ? theme.isDark
              ? 'rgba(6,31,39,0.985)'
              : 'rgba(248,252,250,0.985)'
            : theme.glassFallback,
          borderWidth: 1,
          borderColor: theme.glassBorder,
        },
        style,
      ]}
      testID={testID}
    >
      <View style={[{ borderRadius: corner, overflow: 'hidden' }, contentStyle]}>
        {useBlur ? (
          <BlurView
            pointerEvents="none"
            tint={theme.isDark ? 'dark' : 'light'}
            intensity={theme.isDark ? 34 : 46}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: tint ?? theme.glassTint,
              opacity: theme.isDark ? 0.85 : 0.75,
            },
          ]}
        />
        <View pointerEvents="none" style={[styles.sheen, { backgroundColor: theme.glassSheen }]} />
        {children}
      </View>
    </View>
  );
}

/** Groups nearby glass chips on iOS 26 so Liquid Glass can morph between them. */
export function GlassGroup({
  children,
  spacing = 8,
  style,
}: {
  children: React.ReactNode;
  spacing?: number;
  style?: StyleProp<ViewStyle>;
}) {
  if (LIQUID_GLASS) {
    return (
      <GlassContainer spacing={spacing} style={style}>
        {children}
      </GlassContainer>
    );
  }
  return <View style={style}>{children}</View>;
}

const styles = StyleSheet.create({
  sheen: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: StyleSheet.hairlineWidth + 0.5,
    opacity: 0.75,
  },
});
