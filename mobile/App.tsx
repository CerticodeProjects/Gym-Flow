import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, Image, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';

import { initMocks } from './src/api/msw';
import { hydrateApiBaseUrl } from './src/api/client';
import { RootNavigator } from './src/navigation/RootNavigator';
import { colors } from './src/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});

export default function App() {
  const [fontsLoaded] = useFonts({
    // Manrope Typography (Matching GymFlow Website Design System)
    'Manrope-Regular': require('./assets/fonts/Manrope_400Regular.ttf'),
    'Manrope-Medium': require('./assets/fonts/Manrope_500Medium.ttf'),
    'Manrope-SemiBold': require('./assets/fonts/Manrope_600SemiBold.ttf'),
    'Manrope-Bold': require('./assets/fonts/Manrope_700Bold.ttf'),
    'Manrope-ExtraBold': require('./assets/fonts/Manrope_800ExtraBold.ttf'),

    Manrope_400Regular: require('./assets/fonts/Manrope_400Regular.ttf'),
    Manrope_500Medium: require('./assets/fonts/Manrope_500Medium.ttf'),
    Manrope_600SemiBold: require('./assets/fonts/Manrope_600SemiBold.ttf'),
    Manrope_700Bold: require('./assets/fonts/Manrope_700Bold.ttf'),
    Manrope_800ExtraBold: require('./assets/fonts/Manrope_800ExtraBold.ttf'),
    Manrope: require('./assets/fonts/Manrope_400Regular.ttf'),

    // Aliases to ensure every existing component instantly renders in Manrope
    'SF-Pro-Display-Regular': require('./assets/fonts/Manrope_400Regular.ttf'),
    'SF-Pro-Display-Medium': require('./assets/fonts/Manrope_500Medium.ttf'),
    'SF-Pro-Display-Semibold': require('./assets/fonts/Manrope_600SemiBold.ttf'),
    'SF-Pro-Display-Bold': require('./assets/fonts/Manrope_700Bold.ttf'),
    'SF-Pro-Display-Black': require('./assets/fonts/Manrope_800ExtraBold.ttf'),
    'SF-Pro-Text-Regular': require('./assets/fonts/Manrope_400Regular.ttf'),
    'SF Pro Display': require('./assets/fonts/Manrope_400Regular.ttf'),
    'SF Pro Text': require('./assets/fonts/Manrope_400Regular.ttf'),

    Archivo_400Regular: require('./assets/fonts/Manrope_400Regular.ttf'),
    Archivo_500Medium: require('./assets/fonts/Manrope_500Medium.ttf'),
    Archivo_600SemiBold: require('./assets/fonts/Manrope_600SemiBold.ttf'),
    Archivo_700Bold: require('./assets/fonts/Manrope_700Bold.ttf'),
    Archivo_800ExtraBold: require('./assets/fonts/Manrope_800ExtraBold.ttf'),
    Archivo_900Black: require('./assets/fonts/Manrope_800ExtraBold.ttf'),
    'Archivo-Bold': require('./assets/fonts/Manrope_700Bold.ttf'),
    'Archivo-Black': require('./assets/fonts/Manrope_800ExtraBold.ttf'),
  });

  const [isFontReady, setIsFontReady] = useState(Platform.OS !== 'web');

  useEffect(() => {
    void hydrateApiBaseUrl();
    void initMocks();
  }, []);

  useEffect(() => {
    if (!fontsLoaded) return;

    if (Platform.OS === 'web' && typeof document !== 'undefined' && 'fonts' in document) {
      // Ensure browser font engine has fully loaded and cached the Manrope font faces
      Promise.all([
        document.fonts.ready,
        document.fonts.load('16px "Manrope-Regular"'),
        document.fonts.load('16px "Manrope-Medium"'),
        document.fonts.load('16px "Manrope-SemiBold"'),
        document.fonts.load('16px "Manrope-Bold"'),
        document.fonts.load('16px "Manrope-ExtraBold"'),
        document.fonts.load('16px "Manrope"'),
      ])
        .then(() => {
          setIsFontReady(true);
        })
        .catch(() => {
          setIsFontReady(true);
        });
    } else {
      setIsFontReady(true);
    }
  }, [fontsLoaded]);

  if (!fontsLoaded || !isFontReady) {
    return (
      <View style={styles.loadingContainer}>
        <Image
          source={require('./assets/gymflow-logo.png')}
          style={{ width: 80, height: 45, marginBottom: 12 }}
          resizeMode="contain"
        />
        <Image
          source={require('./assets/gymflow-wordmark.png')}
          style={{ width: 120, height: 40, marginBottom: 20 }}
          resizeMode="contain"
        />
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="light" />
          <RootNavigator />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
