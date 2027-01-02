import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
  Modal,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import * as Crypto from 'expo-crypto';
import { Target, X, Check, ChevronLeft } from '../components/icons';
import { BackButton } from '../components/BackButton';
import { playClickSound } from '../services/soundService';
import { apiClient } from '../api/client';
import { colors, typography, borderRadius } from '../theme';
import { getDatabase } from '../db/connection';
import { getActiveUserId, getPreferencesRowId, ensureUserScopedColumns } from '../db/userScope';
import { useAuthStore } from '../store/authStore';
import { calculateDailyCalorieTarget } from '../utils/nutritionCalculator';
import {
  CalorieActivityRing,
  MacroCardRow,
  NutritionQuickActions,
  MealsBreakdownCard,
  LoggedFoodsList,
  ManualEntryModal,
  BarcodeChoiceModal,
  ProfileRequiredGate,
  MealType,
  NutritionEntryItem,
} from '../components/nutrition';

function localDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DEFAULT_TARGET = 2000;

type SimpleGoalKey = 'cut' | 'maintain' | 'bulk';

const FITNESS_GOAL_CHOICES: {
  id: SimpleGoalKey;
  title: string;
  subtitle: string;
}[] = [
  { id: 'cut', title: 'Cut', subtitle: 'Lose fat & lean out' },
  { id: 'maintain', title: 'Maintain', subtitle: 'Stay at your current weight' },
  { id: 'bulk', title: 'Bulk', subtitle: 'Build muscle & gain strength' },
];

function normalizeGoalKey(goal?: string | null): SimpleGoalKey {
  const g = (goal || '').toLowerCase();
  if (g === 'cut' || g === 'cutting' || g === 'lose_fat') return 'cut';
  if (g === 'bulk' || g === 'bulking' || g === 'build_muscle') return 'bulk';
  return 'maintain';
}

const APPLE_FONT_FAMILY = Platform.OS === 'web'
  ? "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"
  : 'Manrope-Regular';

