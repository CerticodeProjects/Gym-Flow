import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Easing } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  createBottomTabNavigator,
  type BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';

import { useAuthStore } from '../store/authStore';
import { colors } from '../theme';
import { GymTabBar } from '../components/GymTabBar';
import { GymFlowLogo, GymFlowWordmark } from '../components/GymFlowBrand';

import { WelcomeScreen } from '../screens/auth/WelcomeScreen';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { ForcedPasswordResetScreen } from '../screens/auth/ForcedPasswordResetScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { ProfileSetupScreen } from '../screens/auth/ProfileSetupScreen';

import { DashboardScreen } from '../screens/DashboardScreen';
import { CatalogScreen } from '../screens/CatalogScreen';
import { ScheduleScreen } from '../screens/ScheduleScreen';
import { ProgressScreen } from '../screens/ProgressScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { WorkoutDetailScreen } from '../screens/WorkoutDetailScreen';
import { NutritionScreen } from '../screens/NutritionScreen';
import { BarcodeScannerScreen } from '../screens/BarcodeScannerScreen';
import { AiFoodScannerScreen } from '../screens/AiFoodScannerScreen';
import { WaterIntakeScreen } from '../screens/WaterIntakeScreen';
import { WaterHistoryScreen } from '../screens/WaterHistoryScreen';
import { AiCoachScreen } from '../screens/AiCoachScreen';
import { WorkoutSelectScreen } from '../screens/WorkoutSelectScreen';
import { CustomWorkoutDetailScreen } from '../screens/CustomWorkoutDetailScreen';
import { WorkoutHistoryScreen } from '../screens/WorkoutHistoryScreen';
import { AiWorkoutGenerateScreen } from '../screens/AiWorkoutGenerateScreen';
import { StreakScreen } from '../screens/StreakScreen';
import { ExerciseDetailScreen } from '../screens/ExerciseDetailScreen';
import { AccountDetailsScreen } from '../screens/AccountDetailsScreen';

import type { RootStackParamList, AuthStackParamList, MainTabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const AuthNavigator: React.FC = () => {
  return (
    <AuthStack.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'ios_from_right',
        animationDuration: 280,
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
      }}
    >
      <AuthStack.Screen name="Login" component={LoginScreen} options={{ animation: 'fade' }} />
      <AuthStack.Screen name="Onboarding" component={OnboardingScreen} />
      <AuthStack.Screen name="Welcome" component={WelcomeScreen} options={{ animation: 'fade_from_bottom' }} />
      <AuthStack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
      <AuthStack.Screen name="ForcedPasswordReset" component={ForcedPasswordResetScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </AuthStack.Navigator>
  );
};


type SceneStyleInterpolator = NonNullable<BottomTabNavigationOptions['sceneStyleInterpolator']>;

const appleTabSceneInterpolator: SceneStyleInterpolator = ({ current }) => {
  const { progress } = current;

  // Buttery-smooth crossfade
  const opacity = progress.interpolate({
    inputRange: [-1, -0.6, 0, 0.6, 1],
    outputRange: [0, 0.35, 1, 0.35, 0],
    extrapolate: 'clamp',
  });

  // Spatial directional glide: subtle 28px slide in the direction of the tab
  const translateX = progress.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [-28, 0, 28],
    extrapolate: 'clamp',
  });

  // Micro-scale depth: 0.985 -> 1.0 -> 0.985 for tactile feel
  const scale = progress.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [0.985, 1, 0.985],
    extrapolate: 'clamp',
  });

  return {
    sceneStyle: {
      opacity,
      transform: [{ translateX }, { scale }],
    },
  };
};

const MainTabNavigator: React.FC = () => {
  return (
    <Tab.Navigator
      tabBar={(props) => <GymTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        sceneStyleInterpolator: appleTabSceneInterpolator,
        transitionSpec: {
          animation: 'timing',
          config: {
            duration: 260,
            easing: Easing.bezier(0.25, 1, 0.35, 1),
          },
        },
      }}
    >
      <Tab.Screen name="DashboardTab" component={DashboardScreen} />
      <Tab.Screen name="CatalogTab" component={CatalogScreen} />
      <Tab.Screen name="ProgressTab" component={ProgressScreen} />
      <Tab.Screen name="ProfileTab" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    primary: colors.primary,
  },
};

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, mustChangePassword, isLoading, checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <GymFlowLogo size={44} style={{ marginBottom: 12 }} />
        <GymFlowWordmark height={26} style={{ marginBottom: 24 }} />
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'ios_from_right',
          animationDuration: 280,
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
        }}
      >
        {!isAuthenticated || mustChangePassword ? (
          <Stack.Screen name="Auth" component={AuthNavigator} options={{ animation: 'fade' }} />
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabNavigator} options={{ animation: 'fade' }} />
            <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
            <Stack.Screen name="WorkoutDetail" component={WorkoutDetailScreen} />
            <Stack.Screen name="ScheduleScreen" component={ScheduleScreen} />
            <Stack.Screen name="NutritionScreen" component={NutritionScreen} options={{ animation: 'fade_from_bottom', animationDuration: 260 }} />
            <Stack.Screen name="BarcodeScannerScreen" component={BarcodeScannerScreen} options={{ animation: 'fade_from_bottom', animationDuration: 240 }} />
            <Stack.Screen name="AiFoodScannerScreen" component={AiFoodScannerScreen} options={{ animation: 'fade_from_bottom', animationDuration: 240 }} />
            <Stack.Screen name="WaterIntakeScreen" component={WaterIntakeScreen} />
            <Stack.Screen name="WaterHistoryScreen" component={WaterHistoryScreen} />
            <Stack.Screen name="AiCoachScreen" component={AiCoachScreen} options={{ animation: 'fade_from_bottom', animationDuration: 260 }} />
            <Stack.Screen name="WorkoutSelectScreen" component={WorkoutSelectScreen} />
            <Stack.Screen name="CustomWorkoutDetailScreen" component={CustomWorkoutDetailScreen} />
            <Stack.Screen name="WorkoutHistoryScreen" component={WorkoutHistoryScreen} />
            <Stack.Screen name="AiWorkoutGenerateScreen" component={AiWorkoutGenerateScreen} />
            <Stack.Screen name="StreakScreen" component={StreakScreen} />
            <Stack.Screen name="ExerciseDetailScreen" component={ExerciseDetailScreen} />
            <Stack.Screen name="AccountDetailsScreen" component={AccountDetailsScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
