import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  DimensionValue,
  Image,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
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
import {
  FONT,
  PAGE_PADDING,
  rangeGradient,
  type IconName,
  modelOrbColors,
} from '../theme';
import { fmtSignedPercent } from '../format';
import { RANGES, type RangeKey } from '../types';
import { GlassPanel } from './Glass';

// --- Typography -------------------------------------------------------------------

export type WeightKey = keyof typeof FONT;

export function ft(weight: WeightKey, size: number, lineHeight?: number): TextStyle {
  return {
    fontFamily: FONT[weight],
    fontSize: size,
    lineHeight: lineHeight ?? Math.round(size * 1.28),
  };
}

export function AppText({
  color,
  style,
  children,
  ...rest
}: TextProps & { color?: string }) {
  const theme = useTheme();
  return (
    <Text
      {...rest}
      style={[{ color: color ?? theme.ink, ...ft('regular', 15) }, style]}
    >
      {children}
    </Text>
  );
}

export function Hairline({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: theme.line }, style]} />;
}

// --- Brand / badges ---------------------------------------------------------------

export function BrandMark({ size = 44 }: { size?: number }) {
  return (
    <Image
      source={require('../../assets/icon.png')}
      style={{ width: size, height: size, borderRadius: size * 0.24 }}
      accessibilityIgnoresInvertColors
    />
  );
}

export function DemoPill({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.demoPill,
        {
          backgroundColor: theme.panelFill,
          borderColor: theme.line,
          paddingHorizontal: compact ? 8 : 10,
          minHeight: compact ? 26 : 28,
        },
      ]}
      accessibilityLabel="Datos de ejemplo"
    >
      <View style={[styles.demoDot, { backgroundColor: theme.muted }]} />
      <AppText style={[ft('semibold', compact ? 11 : 12), { color: theme.ink }]} numberOfLines={1}>
        Datos de ejemplo
      </AppText>
    </View>
  );
}

export function PulseDot({
  color,
  active = true,
  size = 8,
}: {
  color?: string;
  active?: boolean;
  size?: number;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const dotColor = color ?? theme.coral;
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [active, progress, reduceMotion]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: active && !reduceMotion ? (1 - progress.value) * 0.45 : 0,
    transform: [{ scale: 0.9 + progress.value * 1.6 }],
  }));

  const box = size * 2.4;
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View
        style={[
          { position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: dotColor },
          haloStyle,
        ]}
      />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: active ? dotColor : theme.muted }} />
    </View>
  );
}

export function DeltaPill({
  value,
  invertGood = false,
  compact = false,
}: {
  value: number | null | undefined;
  invertGood?: boolean;
  compact?: boolean;
}) {
  const theme = useTheme();
  const valid = value !== null && value !== undefined && Number.isFinite(value);
  const positive = valid && value > 0.0005;
  const negative = valid && value < -0.0005;
  const good = invertGood ? negative : positive;
  const bad = invertGood ? positive : negative;
  const color = !valid ? theme.muted : good ? theme.aqua : bad ? theme.coral : theme.muted;
  const bg = !valid ? theme.panelFill : good ? theme.aquaSoft : bad ? theme.coralSoft : theme.panelFill;
  const icon: IconName = !valid || (!positive && !negative) ? 'remove-outline' : positive ? 'trending-up' : 'trending-down';
  return (
    <View
      style={[
        styles.deltaPill,
        {
          backgroundColor: bg,
          paddingHorizontal: compact ? 8 : 10,
          minHeight: compact ? 26 : 30,
        },
      ]}
      accessibilityLabel={`Variación ${fmtSignedPercent(value)}`}
    >
      <Ionicons name={icon} size={compact ? 12 : 14} color={color} />
      <AppText style={[ft('bold', compact ? 12 : 13), { color }]}>{fmtSignedPercent(value)}</AppText>
    </View>
  );
}

export function ModelOrb({
  modelID,
  providerID = '',
  size = 34,
}: {
  modelID: string;
  providerID?: string;
  size?: number;
}) {
  const colors = modelOrbColors(modelID, providerID);
  const inner = size * 0.34;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.22)',
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LinearGradient
        colors={[colors[0], colors[1], colors[2]]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.2, y: 0.1 }}
        end={{ x: 0.85, y: 0.95 }}
        style={{ flex: 1 }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.12,
          left: size * 0.18,
          width: inner,
          height: inner * 0.8,
          borderRadius: inner,
          backgroundColor: 'rgba(255,255,255,0.32)',
        }}
      />
    </View>
  );
}

