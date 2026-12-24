import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../useTheme';

const CONTOURS = [
  'M-40 140 C 80 70 190 170 290 118 S 480 40 620 138',
  'M-40 206 C 90 132 210 240 320 184 S 510 108 640 202',
  'M-40 274 C 100 200 230 308 350 252 S 540 176 660 270',
  'M-40 750 C 80 690 190 790 310 734 S 500 656 660 756',
  'M-40 818 C 100 754 220 856 346 802 S 530 726 680 820',
  'M-40 892 C 120 828 250 930 380 876 S 570 800 700 894',
];

/** Decorative ocean backdrop: gradient, soft currents, drifting bathymetric contours. */
export function OceanBackground() {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(drift);
      drift.value = 0;
      return;
    }
    drift.value = withRepeat(
      withTiming(1, { duration: 18000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(drift);
  }, [drift, reduceMotion]);

  const driftA = useAnimatedStyle(() => ({
    transform: [{ translateX: (drift.value - 0.5) * 22 }, { translateY: (drift.value - 0.5) * 10 }],
  }));
  const driftB = useAnimatedStyle(() => ({
    transform: [{ translateX: (0.5 - drift.value) * 18 }, { translateY: (drift.value - 0.5) * -8 }],
  }));

  const coolOpacity = theme.isDark ? 0.44 : 0.62;
  const warmOpacity = theme.isDark ? 0.32 : 0.44;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.bgTop, overflow: 'hidden' }]}>
      <LinearGradient
        colors={[theme.bgTop, theme.bgMid, theme.bgBottom]}
        locations={[0, 0.56, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="cauceCool" cx="110" cy="190" r="270" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={theme.aqua} stopOpacity={coolOpacity} />
            <Stop offset="0.55" stopColor={theme.bgGlow} stopOpacity={coolOpacity * 0.55} />
            <Stop offset="1" stopColor={theme.bgGlow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="cauceWarm" cx="340" cy="620" r="240" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={theme.coral} stopOpacity={warmOpacity} />
            <Stop offset="0.55" stopColor={theme.coral} stopOpacity={warmOpacity * 0.3} />
            <Stop offset="1" stopColor={theme.coral} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="cauceDeep" cx="200" cy="900" r="360" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={theme.teal} stopOpacity={theme.isDark ? 0.38 : 0.22} />
            <Stop offset="1" stopColor={theme.teal} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="110" cy="190" rx="270" ry="330" fill="url(#cauceCool)" />
        <Ellipse cx="340" cy="620" rx="240" ry="280" fill="url(#cauceWarm)" />
        <Ellipse cx="200" cy="900" rx="360" ry="300" fill="url(#cauceDeep)" />
      </Svg>

      <Animated.View style={[StyleSheet.absoluteFill, driftA]}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <G fill="none" stroke={theme.aqua} strokeOpacity={theme.isDark ? 0.14 : 0.2} strokeWidth={1.1}>
            {CONTOURS.slice(0, 3).map((d, i) => (
              <Path key={`a-${i}`} d={d} />
            ))}
          </G>
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, driftB]}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <G fill="none" stroke={theme.coral} strokeOpacity={theme.isDark ? 0.11 : 0.16} strokeWidth={1.1}>
            {CONTOURS.slice(3).map((d, i) => (
              <Path key={`b-${i}`} d={d} />
            ))}
          </G>
        </Svg>
      </Animated.View>
      <LinearGradient
        colors={[
          theme.isDark ? 'rgba(3,18,23,0.24)' : 'rgba(247,251,247,0.14)',
          'rgba(0,0,0,0)',
          theme.isDark ? 'rgba(2,13,17,0.42)' : 'rgba(232,241,234,0.32)',
        ]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
