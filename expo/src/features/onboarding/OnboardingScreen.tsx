import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../useTheme';
import { useCauce } from '../../store/CauceProvider';
import {
  AppText,
  BrandMark,
  FlowRibbon,
  ft,
  GlassButton,
  PrimaryButton,
} from '../../components/Controls';
import { hapticLight } from '../../haptics';
import { ConnectionSheet } from './ConnectionSheet';

export function OnboardingScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { enterDemo, hapticsEnabled } = useCauce();
  const [showConnect, setShowConnect] = useState(false);
  const [enteringDemo, setEnteringDemo] = useState(false);
  const appear = useSharedValue(0);

  useEffect(() => {
    appear.value = reduceMotion ? 1 : withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) });
  }, [appear, reduceMotion]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity: appear.value,
    transform: [{ translateY: (1 - appear.value) * 12 }],
  }));

  const onExplore = async () => {
    if (enteringDemo) return;
    setEnteringDemo(true);
    hapticLight(hapticsEnabled);
    try {
      await enterDemo();
    } finally {
      setEnteringDemo(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 10, paddingBottom: Math.max(insets.bottom, 16) + 14 },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Animated.View style={[{ width: '100%', maxWidth: 520, alignSelf: 'center', flexGrow: 1 }, contentStyle]}>
          <View style={styles.brandRow} accessibilityRole="header" accessibilityLabel="Cauce">
            <BrandMark size={42} />
            <View>
              <AppText style={[ft('heavy', 30, 34), { color: theme.ink, letterSpacing: -0.5 }]}>Cauce</AppText>
              <AppText style={[ft('medium', 11.5), { color: theme.muted, letterSpacing: 0.1 }]}>
                Monitor de OpenCode
              </AppText>
            </View>
          </View>

          <View style={{ flex: 1, minHeight: 18 }} />

          <View style={styles.hero}>
            <FlowRibbon height={146} intensity={0.98} animated showsBead />
            <AppText
              style={[ft('heavy', 40, 43), styles.headline, { color: theme.ink }]}
              accessibilityRole="header"
            >
              Mira correr{'\n'}tu OpenCode<AppText style={[ft('heavy', 40, 43), { color: theme.coral }]}>.</AppText>
            </AppText>
            <AppText style={[ft('regular', 16, 23), styles.lede, { color: theme.muted }]}>
              Un observatorio en vivo de cada token, caché y sesión. Directo desde tu base de datos local, sin salir de tu red.
            </AppText>
          </View>

          <View style={{ flex: 1, minHeight: 24 }} />

          <View style={styles.actions}>
            <PrimaryButton
              title="Conectar mi OpenCode"
              icon="link-outline"
              onPress={() => {
                hapticLight(hapticsEnabled);
                setShowConnect(true);
              }}
              testID="onboarding-connect"
            />
            <GlassButton
              title={enteringDemo ? 'Cargando ejemplo…' : 'Explorar con datos de ejemplo'}
              icon="play-outline"
              onPress={() => void onExplore()}
              disabled={enteringDemo}
              testID="onboarding-explore"
            />
            <View style={styles.privacyRow}>
              <Ionicons name="lock-closed-outline" size={14} color={theme.muted} />
              <AppText style={[ft('medium', 13), { color: theme.muted }]}>
                Tus datos nunca salen de tu red.
              </AppText>
            </View>
          </View>
        </Animated.View>
      </ScrollView>

      <ConnectionSheet visible={showConnect} mode="onboarding" onClose={() => setShowConnect(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  hero: {
    alignItems: 'center',
  },
  headline: {
    textAlign: 'center',
    letterSpacing: -0.9,
    marginTop: 2,
  },
  lede: {
    textAlign: 'center',
    maxWidth: 344,
    marginTop: 14,
  },
  actions: {
    gap: 11,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
});