// --- Buttons ----------------------------------------------------------------------

export function IconButton({
  name,
  label,
  onPress,
  size = 44,
  disabled = false,
  iconColor,
  testID,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  size?: number;
  disabled?: boolean;
  iconColor?: string;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
      style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.72 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
    >
      <GlassPanel
        corner={size / 2}
        elevated={false}
        interactive
        contentStyle={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name={name} size={Math.round(size * 0.44)} color={iconColor ?? theme.ink} />
      </GlassPanel>
    </Pressable>
  );
}

export function PrimaryButton({
  title,
  onPress,
  icon,
  loading = false,
  disabled = false,
  style,
  compact = false,
  testID,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const blocked = disabled || loading;
  const [from, to] = rangeGradient(theme, 'today');
  return (
    <Pressable
      onPress={onPress}
      disabled={blocked}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: blocked, busy: loading }}
      testID={testID}
      style={({ pressed }) => [
        {
          opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
          transform: [{ scale: pressed && !blocked ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      <View
        style={[
          {
            borderRadius: 999,
            overflow: 'hidden',
            minHeight: compact ? 44 : 54,
            shadowColor: theme.coral,
            shadowOpacity: theme.isDark ? 0.34 : 0.24,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 8 },
            elevation: 5,
          },
        ]}
      >
        <LinearGradient
          colors={[from, to]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            minHeight: compact ? 44 : 54,
            paddingHorizontal: compact ? 20 : 22,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {loading ? (
            <ActivityIndicator size="small" color={theme.onCoral} />
          ) : icon ? (
            <Ionicons name={icon} size={18} color={theme.onCoral} />
          ) : null}
          <AppText style={[ft('bold', compact ? 15 : 16), { color: theme.onCoral }]}>{title}</AppText>
        </LinearGradient>
      </View>
    </Pressable>
  );
}

export function GlassButton({
  title,
  onPress,
  icon,
  style,
  contentStyle,
  disabled = false,
  tint,
  testID,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  disabled?: boolean;
  tint?: string;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      testID={testID}
      style={({ pressed }) => [{ opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}
    >
      <GlassPanel
        corner={999}
        elevated={false}
        interactive
        tint={tint}
        contentStyle={[
          {
            minHeight: 50,
            paddingHorizontal: 18,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          },
          contentStyle,
        ]}
      >
        {icon ? <Ionicons name={icon} size={17} color={theme.ink} /> : null}
        <AppText style={[ft('semibold', 15), { color: theme.ink }]}>{title}</AppText>
      </GlassPanel>
    </Pressable>
  );
}

/** Inset local button for use inside an existing glass panel (no nested glass). */
export function InsetButton({
  title,
  onPress,
  icon,
  tone = 'ink',
  disabled = false,
  style,
  testID,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  tone?: 'ink' | 'coral' | 'aqua';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const color = tone === 'coral' ? theme.coral : tone === 'aqua' ? theme.aqua : theme.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled }}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: 44,
          paddingHorizontal: 14,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: theme.line,
          backgroundColor: pressed ? theme.panelFill : 'transparent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
      <AppText style={[ft('semibold', 14), { color }]} numberOfLines={1}>
        {title}
      </AppText>
    </Pressable>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      testID={testID}
      style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.8 : 1 }]}
    >
      {selected ? (
        <View
          style={{
            minHeight: 36,
            paddingHorizontal: 15,
            borderRadius: 999,
            backgroundColor: theme.coral,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
          }}
        >
          {icon ? <Ionicons name={icon} size={14} color={theme.onCoral} /> : null}
          <AppText style={[ft('semibold', 14), { color: theme.onCoral }]}>{label}</AppText>
        </View>
      ) : (
        <GlassPanel
          corner={999}
          elevated={false}
          blur={false}
          interactive
          contentStyle={{
            minHeight: 36,
            paddingHorizontal: 15,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
          }}
        >
          {icon ? <Ionicons name={icon} size={14} color={theme.ink} /> : null}
          <AppText style={[ft('semibold', 14), { color: theme.ink }]}>{label}</AppText>
        </GlassPanel>
      )}
    </Pressable>
  );
}

export function RangeChips({
  value,
  onChange,
  ranges = RANGES.map((r) => r.key),
  style,
}: {
  value: RangeKey;
  onChange: (range: RangeKey) => void;
  ranges?: RangeKey[];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[{ marginHorizontal: -PAGE_PADDING }, style]}
      contentContainerStyle={{ paddingHorizontal: PAGE_PADDING, gap: 8, alignItems: 'center' }}
    >
      {ranges.map((key) => (
        <Chip
          key={key}
          label={RANGES.find((r) => r.key === key)?.short ?? key}
          selected={value === key}
          onPress={() => onChange(key)}
          testID={`range-${key}`}
        />
      ))}
    </ScrollView>
  );
}

// --- Headers / states -------------------------------------------------------------

export function SectionTitle({
  title,
  actionTitle,
  onAction,
}: {
  title: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.sectionTitleRow}>
      <AppText style={[ft('bold', 20, 25), { color: theme.ink }]} accessibilityRole="header">
        {title}
      </AppText>
      {actionTitle && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionTitle}
          hitSlop={8}
          style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.65 : 1 }]}
        >
          <AppText style={[ft('semibold', 14), { color: theme.coral }]}>{actionTitle}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  showDemo = false,
  right,
  topInset,
}: {
  title: string;
  subtitle?: string;
  showDemo?: boolean;
  right?: React.ReactNode;
  topInset: number;
}) {
  const theme = useTheme();
  return (
    <View style={{ paddingTop: topInset + 6, paddingHorizontal: PAGE_PADDING, paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, flexWrap: 'wrap' }}>
          <AppText
            style={[ft('heavy', 34, 40), { color: theme.ink, letterSpacing: -0.8 }]}
            accessibilityRole="header"
          >
            {title}
          </AppText>
          {showDemo ? <DemoPill /> : null}
        </View>
        <View style={{ flex: 1 }} />
        {right}
      </View>
      {subtitle ? (
        <AppText style={[ft('medium', 13.5, 19), { color: theme.muted, marginTop: 2 }]}>{subtitle}</AppText>
      ) : null}
    </View>
  );
}

