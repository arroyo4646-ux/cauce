import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useCauce } from '../src/store/CauceProvider';
import { useTheme } from '../src/useTheme';
import { OceanBackground } from '../src/components/Background';
import { OnboardingScreen } from '../src/features/onboarding/OnboardingScreen';
import { MainShell } from '../src/components/MainShell';

export default function IndexScreen() {
  const { hydrated, phase } = useCauce();
  const theme = useTheme();

  if (!hydrated) {
    return (
      <View style={[styles.root, { backgroundColor: theme.bgTop }]}>
        <OceanBackground />
      </View>
    );
  }
  if (phase === 'onboarding') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bgTop }]}>
        <OceanBackground />
        <OnboardingScreen />
      </View>
    );
  }
  return <MainShell />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