export const NutritionScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const isProfileComplete = Boolean(
    user?.is_profile_completed &&
    user?.height_cm &&
    user.height_cm > 0 &&
    user?.weight_kg &&
    user.weight_kg > 0
  );

  const [entries, setEntries] = useState<NutritionEntryItem[]>([]);
  const [dailyTarget, setDailyTarget] = useState(DEFAULT_TARGET);
  const [isLoading, setIsLoading] = useState(true);
  const [showManual, setShowManual] = useState(false);
  const [showBarcodeChoiceModal, setShowBarcodeChoiceModal] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalStep, setGoalStep] = useState<'select' | 'adjustment' | 'confirm'>('select');
  const [pendingGoal, setPendingGoal] = useState<SimpleGoalKey>('cut');
  const [pendingAdjustment, setPendingAdjustment] = useState<number>(0);
  const [showGoalSavedCheck, setShowGoalSavedCheck] = useState(false);
  const [savedGoalCalories, setSavedGoalCalories] = useState(DEFAULT_TARGET);
  const [manualMealType, setManualMealType] = useState<MealType>('Snacks');

  const goalCheckOpacity = useRef(new Animated.Value(0)).current;
  const goalCheckRingScale = useRef(new Animated.Value(0.72)).current;
  const goalCheckIconScale = useRef(new Animated.Value(0)).current;

  const triggerGoalUpdatedAnimation = useCallback((newCalories: number) => {
    setSavedGoalCalories(newCalories);
    setShowGoalSavedCheck(true);
    goalCheckOpacity.setValue(0);
    goalCheckRingScale.setValue(0.72);
    goalCheckIconScale.setValue(0);

    Animated.sequence([
      Animated.parallel([
        Animated.timing(goalCheckOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(goalCheckRingScale, {
          toValue: 1,
          friction: 7,
          tension: 140,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(90),
          Animated.spring(goalCheckIconScale, {
            toValue: 1,
            friction: 5,
            tension: 190,
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.delay(1460),
      Animated.parallel([
        Animated.timing(goalCheckOpacity, {
          toValue: 0,
          duration: 300,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(goalCheckRingScale, {
          toValue: 1.06,
          duration: 300,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      setShowGoalSavedCheck(false);
    });
  }, [goalCheckOpacity, goalCheckRingScale, goalCheckIconScale]);

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    try {
      Haptics.impactAsync(style);
    } catch {}
  };

  const formattedDate = useMemo(() => {
    const now = new Date();
    return now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }, []);

  const loadData = useCallback(async () => {
    if (!isProfileComplete) {
      setIsLoading(false);
      return;
    }
    try {
      const db = await getDatabase();
      const uid = getActiveUserId(user?.id);
      const prefId = getPreferencesRowId(user?.id);

      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS NutritionEntry (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT,
          food_name TEXT NOT NULL,
          calories INTEGER NOT NULL,
          protein_g REAL NOT NULL,
          carbs_g REAL NOT NULL,
          fat_g REAL NOT NULL,
          serving_size TEXT,
          meal_type TEXT NOT NULL,
          source TEXT NOT NULL,
          logged_at TEXT NOT NULL,
          date_key TEXT NOT NULL,
          barcode TEXT,
          image_url TEXT
        );
      `);
      await ensureUserScopedColumns(db);

      try {
        await db.execAsync('ALTER TABLE NutritionEntry ADD COLUMN barcode TEXT;');
      } catch {}
      try {
        await db.execAsync('ALTER TABLE NutritionEntry ADD COLUMN image_url TEXT;');
      } catch {}

      // Backfill missing images for known products already logged
      try {
        await db.runAsync(
          `UPDATE NutritionEntry
           SET image_url = 'https://images.openfoodfacts.org/images/products/880/107/311/4814/front_en.11.400.jpg'
           WHERE user_id = ? AND (image_url IS NULL OR image_url = '')
             AND (food_name LIKE '%Artificial Spicy Chicken%' OR food_name LIKE '%Buldak%' OR barcode = '8801073114814')`,
          [uid]
        );
        await db.runAsync(
          `UPDATE NutritionEntry
           SET image_url = 'https://images.openfoodfacts.org/images/products/075/051/503/0206/front_en.3.400.jpg'
           WHERE user_id = ? AND (image_url IS NULL OR image_url = '')
             AND (food_name LIKE '%SkyFlakes%' OR food_name LIKE '%Sky flakes%')`,
          [uid]
        );
      } catch {}

      const prefs = await db.getFirstAsync<{ daily_nutrition_target_calories: number | null; fitness_goal?: string | null }>(
        'SELECT daily_nutrition_target_calories, fitness_goal FROM Preferences WHERE id = ?',
        [prefId]
      );

      let activeTarget: number | null = null;
      if (user?.daily_calorie_target && user.daily_calorie_target > 0) {
        activeTarget = user.daily_calorie_target;
      } else if (user?.weight_kg && user?.height_cm && user.weight_kg > 0 && user.height_cm > 0) {
        const calculated = calculateDailyCalorieTarget({
          weightKg: user.weight_kg,
          heightCm: user.height_cm,
          gender: user.gender || 'male',
          birthdate: user.birthdate,
          fitnessGoal: user.fitness_goal || prefs?.fitness_goal || 'build_muscle',
        });
        activeTarget = calculated.targetCalories;
        try {
          await db.runAsync(`INSERT OR IGNORE INTO Preferences (id) VALUES (?)`, [prefId]);
          await db.runAsync(
            `UPDATE Preferences SET daily_nutrition_target_calories = ? WHERE id = ?`,
            [calculated.targetCalories, prefId]
          );
        } catch {}
      } else if (isProfileComplete && prefs?.daily_nutrition_target_calories && prefs.daily_nutrition_target_calories > 0) {
        activeTarget = prefs.daily_nutrition_target_calories;
      }

      if (activeTarget) {
        setDailyTarget(activeTarget);
      }

      const currentKey = localDateKey();
      const rows = await db.getAllAsync<NutritionEntryItem>(
        `SELECT id, food_name, calories, protein_g, carbs_g, fat_g, serving_size, meal_type, source, logged_at, barcode, image_url
         FROM NutritionEntry WHERE user_id = ? AND date_key = ? ORDER BY logged_at DESC`,
        [uid, currentKey]
      );
      setEntries(rows);
    } catch (err) {
      console.error('[Nutrition] loadData:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isProfileComplete, user]);

  useFocusEffect(
    useCallback(() => {
      if (!isProfileComplete) return;
      if (route.params?.openManualEntry) {
        setShowManual(true);
        navigation.setParams({ openManualEntry: undefined });
      }
      loadData();
    }, [isProfileComplete, loadData, route.params, navigation])
  );

  const totalCalories = entries.reduce((s, e) => s + e.calories, 0);
  const totalProtein = entries.reduce((s, e) => s + (e.protein_g ?? 0), 0);
  const totalCarbs = entries.reduce((s, e) => s + (e.carbs_g ?? 0), 0);
  const totalFat = entries.reduce((s, e) => s + (e.fat_g ?? 0), 0);
  const caloriesPct = Math.min((totalCalories / dailyTarget) * 100, 100);

  const macroGoals = useMemo(() => {
    const safeWeight = Math.max(30, Math.min(300, user?.weight_kg || 70));
    const normalizedGoal = (user?.fitness_goal || 'build_muscle').toLowerCase();
    let proteinPerKg = 2.0;
    if (normalizedGoal === 'lose_fat' || normalizedGoal === 'cutting' || normalizedGoal === 'cut') {
      proteinPerKg = 2.2;
    } else if (normalizedGoal === 'health') {
      proteinPerKg = 1.8;
    }
    const proteinGrams = Math.round(safeWeight * proteinPerKg);
    const fatGrams = Math.round((dailyTarget * 0.25) / 9);
    const carbsGrams = Math.max(0, Math.round((dailyTarget - proteinGrams * 4 - fatGrams * 9) / 4));
    return {
      proteinGrams: proteinGrams || 150,
      carbsGrams: carbsGrams || 295,
      fatGrams: fatGrams || 66,
    };
  }, [user?.weight_kg, user?.fitness_goal, dailyTarget]);

  const proteinPct = Math.round((totalProtein / (macroGoals.proteinGrams || 1)) * 100);
  const carbsPct = Math.round((totalCarbs / (macroGoals.carbsGrams || 1)) * 100);
  const fatPct = Math.round((totalFat / (macroGoals.fatGrams || 1)) * 100);

  const mealBreakdown = useMemo(() => {
    const result: Record<MealType, { count: number; calories: number; entries: NutritionEntryItem[] }> = {
      Breakfast: { count: 0, calories: 0, entries: [] },
      Lunch: { count: 0, calories: 0, entries: [] },
      Dinner: { count: 0, calories: 0, entries: [] },
      Snacks: { count: 0, calories: 0, entries: [] },
    };
    for (const entry of entries) {
      const meal = entry.meal_type as MealType;
      if (result[meal]) {
        result[meal].count += 1;
        result[meal].calories += entry.calories;
        result[meal].entries.push(entry);
      } else {
        result.Snacks.count += 1;
        result.Snacks.calories += entry.calories;
        result.Snacks.entries.push(entry);
      }
    }
    return result;
  }, [entries]);

  const deleteEntry = async (id: string) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const db = await getDatabase();
      const uid = getActiveUserId(user?.id);
      await db.runAsync('DELETE FROM NutritionEntry WHERE id = ? AND user_id = ?', [id, uid]);
      setEntries((prev) => prev.filter((e) => e.id !== id));
      await loadData();
    } catch (err) {
      console.error('[Nutrition] delete:', err);
    }
  };

  const clearTodayEntries = async () => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      "Reset Today's Nutrition",
      'Are you sure you want to clear all logged food entries for today? This will reset consumed calories to 0.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset to 0',
          style: 'destructive',
          onPress: async () => {
            try {
              const db = await getDatabase();
              const uid = getActiveUserId(user?.id);
              const currentKey = localDateKey();
              await db.runAsync('DELETE FROM NutritionEntry WHERE user_id = ? AND date_key = ?', [uid, currentKey]);
              setEntries([]);
              await loadData();
              try {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch {}
            } catch (err) {
              console.error('[Nutrition] clearTodayEntries:', err);
            }
          },
        },
      ]
    );
  };

  const saveManualEntry = async (entry: {
    foodName: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    mealType: MealType;
  }) => {
    const db = await getDatabase();
    await ensureUserScopedColumns(db);
    const uid = getActiveUserId(user?.id);
    const id = Crypto.randomUUID();
    const now = new Date().toISOString();
    const currentKey = localDateKey();

    await db.runAsync(
      `INSERT INTO NutritionEntry
       (id, user_id, food_name, calories, protein_g, carbs_g, fat_g, serving_size, meal_type, source, logged_at, date_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        uid,
        entry.foodName,
        entry.calories,
        entry.protein,
        entry.carbs,
        entry.fat,
        null,
        entry.mealType,
        'manual',
        now,
        currentKey,
      ]
    );

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    await loadData();
  };

  const activeGoalKey = normalizeGoalKey(user?.fitness_goal);

  const handleSelectGoal = async (goalId: SimpleGoalKey, calorieAdjustment: number) => {
    playClickSound();
    triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    setShowGoalModal(false);
    setGoalStep('select');

    const calculated = calculateDailyCalorieTarget({
      weightKg: user?.weight_kg || 70,
      heightCm: user?.height_cm || 175,
      gender: user?.gender || 'male',
      birthdate: user?.birthdate,
      fitnessGoal: goalId,
      calorieAdjustment,
    });

    setDailyTarget(calculated.targetCalories);

    try {
      await useAuthStore.getState().updateUser({
        fitness_goal: goalId,
        daily_calorie_target: calculated.targetCalories,
      });
    } catch {}

    try {
      const db = await getDatabase();
      const prefId = getPreferencesRowId(user?.id);
      await db.runAsync(`INSERT OR IGNORE INTO Preferences (id) VALUES (?)`, [prefId]);
      await db.runAsync(
        `UPDATE Preferences SET fitness_goal = ?, daily_nutrition_target_calories = ? WHERE id = ?`,
        [goalId, calculated.targetCalories, prefId]
      );
    } catch {}

    apiClient
      .patch('/api/v1/member/profile', {
        fitness_goal: goalId,
        daily_calorie_target: calculated.targetCalories,
      })
      .catch(() => {});

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    triggerGoalUpdatedAnimation(calculated.targetCalories);
  };

  const handleGoBack = () => {
    triggerHaptic();
    if (navigation?.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('DashboardTab');
    }
  };

  if (!isProfileComplete) {
    return (
      <SafeAreaView style={styles.container}>
        <ProfileRequiredGate
          onBack={handleGoBack}
          onNavigateProfileSetup={() => {
            triggerHaptic();
            navigation.navigate('ProfileSetup');
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header: Back Button, Title & Fitness Goal Button on the Right */}
      <View style={[styles.headerRow, { justifyContent: 'space-between' }]}>
        <View style={styles.headerLeftGroup}>
          <BackButton
            color="#FFFFFF"
            onPress={handleGoBack}
            accessibilityLabel="Go back to Dashboard"
          />
          <Text style={styles.headerTitle}>Nutrition</Text>
        </View>
        <TouchableOpacity
          style={styles.goalHeaderBtn}
          onPress={() => {
            playClickSound();
            triggerHaptic();
            setGoalStep('select');
            setShowGoalModal(true);
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Change fitness goal"
        >
          <Target size={19} color="#FFFFFF" strokeWidth={2} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Calorie Activity Ring */}
        <CalorieActivityRing
          totalCalories={totalCalories}
          dailyTarget={dailyTarget}
          caloriesPct={caloriesPct}
        />

        {/* 3 Macronutrient Cards */}
        <MacroCardRow
          totalProtein={totalProtein}
          proteinGoal={macroGoals.proteinGrams}
          proteinPct={proteinPct}
          totalCarbs={totalCarbs}
          carbsGoal={macroGoals.carbsGrams}
          carbsPct={carbsPct}
          totalFat={totalFat}
          fatGoal={macroGoals.fatGrams}
          fatPct={fatPct}
        />

        {/* Quick Actions */}
        <NutritionQuickActions
          onManualEntry={() => {
            triggerHaptic();
            setShowManual(true);
          }}
          onBarcodeScan={() => {
            triggerHaptic();
            setShowBarcodeChoiceModal(true);
          }}
          onAiScan={() => {
            triggerHaptic();
            navigation.navigate('AiFoodScannerScreen');
          }}
        />

        {/* Meals Today Breakdown */}
        <MealsBreakdownCard
          mealBreakdown={mealBreakdown}
          onAddMeal={(meal) => {
            triggerHaptic();
            setManualMealType(meal);
            setShowManual(true);
          }}
        />

        {/* Logged Foods List */}
        <LoggedFoodsList
          entries={entries}
          onDeleteEntry={deleteEntry}
          onClearAll={clearTodayEntries}
        />

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Manual Entry Modal */}
      <ManualEntryModal
        visible={showManual}
        initialMeal={manualMealType}
        onClose={() => setShowManual(false)}
        onSave={saveManualEntry}
      />

      {/* Barcode Choice Modal */}
      <BarcodeChoiceModal
        visible={showBarcodeChoiceModal}
        onClose={() => setShowBarcodeChoiceModal(false)}
        onSelectCamera={() => {
          navigation.navigate('BarcodeScannerScreen', { mode: 'camera' });
        }}
        onSelectUpload={(imageUri) => {
          navigation.navigate('BarcodeScannerScreen', {
            mode: 'upload',
            initialImageUri: imageUri,
          });
        }}
      />

      {/* Change Fitness Goal Modal */}
      <Modal
        visible={showGoalModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowGoalModal(false);
          setGoalStep('select');
        }}
      >
        <View style={styles.goalModalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              setShowGoalModal(false);
              setGoalStep('select');
            }}
          />
          <View
            style={[
              styles.goalModalSheet,
              { paddingBottom: Math.max(insets.bottom, 20) + 16 },
            ]}
          >
            <View style={styles.goalModalHandle} />
            <View style={styles.goalModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {goalStep !== 'select' && (
                  <TouchableOpacity
                    onPress={() => {
                      playClickSound();
                      triggerHaptic();
                      if (goalStep === 'confirm') {
                        setGoalStep(pendingGoal === 'maintain' ? 'select' : 'adjustment');
                      } else {
                        setGoalStep('select');
                      }
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                  >
                    <ChevronLeft size={22} color="#FFFFFF" strokeWidth={2.4} />
                  </TouchableOpacity>
                )}
                <Text style={styles.goalModalTitle}>
                  {goalStep === 'select'
                    ? 'Fitness Goal'
                    : goalStep === 'adjustment'
                    ? pendingGoal === 'cut'
                      ? 'Cut Deficit'
                      : 'Bulk Surplus'
                    : 'Confirm Goal'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setShowGoalModal(false);
                  setGoalStep('select');
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Close fitness goal modal"
              >
                <X size={20} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            {goalStep === 'select' ? (
              FITNESS_GOAL_CHOICES.map((option) => {
                const isActive = activeGoalKey === option.id;
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[
                      styles.goalOptionCard,
                      isActive && styles.goalOptionCardActive,
                    ]}
                    onPress={() => {
                      playClickSound();
                      triggerHaptic();
                      if (option.id === 'maintain') {
                        setPendingGoal('maintain');
                        setPendingAdjustment(0);
                        setGoalStep('confirm');
                      } else {
                        setPendingGoal(option.id);
                        setGoalStep('adjustment');
                      }
                    }}
                    activeOpacity={0.78}
                    accessibilityRole="button"
                    accessibilityLabel={`Set fitness goal to ${option.title}`}
                  >
                    <View style={styles.goalOptionTextCol}>
                      <Text style={styles.goalOptionTitle}>{option.title}</Text>
                      <Text style={styles.goalOptionSubtitle}>{option.subtitle}</Text>
                    </View>
                    {isActive && (
                      <Check size={18} color="#4ADE80" strokeWidth={2.6} />
                    )}
                  </TouchableOpacity>
                );
              })
            ) : goalStep === 'adjustment' ? (
              [300, 500].map((amount) => {
                const signed = pendingGoal === 'cut' ? -amount : amount;
                const label = pendingGoal === 'cut' ? `-${amount} kcal` : `+${amount} kcal`;
                const subtitle =
                  pendingGoal === 'cut'
                    ? amount === 300
                      ? 'Steady, sustainable fat loss'
                      : 'Faster fat loss pace'
                    : amount === 300
                    ? 'Lean, steady muscle gain'
                    : 'Faster mass & strength gain';
                return (
                  <TouchableOpacity
                    key={amount}
                    style={styles.goalOptionCard}
                    onPress={() => {
                      playClickSound();
                      triggerHaptic();
                      setPendingAdjustment(signed);
                      setGoalStep('confirm');
                    }}
                    activeOpacity={0.78}
                    accessibilityRole="button"
                    accessibilityLabel={`${pendingGoal} ${label}`}
                  >
                    <View style={styles.goalOptionTextCol}>
                      <Text style={styles.goalOptionTitle}>{label}</Text>
                      <Text style={styles.goalOptionSubtitle}>{subtitle}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : (
              (() => {
                const preview = calculateDailyCalorieTarget({
                  weightKg: user?.weight_kg || 70,
                  heightCm: user?.height_cm || 175,
                  gender: user?.gender || 'male',
                  birthdate: user?.birthdate,
                  fitnessGoal: pendingGoal,
                  calorieAdjustment: pendingAdjustment,
                });
                const goalLabel =
                  pendingGoal === 'cut'
                    ? `Cut (${pendingAdjustment} kcal)`
                    : pendingGoal === 'bulk'
                    ? `Bulk (+${pendingAdjustment} kcal)`
                    : 'Maintain';
                return (
                  <View style={styles.goalConfirmWrap}>
                    <Text style={styles.goalConfirmText}>
                      Are you sure you want to change your fitness goal to{' '}
                      <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>{goalLabel}</Text>?
                    </Text>
                    <View style={styles.goalConfirmTargetBox}>
                      <Text style={styles.goalConfirmTargetLabel}>New daily target</Text>
                      <Text style={styles.goalConfirmTargetValue}>
                        {preview.targetCalories.toLocaleString()} kcal
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.goalConfirmBtn}
                      onPress={() => {
                        void handleSelectGoal(pendingGoal, pendingAdjustment);
                      }}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Confirm fitness goal change"
                    >
                      <Text style={styles.goalConfirmBtnText}>Confirm</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.goalCancelBtn}
                      onPress={() => {
                        playClickSound();
                        setShowGoalModal(false);
                        setGoalStep('select');
                      }}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel fitness goal change"
                    >
                      <Text style={styles.goalCancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                );
              })()
            )}
          </View>
        </View>
      </Modal>

      {/* Full-Screen Light-Blur Goal Updated Check Animation (Center, Green, ~2s) */}
      <Modal
        visible={showGoalSavedCheck}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => {}}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.goalCheckOverlay,
            {
              opacity: goalCheckOpacity,
            },
          ]}
        >
          <Animated.View
            style={[
              styles.goalCheckContent,
              {
                transform: [{ scale: goalCheckRingScale }],
              },
            ]}
          >
            <View style={styles.goalCheckBorderRing}>
              <Animated.View
                style={{
                  transform: [{ scale: goalCheckIconScale }],
                }}
              >
                <Check size={48} color="#4ADE80" strokeWidth={3.2} />
              </Animated.View>
            </View>
            <Text style={styles.goalCheckTitle}>Successfully changed</Text>
            <Text style={styles.goalCheckCalories}>
              {savedGoalCalories.toLocaleString()} kcal
            </Text>
          </Animated.View>
        </Animated.View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#FFFFFF',
    fontFamily: APPLE_FONT_FAMILY,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  goalHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#141414',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  goalModalSheet: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(22, 22, 28, 0.9)' : 'rgba(24, 24, 30, 0.98)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  goalModalHandle: {
    width: 36,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  goalModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  goalModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    fontFamily: APPLE_FONT_FAMILY,
  },
  goalOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 15,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  goalOptionCardActive: {
    borderColor: '#4ADE80',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  goalOptionTextCol: {
    flex: 1,
    marginRight: 12,
  },
  goalOptionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  goalOptionSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.52)',
    marginTop: 2,
  },
  goalOptionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goalOptionKcal: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.85)',
  },
  goalCheckOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
        } as any)
      : {}),
  },
  goalCheckContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalCheckBorderRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3.5,
    borderColor: '#4ADE80',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalCheckTitle: {
    marginTop: 14,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    fontFamily: APPLE_FONT_FAMILY,
  },
  goalCheckCalories: {
    marginTop: 4,
    fontSize: 22,
    fontWeight: '800',
    color: '#4ADE80',
    letterSpacing: -0.3,
    fontFamily: APPLE_FONT_FAMILY,
  },
  goalConfirmWrap: {
    paddingTop: 4,
  },
  goalConfirmText: {
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.78)',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 16,
  },
  goalConfirmTargetBox: {
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 18,
  },
  goalConfirmTargetLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  goalConfirmTargetValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#4ADE80',
    letterSpacing: -0.3,
    fontFamily: APPLE_FONT_FAMILY,
  },
  goalConfirmBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  goalConfirmBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#000000',
  },
  goalCancelBtn: {
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalCancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
});