export function Skeleton({
  height,
  width = '100%',
  corner = 24,
  style,
}: {
  height: number;
  width?: DimensionValue;
  corner?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(opacity);
      opacity.value = 0.55;
      return;
    }
    opacity.value = withRepeat(withTiming(0.85, { duration: 950, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: corner,
          backgroundColor: theme.panelFill,
          borderWidth: 1,
          borderColor: theme.line,
          overflow: 'hidden',
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  const theme = useTheme();
  return (
    <GlassPanel contentStyle={{ padding: 20, alignItems: 'flex-start', gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="alert-circle-outline" size={22} color={theme.coral} />
        <AppText style={[ft('bold', 17), { color: theme.ink, flexShrink: 1 }]}>No se pudieron cargar los datos</AppText>
      </View>
      <AppText style={[ft('regular', 14, 20), { color: theme.muted }]}>{message}</AppText>
      <InsetButton title="Reintentar" icon="refresh-outline" onPress={onRetry} tone="coral" style={{ marginTop: 6 }} />
    </GlassPanel>
  );
}

export function FlowRibbon({
  height = 120,
  intensity = 1,
  animated = true,
  showsBead = true,
  style,
}: {
  height?: number;
  intensity?: number;
  animated?: boolean;
  showsBead?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (!animated || reduceMotion) {
      cancelAnimation(drift);
      drift.value = 0.5;
      return;
    }
    drift.value = withRepeat(withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(drift);
  }, [animated, drift, reduceMotion]);

  const driftStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (drift.value - 0.5) * 18 }],
  }));

  return (
    <View style={[{ height, width: '100%', overflow: 'hidden' }, style]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ flex: 1, width: '106%', marginLeft: '-3%' }, driftStyle]}>
        <SvgBlock theme={theme} intensity={intensity} showsBead={showsBead} />
      </Animated.View>
    </View>
  );
}

