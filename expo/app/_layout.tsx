import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CauceProvider } from '../src/store/CauceProvider';
import { useTheme } from '../src/useTheme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const FONTS = {
  'Figtree-Regular': require('../assets/fonts/Figtree-400.ttf'),
  'Figtree-Medium': require('../assets/fonts/Figtree-500.ttf'),
  'Figtree-SemiBold': require('../assets/fonts/Figtree-600.ttf'),
  'Figtree-Bold': require('../assets/fonts/Figtree-700.ttf'),
  'Figtree-ExtraBold': require('../assets/fonts/Figtree-800.ttf'),
  'Figtree-Black': require('../assets/fonts/Figtree-900.ttf'),
};

function RootNavigator() {
  const theme = useTheme();
  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bgTop },
          animation: 'slide_from_right',
          animationDuration: 280,
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="session/[id]" options={{ animation: 'fade_from_bottom', animationDuration: 260 }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts(FONTS);

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <CauceProvider>
          <RootNavigator />
        </CauceProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
