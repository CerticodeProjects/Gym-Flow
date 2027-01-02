import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Platform,
  Animated,
  Easing,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing } from '../theme';
import { Lock } from '../components/icons';
import { DashboardSkeleton } from '../components/SkeletonLoader';
import { ErrorCard } from '../components/ErrorCard';
import { getDatabase } from '../db/connection';
import { getActiveUserId, getPreferencesRowId, ensureUserScopedColumns } from '../db/userScope';
import { useAuthStore } from '../store/authStore';
import { useCustomWorkoutsStore } from '../store/customWorkoutsStore';
import { calculateDailyCalorieTarget } from '../utils/nutritionCalculator';
import { getStreakData } from '../services/streakService';
import { BmiMetricSection } from '../components/BmiMetricSection';
import {
  DashboardHeader,
  ProfileSetupBanner,
  DailyNutritionHero,
  FeaturesGrid,
  ProfileCompletionModal,
  ProfileRequiredModal,
  GeneratedWorkoutModal,
} from '../components/dashboard';

interface DashboardScreenProps {
  navigation: any;
  route?: any;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ navigation, route }) => {
  const user = useAuthStore((state) => state.user);
  const isProfileComplete = Boolean(
    user?.is_profile_completed &&
    user?.height_cm &&
    user.height_cm > 0 &&
    user?.weight_kg &&
    user.weight_kg > 0
  );
  const { pendingGeneratedWorkout, setPendingGeneratedWorkout } = useCustomWorkoutsStore();

  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showProfileRequiredModal, setShowProfileRequiredModal] = useState(false);
  const [blockedFeatureName, setBlockedFeatureName] = useState<string>('Nutrition Tracker');

  useEffect(() => {
    if (route?.params?.profileSetupJustCompleted) {
      setShowCompletionModal(true);
      if (navigation.setParams) {
        navigation.setParams({ profileSetupJustCompleted: undefined });
      }
    }
  }, [route?.params?.profileSetupJustCompleted, navigation]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nutritionConsumed, setNutritionConsumed] = useState<number>(0);
  const [nutritionTarget, setNutritionTarget] = useState<number>(0);
  const [proteinConsumed, setProteinConsumed] = useState<number>(0);
  const [proteinTarget, setProteinTarget] = useState<number>(0);
  const [carbsConsumed, setCarbsConsumed] = useState<number>(0);
  const [carbsTarget, setCarbsTarget] = useState<number>(0);
  const [fatConsumed, setFatConsumed] = useState<number>(0);
  const [fatTarget, setFatTarget] = useState<number>(0);
  const [streakCount, setStreakCount] = useState<number>(0);

  // Smooth entrance animation for fully loaded dashboard sections
  const hasLoadedOnce = useRef(false);
  const contentFadeAnim = useRef(new Animated.Value(0)).current;
  const contentSlideAnim = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    if (!isLoading) {
      contentFadeAnim.setValue(0);
      contentSlideAnim.setValue(18);
      Animated.parallel([
        Animated.timing(contentFadeAnim, {
          toValue: 1,
          duration: 480,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(contentSlideAnim, {
          toValue: 0,
          duration: 480,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
  }, [isLoading, contentFadeAnim, contentSlideAnim]);

  const loadDashboardData = useCallback(async () => {
    setError(null);
    try {
      const db = await getDatabase();
      const d = new Date();
      const todayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      await ensureUserScopedColumns(db);
      const uid = getActiveUserId(user?.id);
      const prefId = getPreferencesRowId(user?.id);

      const res = await db.getFirstAsync<{
        total: number | null;
        protein: number | null;
        carbs: number | null;
        fat: number | null;
      }>(
        `SELECT 
           SUM(calories) as total,
           SUM(protein_g) as protein,
           SUM(carbs_g) as carbs,
           SUM(fat_g) as fat
         FROM NutritionEntry WHERE user_id = ? AND date_key = ?`,
        [uid, todayKey]
      );
      const prefRow = await db.getFirstAsync<{ daily_nutrition_target_calories: number | null; fitness_goal?: string | null }>(
        `SELECT daily_nutrition_target_calories, fitness_goal FROM Preferences WHERE id = ?`,
        [prefId]
      );

      let activeTarget: number | null = null;
      let calculatedMacros: { proteinGrams: number; carbsGrams: number; fatGrams: number } | null = null;

      if (user?.daily_calorie_target && user.daily_calorie_target > 0) {
        activeTarget = user.daily_calorie_target;
      } else if (user?.weight_kg && user?.height_cm && user.weight_kg > 0 && user.height_cm > 0) {
        const calculated = calculateDailyCalorieTarget({
          weightKg: user.weight_kg,
          heightCm: user.height_cm,
          gender: user.gender || 'male',
          birthdate: user.birthdate,
          fitnessGoal: user.fitness_goal || prefRow?.fitness_goal || 'build_muscle',
        });
        activeTarget = calculated.targetCalories;
        calculatedMacros = calculated.macros;
        try {
          await db.runAsync(`INSERT OR IGNORE INTO Preferences (id) VALUES (?)`, [prefId]);
          await db.runAsync(
            `UPDATE Preferences SET daily_nutrition_target_calories = ? WHERE id = ?`,
            [activeTarget, prefId]
          );
        } catch {}
      } else if (isProfileComplete && prefRow?.daily_nutrition_target_calories && prefRow.daily_nutrition_target_calories > 0) {
        activeTarget = prefRow.daily_nutrition_target_calories;
      }

      setNutritionTarget(activeTarget || 0);
      setNutritionConsumed(res?.total ?? 0);
      setProteinConsumed(Math.round(res?.protein ?? 0));
      setCarbsConsumed(Math.round(res?.carbs ?? 0));
      setFatConsumed(Math.round(res?.fat ?? 0));

      const finalProteinTarget = calculatedMacros?.proteinGrams ?? (activeTarget ? Math.round((activeTarget * 0.3) / 4) : 160);
      const finalCarbsTarget = calculatedMacros?.carbsGrams ?? (activeTarget ? Math.round((activeTarget * 0.45) / 4) : 260);
      const finalFatTarget = calculatedMacros?.fatGrams ?? (activeTarget ? Math.round((activeTarget * 0.25) / 9) : 70);

      setProteinTarget(finalProteinTarget);
      setCarbsTarget(finalCarbsTarget);
      setFatTarget(finalFatTarget);

      try {
        const streak = await getStreakData();
        setStreakCount(streak.streakCount);
      } catch {}

      if (!hasLoadedOnce.current) {
        await new Promise((resolve) => setTimeout(resolve, 450));
        hasLoadedOnce.current = true;
      }
    } catch {
      setError('Showing your latest saved stats while offline.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadDashboardData();
  };

  const handleOpenNutrition = () => {
    if (!isProfileComplete) {
      setBlockedFeatureName('Nutrition Tracker');
      setShowProfileRequiredModal(true);
      return;
    }
    navigation.navigate('NutritionScreen');
  };

  const nutritionPercentage = nutritionTarget > 0
    ? Math.min(100, Math.round((nutritionConsumed / nutritionTarget) * 100))
    : 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <DashboardHeader
          userName={user?.name || 'Member'}
          streakCount={streakCount}
          onNavigateStreak={() => navigation.navigate('StreakScreen')}
        />

        {error ? <ErrorCard message={error} onRetry={() => loadDashboardData()} /> : null}

        {isLoading ? (
          <DashboardSkeleton />
        ) : (
          <Animated.View
            style={[
              styles.loadedContentContainer,
              {
                opacity: contentFadeAnim,
                transform: [{ translateY: contentSlideAnim }],
              },
            ]}
          >
            {!isProfileComplete && (
              <ProfileSetupBanner
                onPressSetup={() => navigation.navigate('ProfileSetup')}
              />
            )}

            {/* Biometrics & Daily Nutrition Section (Blurred if profile incomplete) */}
            <View style={styles.biometricsSectionContainer}>
              <View
                style={[
                  styles.biometricsContent,
                  !isProfileComplete && styles.blurredSection,
                ]}
                pointerEvents={!isProfileComplete ? 'none' : 'auto'}
              >
                <DailyNutritionHero
                  nutritionConsumed={nutritionConsumed}
                  nutritionTarget={nutritionTarget}
                  nutritionPercentage={nutritionPercentage}
                  proteinConsumed={proteinConsumed}
                  proteinTarget={proteinTarget}
                  carbsConsumed={carbsConsumed}
                  carbsTarget={carbsTarget}
                  fatConsumed={fatConsumed}
                  fatTarget={fatTarget}
                  onViewDetails={handleOpenNutrition}
                />

                <BmiMetricSection />
              </View>

              {/* Click interceptor overlay when profile is not complete */}
              {!isProfileComplete && (
                <TouchableOpacity
                  style={styles.blurredOverlay}
                  activeOpacity={0.88}
                  onPress={() => {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    } catch {}
                    setBlockedFeatureName('Daily Nutrition & Biometrics');
                    setShowProfileRequiredModal(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Complete profile setup to unlock biometrics and nutrition"
                >
                  <View style={styles.blurredLockBadge}>
                    <Lock size={16} color={colors.primary} strokeWidth={2.4} />
                    <Text style={styles.blurredLockText}>Complete Profile to Unlock</Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>

            <FeaturesGrid
              isProfileComplete={isProfileComplete}
              onNavigateWorkout={() => navigation.navigate('CatalogTab')}
              onNavigateStreak={() => navigation.navigate('StreakScreen')}
              onNavigateProgress={() => navigation.navigate('ProgressTab')}
              onNavigateWater={() => navigation.navigate('WaterIntakeScreen')}
              onNavigateNutrition={() => navigation.navigate('NutritionScreen')}
              onNavigateAiCoach={() => navigation.navigate('AiCoachScreen')}
              onProfileRequired={(name) => {
                setBlockedFeatureName(name);
                setShowProfileRequiredModal(true);
              }}
            />
          </Animated.View>
        )}
      </ScrollView>

      <ProfileCompletionModal
        visible={showCompletionModal}
        onClose={() => setShowCompletionModal(false)}
      />

      <ProfileRequiredModal
        visible={showProfileRequiredModal}
        featureName={blockedFeatureName}
        onClose={() => setShowProfileRequiredModal(false)}
        onNavigateProfileSetup={() => navigation.navigate('ProfileSetup')}
      />

      <GeneratedWorkoutModal
        workout={pendingGeneratedWorkout}
        onViewWorkouts={() => {
          setPendingGeneratedWorkout(null);
          navigation.navigate('CatalogTab', { initialTab: 'personalized' });
        }}
        onStartWorkout={(routineId) => {
          setPendingGeneratedWorkout(null);
          navigation.navigate('CustomWorkoutDetailScreen', { routineId });
        }}
        onDismiss={() => setPendingGeneratedWorkout(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  loadedContentContainer: {
    width: '100%',
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  biometricsSectionContainer: {
    position: 'relative',
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  biometricsContent: {
    width: '100%',
  },
  blurredSection: {
    opacity: Platform.OS === 'web' ? 0.72 : 0.45,
    ...(Platform.OS === 'web'
      ? ({
          filter: 'blur(7px)',
          WebkitFilter: 'blur(7px)',
          userSelect: 'none',
          pointerEvents: 'none',
        } as any)
      : {}),
  },
  blurredOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
    zIndex: 10,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(5px)',
          WebkitBackdropFilter: 'blur(5px)',
          cursor: 'pointer',
        } as any)
      : {}),
  },
  blurredLockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 24,
    gap: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        } as any)
      : {}),
  },
  blurredLockText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});