function SvgBlock({
  theme,
  intensity,
  showsBead,
}: {
  theme: ReturnType<typeof useTheme>;
  intensity: number;
  showsBead: boolean;
}) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 140" preserveAspectRatio="xMidYMid meet">
      <Defs>
        <SvgGradient id="ribbonBase" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0" stopColor={theme.teal} stopOpacity={0.0} />
          <Stop offset="0.35" stopColor={theme.teal} stopOpacity={0.36 * intensity} />
          <Stop offset="0.7" stopColor={theme.aqua} stopOpacity={0.22 * intensity} />
          <Stop offset="1" stopColor={theme.aqua} stopOpacity={0.0} />
        </SvgGradient>
        <SvgGradient id="ribbonLine" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0" stopColor={theme.teal} stopOpacity={0.15} />
          <Stop offset="0.4" stopColor={theme.aqua} stopOpacity={0.95} />
          <Stop offset="0.78" stopColor={theme.aqua} stopOpacity={0.85} />
          <Stop offset="1" stopColor={theme.teal} stopOpacity={0.1} />
        </SvgGradient>
      </Defs>
      <Path
        d="M0 82 C 55 44 108 104 170 76 S 282 38 390 72 L390 108 C 300 76 250 116 178 102 S 62 86 0 116 Z"
        fill="url(#ribbonBase)"
      />
      <Path
        d="M0 92 C 70 64 122 114 192 88 S 302 58 390 91"
        fill="none"
        stroke={theme.coral}
        strokeOpacity={0.62 * intensity}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Path
        d="M0 74 C 58 40 110 98 172 72 S 284 36 390 68"
        fill="none"
        stroke="url(#ribbonLine)"
        strokeWidth={3.2}
        strokeLinecap="round"
      />
      <Path
        d="M0 68 C 58 34 112 92 174 66 S 286 30 390 62"
        fill="none"
        stroke={theme.ink}
        strokeOpacity={0.38 * intensity}
        strokeWidth={1.1}
        strokeLinecap="round"
      />
      <Path
        d="M18 98 C 90 78 134 116 210 98 S 322 74 386 98"
        fill="none"
        stroke={theme.teal}
        strokeOpacity={0.55 * intensity}
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray="1 9"
      />
      {showsBead ? (
        <>
          <Circle cx={284} cy={54} r={13} fill={theme.coral} opacity={0.16 * intensity} />
          <Circle cx={284} cy={54} r={6.4} fill={theme.coral} />
          <Circle cx={282} cy={52} r={2.2} fill="#FFF1E8" opacity={0.7} />
          <Circle cx={300} cy={60} r={2.1} fill={theme.coral} opacity={0.5 * intensity} />
          <Circle cx={311} cy={64} r={1.4} fill={theme.coral} opacity={0.35 * intensity} />
        </>
      ) : null}
      <Circle cx={140} cy={88} r={2} fill={theme.aqua} opacity={0.55} />
    </Svg>
  );
}

export function EmptyState({
  title,
  message,
  actionTitle,
  onAction,
  ribbon = true,
  compact = false,
}: {
  title: string;
  message: string;
  actionTitle?: string;
  onAction?: () => void;
  ribbon?: boolean;
  compact?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: compact ? 18 : 26, paddingHorizontal: 16, gap: 8 }}>
      {ribbon ? <FlowRibbon height={compact ? 58 : 86} intensity={0.7} animated={false} showsBead={!compact} /> : null}
      <AppText style={[ft('bold', 17), { color: theme.ink, textAlign: 'center' }]}>{title}</AppText>
      <AppText style={[ft('regular', 14, 20), { color: theme.muted, textAlign: 'center', maxWidth: 320 }]}>
        {message}
      </AppText>
      {actionTitle && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionTitle}
          style={({ pressed }) => [
            {
              marginTop: 8,
              minHeight: 44,
              paddingHorizontal: 18,
              borderRadius: 999,
              backgroundColor: theme.coral,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.82 : 1,
            },
          ]}
        >
          <AppText style={[ft('semibold', 15), { color: theme.onCoral }]}>{actionTitle}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Standard panel wrapper used by every section: one floating glass instrument. */
export function Panel({
  children,
  style,
  contentStyle,
  corner = 28,
  tint,
}: {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  corner?: number;
  tint?: string;
}) {
  return (
    <GlassPanel style={style} contentStyle={[{ padding: 18 }, contentStyle]} corner={corner} tint={tint}>
      {children}
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  demoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  demoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  deltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
});
