import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Platform,
  Animated,
  Easing,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import {
  Flame,
  Clock,
  Dumbbell,
  Droplets,
  Salad,
  ChevronRight,
  Plus,
  Calendar,
  CheckCircle2,
  Sparkles,
  Target,
  X,
} from '../components/icons';
import Svg, {
  Rect,
  Line,
  Text as SvgText,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
} from 'react-native-svg';
import { colors, typography, borderRadius, spacing } from '../theme';
import { BackButton } from '../components/BackButton';
import { WorkoutCardSkeleton } from '../components/SkeletonLoader';
import { ErrorCard } from '../components/ErrorCard';
import { getSyncRepository } from '../sync/SyncRepository';
import { getDatabase } from '../db/connection';
import { getActiveUserId, getPreferencesRowId, ensureUserScopedColumns } from '../db/userScope';
import { GlideSelect } from '../components/GlideSelect';
import { useAuthStore } from '../store/authStore';
import { calculateDailyCalorieTarget } from '../utils/nutritionCalculator';
import { playClickSound } from '../services/soundService';
import type { ProgressHistoryResponse } from '../types';

const APPLE_FONT_FAMILY = Platform.OS === 'web'
  ? "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"
  : 'Manrope-Regular';

function calcDailyWaterTargetMl(weightKg: number = 70, intensity: string = 'moderate'): number {
  const base = Math.round(weightKg * 35);
  const bonus = (intensity || '').toUpperCase() === 'HIGH' ? 500 : 0;
  return base + bonus;
}

function calcDailyWorkoutCalorieGoal(intensity: string = 'moderate', dailyCalorieTarget?: number | null): number {
  if (dailyCalorieTarget && dailyCalorieTarget > 0) {
    return Math.round(dailyCalorieTarget * 0.20);
  }
  const norm = (intensity || '').toLowerCase();
  if (norm === 'high') return 500;
  if (norm === 'light') return 300;
  return 400;
}

type MetricType = 'workout' | 'nutrition' | 'water';
type PeriodType = '7d' | '30d' | '90d';

const METRIC_TABS: { id: MetricType; label: string; icon: any; color: string; tint: string }[] = [
  { id: 'workout', label: 'Workouts', icon: Flame, color: '#FF3366', tint: 'rgba(255, 51, 102, 0.15)' },
  { id: 'nutrition', label: 'Nutrition', icon: Salad, color: '#4ADE80', tint: 'rgba(74, 222, 128, 0.15)' },
  { id: 'water', label: 'Water', icon: Droplets, color: '#0FB6EB', tint: 'rgba(15, 182, 235, 0.15)' },
];

const PERIOD_TABS: { id: PeriodType; label: string }[] = [
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
];

interface DailyBucket {
  dateKey: string;
  label: string;
  value: number;
  durationMin?: number;
  goal: number;
}

interface WorkoutSummary {
  totalCount: number;
  totalDurationMin: number;
  totalCalories: number;
  dailyAvgCalories: number;
  goalMetDays: number;
  dailySeries: DailyBucket[];
  recentLogs: { id: string; title: string; date: string; calories: number; durationMin: number; workoutId?: string }[];
}

interface NutritionSummary {
  totalCalories: number;
  dailyAvgCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  targetCalories: number;
  goalMetDays: number;
  dailySeries: DailyBucket[];
  recentLogs: { id: string; name: string; mealType: string; date: string; calories: number; protein: number; carbs: number; fat: number }[];
}

interface WaterSummary {
  totalMl: number;
  dailyAvgMl: number;
  dailyGoalMl: number;
  goalMetDays: number;
  dailySeries: DailyBucket[];
  recentLogs: { id: string; amountMl: number; date: string }[];
}

export const ProgressScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [activeMetric, setActiveMetric] = useState<MetricType>('workout');
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodType>('7d');
  const [workoutSubMetric, setWorkoutSubMetric] = useState<'calories' | 'duration'>('calories');
  const [selectedBarIndex, setSelectedBarIndex] = useState<number | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [workoutData, setWorkoutData] = useState<WorkoutSummary>({
    totalCount: 0,
    totalDurationMin: 0,
    totalCalories: 0,
    dailyAvgCalories: 0,
    goalMetDays: 0,
    dailySeries: [],
    recentLogs: [],
  });

  const [nutritionData, setNutritionData] = useState<NutritionSummary>({
    totalCalories: 0,
    dailyAvgCalories: 0,
    totalProtein: 0,
    totalCarbs: 0,
    totalFat: 0,
    targetCalories: 2200,
    goalMetDays: 0,
    dailySeries: [],
    recentLogs: [],
  });

  const [waterData, setWaterData] = useState<WaterSummary>({
    totalMl: 0,
    dailyAvgMl: 0,
    dailyGoalMl: 2500,
    goalMetDays: 0,
    dailySeries: [],
    recentLogs: [],
  });

  const repo = getSyncRepository();

  const loadData = useCallback(async (forceRefresh = false) => {
    setError(null);
    try {
      const db = await getDatabase();
      const user = useAuthStore.getState().user;
      const uid = getActiveUserId(user?.id);
      const prefId = getPreferencesRowId(user?.id);

      // Ensure tables exist defensively
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS WaterIntakeEntry (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          amount_ml INTEGER NOT NULL,
          logged_at TEXT NOT NULL,
          date_key TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS NutritionEntry (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          food_name TEXT,
          name TEXT,
          meal_type TEXT,
          calories INTEGER NOT NULL,
          protein_g REAL DEFAULT 0,
          carbs_g REAL DEFAULT 0,
          fat_g REAL DEFAULT 0,
          logged_at TEXT NOT NULL,
          date_key TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ProgressEntry (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          workout_id TEXT,
          workout_title TEXT,
          completed_at TEXT NOT NULL,
          duration_seconds INTEGER NOT NULL,
          calories_burned INTEGER NOT NULL,
          points_earned INTEGER DEFAULT 0,
          created_at TEXT,
          updated_at TEXT
        );
      `);
      await ensureUserScopedColumns(db);

      // Ensure missing columns exist defensively across all table schema variations
      try { await db.execAsync('ALTER TABLE NutritionEntry ADD COLUMN food_name TEXT;'); } catch {}
      try { await db.execAsync('ALTER TABLE NutritionEntry ADD COLUMN name TEXT;'); } catch {}
      try { await db.execAsync('ALTER TABLE ProgressEntry ADD COLUMN workout_title TEXT;'); } catch {}
      try { await db.execAsync('ALTER TABLE Preferences ADD COLUMN weight_kg REAL;'); } catch {}
      try { await db.execAsync('ALTER TABLE Preferences ADD COLUMN daily_nutrition_target_calories INTEGER;'); } catch {}
      try { await db.execAsync('ALTER TABLE Preferences ADD COLUMN fitness_goal TEXT;'); } catch {}

      // Read real user preferences and biometrics safely
      let prefs: any = null;
      try {
        prefs = await db.getFirstAsync<any>('SELECT * FROM Preferences WHERE id = ?', [prefId]);
      } catch (prefErr) {
        console.warn('[ProgressScreen] Error reading Preferences:', prefErr);
      }

      // 1. Dynamic Nutrition Target
      let targetNutritionCalories = prefs?.daily_nutrition_target_calories || user?.daily_calorie_target || null;
      if (!targetNutritionCalories && user?.weight_kg && user?.height_cm) {
        try {
          const calculated = calculateDailyCalorieTarget({
            weightKg: user.weight_kg,
            heightCm: user.height_cm,
            gender: user.gender || 'male',
            birthdate: user.birthdate,
            fitnessGoal: user.fitness_goal || prefs?.fitness_goal || 'build_muscle',
          });
          targetNutritionCalories = calculated.targetCalories;
        } catch (calcErr) {
          console.warn('[ProgressScreen] Calorie target calc fallback:', calcErr);
        }
      }
      const finalNutritionTarget = targetNutritionCalories && targetNutritionCalories > 0 ? targetNutritionCalories : 2200;

      // 2. Dynamic Water Goal
      const memberWeight = prefs?.weight_kg || user?.weight_kg || 70;
      const memberIntensity = prefs?.intensity || 'moderate';
      const finalWaterTarget = calcDailyWaterTargetMl(memberWeight, memberIntensity);

      // 3. Dynamic Workout Calorie Goal
      const finalWorkoutGoal = calcDailyWorkoutCalorieGoal(memberIntensity, finalNutritionTarget);

      const daysCount = selectedPeriod === '7d' ? 7 : selectedPeriod === '30d' ? 30 : 90;
      const now = new Date();
      const cutoffDate = new Date(now);
      cutoffDate.setDate(cutoffDate.getDate() - (daysCount - 1));
      cutoffDate.setHours(0, 0, 0, 0);
      const cutoffDateKey = cutoffDate.toISOString().split('T')[0]!;

      // 1. Fetch & Compute Workout Data
      const workoutRows = await db.getAllAsync<any>(
        'SELECT id, workout_id, workout_title, completed_at, duration_seconds, calories_burned FROM ProgressEntry WHERE user_id = ? AND completed_at >= ? ORDER BY completed_at DESC',
        [uid, cutoffDate.toISOString()]
      );

      // Create calendar day map
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const calendarBuckets: { [key: string]: { label: string; dateKey: string } } = {};
      const dateKeysList: string[] = [];

      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const k = d.toISOString().split('T')[0]!;
        dateKeysList.push(k);
        let lbl = dayNames[d.getDay()]!;
        if (daysCount > 7) {
          lbl = `${d.getDate()}`;
        }
        calendarBuckets[k] = { label: lbl, dateKey: k };
      }

      // Map workout entries
      const workoutMap: { [key: string]: { calories: number; durationMin: number } } = {};
      dateKeysList.forEach((k) => {
        workoutMap[k] = { calories: 0, durationMin: 0 };
      });

      workoutRows.forEach((r) => {
        const dateKey = r.completed_at ? r.completed_at.split('T')[0] : '';
        if (workoutMap[dateKey]) {
          workoutMap[dateKey]!.calories += r.calories_burned || 0;
          workoutMap[dateKey]!.durationMin += Math.round((r.duration_seconds || 0) / 60);
        }
      });

      const workoutDailySeries: DailyBucket[] = dateKeysList.map((k) => ({
        dateKey: k,
        label: calendarBuckets[k]?.label || '',
        value: workoutMap[k]?.calories || 0,
        durationMin: workoutMap[k]?.durationMin || 0,
        goal: finalWorkoutGoal,
      }));

      const totalWorkouts = workoutRows.length;
      const totalCaloriesBurned = workoutRows.reduce((sum, r) => sum + (r.calories_burned || 0), 0);
      const totalDurationMin = Math.round(workoutRows.reduce((sum, r) => sum + (r.duration_seconds || 0), 0) / 60);
      const workoutDaysMet = workoutDailySeries.filter((d) => d.value > 0).length;

      setWorkoutData({
        totalCount: totalWorkouts,
        totalDurationMin,
        totalCalories: totalCaloriesBurned,
        dailyAvgCalories: Math.round(totalCaloriesBurned / daysCount),
        goalMetDays: workoutDaysMet,
        dailySeries: workoutDailySeries,
        recentLogs: workoutRows.slice(0, 8).map((r) => ({
          id: r.id,
          title: r.workout_title || 'Training Session',
          date: r.completed_at,
          calories: r.calories_burned || 0,
          durationMin: Math.round((r.duration_seconds || 0) / 60),
          workoutId: r.workout_id,
        })),
      });

      // 2. Fetch & Compute Nutrition Data
      const nutritionRows = await db.getAllAsync<any>(
        `SELECT id, meal_type, 
                COALESCE(NULLIF(food_name, ''), NULLIF(name, ''), 'Meal') AS food_name, 
                calories, protein_g, carbs_g, fat_g, logged_at, date_key 
         FROM NutritionEntry 
         WHERE user_id = ? AND date_key >= ? 
         ORDER BY logged_at DESC`,
        [uid, cutoffDateKey]
      );

      const nutritionMap: { [key: string]: number } = {};
      dateKeysList.forEach((k) => {
        nutritionMap[k] = 0;
      });

      let sumProtein = 0;
      let sumCarbs = 0;
      let sumFat = 0;
      let totalNutCalories = 0;

      nutritionRows.forEach((r) => {
        const k = r.date_key;
        if (nutritionMap[k] !== undefined) {
          nutritionMap[k] += r.calories || 0;
        }
        totalNutCalories += r.calories || 0;
        sumProtein += r.protein_g || 0;
        sumCarbs += r.carbs_g || 0;
        sumFat += r.fat_g || 0;
      });

      const nutritionDailySeries: DailyBucket[] = dateKeysList.map((k) => ({
        dateKey: k,
        label: calendarBuckets[k]?.label || '',
        value: nutritionMap[k] || 0,
        goal: finalNutritionTarget,
      }));

      const nutritionDaysMet = nutritionDailySeries.filter(
        (d) => d.value >= Math.round(finalNutritionTarget * 0.8) && d.value <= Math.round(finalNutritionTarget * 1.2)
      ).length;

      setNutritionData({
        totalCalories: totalNutCalories,
        dailyAvgCalories: Math.round(totalNutCalories / daysCount),
        totalProtein: Math.round(sumProtein),
        totalCarbs: Math.round(sumCarbs),
        totalFat: Math.round(sumFat),
        targetCalories: finalNutritionTarget,
        goalMetDays: nutritionDaysMet,
        dailySeries: nutritionDailySeries,
        recentLogs: nutritionRows.slice(0, 8).map((r) => ({
          id: r.id,
          name: r.food_name || r.name || 'Meal',
          mealType: r.meal_type || 'meal',
          date: r.logged_at,
          calories: r.calories || 0,
          protein: Math.round(r.protein_g || 0),
          carbs: Math.round(r.carbs_g || 0),
          fat: Math.round(r.fat_g || 0),
        })),
      });

      // 3. Fetch & Compute Water Data
      const waterRows = await db.getAllAsync<any>(
        'SELECT id, amount_ml, logged_at, date_key FROM WaterIntakeEntry WHERE user_id = ? AND date_key >= ? ORDER BY logged_at DESC',
        [uid, cutoffDateKey]
      );

      const waterMap: { [key: string]: number } = {};
      dateKeysList.forEach((k) => {
        waterMap[k] = 0;
      });

      let totalWaterMl = 0;
      waterRows.forEach((r) => {
        const k = r.date_key;
        if (waterMap[k] !== undefined) {
          waterMap[k] += r.amount_ml || 0;
        }
        totalWaterMl += r.amount_ml || 0;
      });

      const waterDailySeries: DailyBucket[] = dateKeysList.map((k) => ({
        dateKey: k,
        label: calendarBuckets[k]?.label || '',
        value: waterMap[k] || 0,
        goal: finalWaterTarget,
      }));

      const waterDaysMet = waterDailySeries.filter((d) => d.value >= finalWaterTarget).length;

      setWaterData({
        totalMl: totalWaterMl,
        dailyAvgMl: Math.round(totalWaterMl / daysCount),
        dailyGoalMl: finalWaterTarget,
        goalMetDays: waterDaysMet,
        dailySeries: waterDailySeries,
        recentLogs: waterRows.slice(0, 8).map((r) => ({
          id: r.id,
          amountMl: r.amount_ml || 0,
          date: r.logged_at,
        })),
      });

      // Also trigger repo sync in background
      if (forceRefresh) {
        try {
          await repo.getProgressHistory(selectedPeriod, { forceRefresh: true });
        } catch (syncErr) {
          console.warn('[ProgressScreen] Repo background sync error:', syncErr);
        }
      }
    } catch (err) {
      console.error('[ProgressScreen] loadData error:', err);
      setError('Showing your saved progress while offline.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedPeriod, repo]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleGoBack = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    if (navigation?.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('DashboardTab');
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData(true);
  };

  const [segmentTrackWidth, setSegmentTrackWidth] = useState(0);
  const tabSlideAnim = useRef(new Animated.Value(0)).current;
  const contentFadeAnim = useRef(new Animated.Value(1)).current;
  const contentShiftAnim = useRef(new Animated.Value(0)).current;
  const readoutFadeAnim = useRef(new Animated.Value(1)).current;
  const readoutShiftYAnim = useRef(new Animated.Value(0)).current;
  const ringOpacityAnim = useRef(new Animated.Value(0)).current;
  const ringXAnim = useRef(new Animated.Value(0)).current;
  const ringYAnim = useRef(new Animated.Value(0)).current;
  const ringHeightAnim = useRef(new Animated.Value(0)).current;
  const hasRingBeenPlacedRef = useRef(false);

  const animateReadoutSwap = useCallback(() => {
    readoutFadeAnim.setValue(0.15);
    readoutShiftYAnim.setValue(8);
    Animated.parallel([
      Animated.timing(readoutFadeAnim, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(readoutShiftYAnim, {
        toValue: 0,
        damping: 20,
        stiffness: 260,
        useNativeDriver: true,
      }),
    ]).start();
  }, [readoutFadeAnim, readoutShiftYAnim]);

  useEffect(() => {
    const idx = METRIC_TABS.findIndex((t) => t.id === activeMetric);
    Animated.spring(tabSlideAnim, {
      toValue: Math.max(0, idx),
      damping: 22,
      stiffness: 260,
      mass: 0.85,
      useNativeDriver: true,
    }).start();
  }, [activeMetric, tabSlideAnim]);

  const handleMetricSelect = (metric: MetricType) => {
    if (metric === activeMetric) return;
    const prevIdx = METRIC_TABS.findIndex((t) => t.id === activeMetric);
    const nextIdx = METRIC_TABS.findIndex((t) => t.id === metric);
    const dir = nextIdx >= prevIdx ? 1 : -1;
    try {
      Haptics.selectionAsync();
    } catch {}
    setActiveMetric(metric);
    setSelectedBarIndex(null);

    contentFadeAnim.setValue(0.25);
    contentShiftAnim.setValue(dir * 16);
    Animated.parallel([
      Animated.timing(contentFadeAnim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentShiftAnim, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handlePeriodSelect = (period: PeriodType) => {
    try {
      Haptics.selectionAsync();
    } catch {}
    setSelectedPeriod(period);
    setSelectedBarIndex(null);
  };

  // Active theme configuration based on activeMetric
  const activeConfig = useMemo(() => {
    switch (activeMetric) {
      case 'workout': {
        const workoutGoal = workoutData.dailySeries[0]?.goal || 400;
        return {
          title: 'Workouts & Burn',
          unit: workoutSubMetric === 'calories' ? 'kcal' : 'min',
          goalLabel: workoutSubMetric === 'calories' ? `${workoutGoal} kcal/day` : '45 min/day',
          colorStart: '#FF3366',
          colorEnd: '#FF6B8B',
          series: workoutData.dailySeries.map((d) => ({
            ...d,
            value: workoutSubMetric === 'calories' ? d.value : d.durationMin || 0,
            goal: workoutSubMetric === 'calories' ? (d.goal || workoutGoal) : 45,
          })),
        };
      }
      case 'nutrition':
        return {
          title: 'Nutrition Intake',
          unit: 'kcal',
          goalLabel: `${nutritionData.targetCalories.toLocaleString()} kcal/day`,
          colorStart: '#30D158',
          colorEnd: '#34C759',
          series: nutritionData.dailySeries,
        };
      case 'water':
        return {
          title: 'Water Hydration',
          unit: 'ml',
          goalLabel: `${waterData.dailyGoalMl.toLocaleString()} ml/day`,
          colorStart: '#0FB6EB',
          colorEnd: '#64D2FF',
          series: waterData.dailySeries,
        };
    }
  }, [activeMetric, workoutSubMetric, workoutData, nutritionData, waterData]);

  // Chart Dimensions & Geometry (full width directly on main background)
  const screenWidth = Dimensions.get('window').width;
  const chartWidth = Math.max(screenWidth - 36, 280);
  const chartHeight = 195;
  const paddingBottom = 28;
  const paddingTop = 26;
  const usableHeight = chartHeight - paddingBottom - paddingTop;

  const series = activeConfig.series;
  const rawValues = series.map((s) => s.value);
  const maxGoal = series[0]?.goal || 1;
  const maxVal = Math.max(...rawValues, maxGoal * 1.15, 1);

  const count = series.length;
  const stepX = chartWidth / count;
  const barWidth = selectedPeriod === '7d' ? 18 : selectedPeriod === '30d' ? 6 : 2.5;

  const selectedPoint = selectedBarIndex !== null && series[selectedBarIndex] ? series[selectedBarIndex] : null;

  // Smoothly animate the white selection ring gliding between bars
  useEffect(() => {
    if (selectedBarIndex === null || !series[selectedBarIndex]) {
      hasRingBeenPlacedRef.current = false;
      Animated.timing(ringOpacityAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: false,
      }).start();
      return;
    }

    const item = series[selectedBarIndex]!;
    const barHeight = Math.max((item.value / maxVal) * usableHeight, barWidth);
    const actualH = item.value > 0 ? barHeight + 3 : 6.5;
    const targetX = selectedBarIndex * stepX + (stepX - barWidth) / 2 - 1.5;
    const targetY =
      (item.value > 0
        ? paddingTop + usableHeight - barHeight
        : paddingTop + usableHeight - 3.5) - 1.5;

    if (!hasRingBeenPlacedRef.current) {
      hasRingBeenPlacedRef.current = true;
      ringXAnim.setValue(targetX);
      ringYAnim.setValue(targetY);
      ringHeightAnim.setValue(actualH);
      Animated.timing(ringOpacityAnim, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    } else {
      Animated.parallel([
        Animated.spring(ringXAnim, {
          toValue: targetX,
          damping: 22,
          stiffness: 280,
          mass: 0.75,
          useNativeDriver: false,
        }),
        Animated.spring(ringYAnim, {
          toValue: targetY,
          damping: 22,
          stiffness: 280,
          mass: 0.75,
          useNativeDriver: false,
        }),
        Animated.spring(ringHeightAnim, {
          toValue: actualH,
          damping: 22,
          stiffness: 280,
          mass: 0.75,
          useNativeDriver: false,
        }),
        Animated.timing(ringOpacityAnim, {
          toValue: 1,
          duration: 140,
          useNativeDriver: false,
        }),
      ]).start();
    }
  }, [
    selectedBarIndex,
    series,
    maxVal,
    usableHeight,
    barWidth,
    stepX,
    paddingTop,
    ringXAnim,
    ringYAnim,
    ringHeightAnim,
    ringOpacityAnim,
  ]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#FFFFFF"
            colors={['#FFFFFF']}
          />
        }
      >
        {/* Header: Back Button, Title, and Demo Data Toggle */}
        <Pressable
          style={styles.backgroundTapArea}
          onPress={() => {
            if (selectedBarIndex !== null) {
              setSelectedBarIndex(null);
              animateReadoutSwap();
            }
          }}
        >
        <View style={styles.headerRow}>
          <BackButton
            color="#FFFFFF"
            onPress={handleGoBack}
            accessibilityLabel="Go back"
          />
          <Text style={styles.headerTitle}>Progress</Text>
        </View>

        {/* Primary Metric Filter Segmented Control with Smooth Sliding Pill */}
        <View
          style={styles.metricSegmentedRow}
          onLayout={(e) => setSegmentTrackWidth(e.nativeEvent.layout.width)}
        >
          {segmentTrackWidth > 0 && (() => {
            const innerWidth = segmentTrackWidth - 6; // minus horizontal padding (3 + 3)
            const pillWidth = innerWidth / METRIC_TABS.length;
            const translateX = tabSlideAnim.interpolate({
              inputRange: [0, 1, 2],
              outputRange: [0, pillWidth, pillWidth * 2],
            });
            return (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.metricSlidingIndicator,
                  {
                    width: pillWidth,
                    transform: [{ translateX }],
                  },
                ]}
              />
            );
          })()}

          {METRIC_TABS.map((tab) => {
            const isSelected = activeMetric === tab.id;
            const Icon = tab.icon;
            return (
              <TouchableOpacity
                key={tab.id}
                style={styles.metricSegmentPill}
                onPress={() => handleMetricSelect(tab.id)}
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={`${tab.label} metric tab`}
                accessibilityState={isSelected ? { selected: true } : {}}
              >
                <Icon
                  size={16}
                  color={isSelected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.50)'}
                  strokeWidth={2.2}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.metricSegmentText, isSelected && styles.metricSegmentTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Period & Sub-metric Filter Controls */}
        <View style={styles.periodRow}>
          <View style={styles.glideSelectFilterRow}>
            <GlideSelect
              options={[
                { value: '7d', label: '7 Days', tag: 'Weekly' },
                { value: '30d', label: '30 Days', tag: 'Monthly' },
                { value: '90d', label: '90 Days', tag: 'Quarter' },
              ]}
              value={selectedPeriod}
              onChange={(val) => handlePeriodSelect(val as PeriodType)}
              size="sm"
              menuWidth={170}
              ariaLabel="Time range filter"
            />

            {activeMetric === 'workout' && (
              <GlideSelect
                options={[
                  { value: 'calories', label: 'Calories', tag: 'Burn' },
                  { value: 'duration', label: 'Duration', tag: 'Time' },
                ]}
                value={workoutSubMetric}
                onChange={(val) => {
                  try {
                    Haptics.selectionAsync();
                  } catch {}
                  setWorkoutSubMetric(val as 'calories' | 'duration');
                  setSelectedBarIndex(null);
                }}
                size="sm"
                menuWidth={170}
                ariaLabel="Workout metric toggle"
              />
            )}
          </View>
        </View>

        {error ? <ErrorCard message={error} onRetry={() => loadData(true)} /> : null}

        {isLoading ? (
          <View style={{ marginTop: spacing.md }}>
            <WorkoutCardSkeleton />
            <WorkoutCardSkeleton />
          </View>
        ) : (
          <>
            {/* Analytics laid directly on the main background (no card box) */}
            <Animated.View
              style={[
                styles.chartSection,
                {
                  opacity: contentFadeAnim,
                  transform: [{ translateX: contentShiftAnim }],
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.chartCardHeader,
                  {
                    opacity: readoutFadeAnim,
                    transform: [{ translateY: readoutShiftYAnim }],
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.chartOverlineRow}>
                    <Text style={styles.chartCardOverline}>
                      {selectedPoint
                        ? new Date(selectedPoint.dateKey).toLocaleDateString(undefined, {
                            weekday: 'long',
                            month: 'short',
                            day: 'numeric',
                          })
                        : activeMetric === 'workout'
                        ? workoutSubMetric === 'duration'
                          ? 'Your average workout time'
                          : 'Your average burn per day'
                        : activeMetric === 'nutrition'
                        ? 'Your average eaten per day'
                        : 'Your average water per day'}
                    </Text>
                    {selectedPoint && (
                      <TouchableOpacity
                        onPress={() => {
                          playClickSound();
                          setSelectedBarIndex(null);
                          animateReadoutSwap();
                        }}
                        style={styles.clearSelectionBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel="Clear selection"
                      >
                        <X size={12} color="#FFFFFF" strokeWidth={2.4} />
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.chartValueRow}>
                    <Text style={styles.chartCardBigVal}>
                      {selectedPoint
                        ? activeMetric === 'water'
                          ? (selectedPoint.value / 1000).toFixed(1)
                          : selectedPoint.value.toLocaleString()
                        : activeMetric === 'workout'
                        ? workoutSubMetric === 'duration'
                          ? Math.round(workoutData.totalDurationMin / Math.max(series.length, 1)).toLocaleString()
                          : workoutData.dailyAvgCalories.toLocaleString()
                        : activeMetric === 'nutrition'
                        ? nutritionData.dailyAvgCalories.toLocaleString()
                        : (waterData.dailyAvgMl / 1000).toFixed(1)}
                    </Text>
                    <Text style={styles.chartCardUnit}>
                      {activeMetric === 'water'
                        ? selectedPoint
                          ? 'L'
                          : 'L a day'
                        : activeMetric === 'workout' && workoutSubMetric === 'duration'
                        ? selectedPoint
                          ? 'min'
                          : 'min a day'
                        : selectedPoint
                        ? 'calories'
                        : 'calories a day'}
                    </Text>
                  </View>

                  <Text style={styles.chartCardSubtext}>
                    {selectedPoint
                      ? `That’s ${Math.round((selectedPoint.value / (selectedPoint.goal || 1)) * 100)}% of your daily goal`
                      : activeMetric === 'water'
                      ? `Daily goal: ${(waterData.dailyGoalMl / 1000).toFixed(1)} L`
                      : activeMetric === 'nutrition'
                      ? `Daily goal: ${nutritionData.targetCalories.toLocaleString()} calories`
                      : `Daily goal: ${activeConfig.goalLabel.replace('/day', '').replace('kcal', 'calories')}`}
                  </Text>
                </View>
              </Animated.View>

              {/* Svg Interactive Graph */}
              <View style={styles.svgContainer}>
                <Svg width={chartWidth} height={chartHeight}>
                  <Defs>
                    <SvgLinearGradient id="barGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                      <Stop offset="0%" stopColor={activeConfig.colorStart} stopOpacity={1} />
                      <Stop offset="100%" stopColor={activeConfig.colorEnd} stopOpacity={0.85} />
                    </SvgLinearGradient>
                  </Defs>

                  {/* Target Goal Dotted Line */}
                  {maxGoal > 0 && (
                    <>
                      <Line
                        x1={0}
                        y1={paddingTop + usableHeight - (maxGoal / maxVal) * usableHeight}
                        x2={chartWidth}
                        y2={paddingTop + usableHeight - (maxGoal / maxVal) * usableHeight}
                        stroke="rgba(255, 255, 255, 0.16)"
                        strokeWidth={1}
                        strokeDasharray="4, 4"
                      />
                      <SvgText
                        x={chartWidth - 2}
                        y={paddingTop + usableHeight - (maxGoal / maxVal) * usableHeight - 6}
                        fill="rgba(255, 255, 255, 0.45)"
                        fontSize="11"
                        fontWeight="600"
                        textAnchor="end"
                      >
                        Goal
                      </SvgText>
                    </>
                  )}

                  {/* Chart Bars */}
                  {series.map((item, index) => {
                    const x = index * stepX + (stepX - barWidth) / 2;
                    const barHeight = Math.max((item.value / maxVal) * usableHeight, barWidth);
                    const y = paddingTop + usableHeight - barHeight;
                    const isSelected = selectedBarIndex === index;

                    // Label render decision for 30d/90d
                    const shouldRenderLabel =
                      selectedPeriod === '7d' ||
                      (selectedPeriod === '30d' && (index === 0 || index === 7 || index === 14 || index === 21 || index === 29)) ||
                      (selectedPeriod === '90d' && index % 14 === 0);

                    return (
                      <React.Fragment key={item.dateKey}>
                        {/* Subtle background track capsule */}
                        <Rect
                          x={x}
                          y={paddingTop}
                          width={barWidth}
                          height={usableHeight}
                          rx={barWidth / 2}
                          ry={barWidth / 2}
                          fill="rgba(255, 255, 255, 0.03)"
                        />

                        {/* Active Bar or Baseline Indicator */}
                        {item.value > 0 ? (
                          <Rect
                            x={x}
                            y={y}
                            width={barWidth}
                            height={barHeight}
                            rx={barWidth / 2}
                            ry={barWidth / 2}
                            fill="url(#barGradient)"
                            opacity={isSelected || selectedBarIndex === null ? 1 : 0.35}
                          />
                        ) : (
                          <Rect
                            x={x}
                            y={paddingTop + usableHeight - 3.5}
                            width={barWidth}
                            height={3.5}
                            rx={1.75}
                            ry={1.75}
                            fill="rgba(255, 255, 255, 0.12)"
                            opacity={isSelected || selectedBarIndex === null ? 1 : 0.4}
                          />
                        )}

                        {/* X-Axis Day Label */}
                        {shouldRenderLabel && (
                          <SvgText
                            x={x + barWidth / 2}
                            y={chartHeight - 6}
                            fill={isSelected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.45)'}
                            fontSize={selectedPeriod === '7d' ? '12' : '9'}
                            fontWeight={isSelected ? '700' : '500'}
                            textAnchor="middle"
                          >
                            {item.label}
                          </SvgText>
                        )}
                      </React.Fragment>
                    );
                  })}
                </Svg>

                {/* Animated Sliding White Selection Ring */}
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    width: chartWidth,
                    height: chartHeight,
                  }}
                >
                  <Animated.View
                    style={{
                      position: 'absolute',
                      left: ringXAnim,
                      top: ringYAnim,
                      width: barWidth + 3,
                      height: ringHeightAnim,
                      borderRadius: (barWidth + 3) / 2,
                      borderWidth: 1.5,
                      borderColor: '#FFFFFF',
                      opacity: ringOpacityAnim,
                    }}
                  />
                </View>

                {/* Transparent Full-Height Touch Overlays for Native Haptic Taps */}
                <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                  <View style={{ flexDirection: 'row', width: chartWidth, height: chartHeight }}>
                    {series.map((item, index) => (
                      <TouchableOpacity
                        key={`touch-${item.dateKey}`}
                        style={{ flex: 1, height: chartHeight }}
                        onPress={() => {
                          playClickSound();
                          try {
                            Haptics.selectionAsync();
                          } catch {}
                          setSelectedBarIndex(index === selectedBarIndex ? null : index);
                          animateReadoutSwap();
                        }}
                        activeOpacity={0.7}
                        hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.label}: ${item.value} ${activeConfig.unit}`}
                      />
                    ))}
                  </View>
                </View>
              </View>

              {/* Simple plain-English hint below chart */}
              <Text style={styles.chartFriendlyHint}>
                {selectedPoint
                  ? 'Tap anywhere outside to go back to your average.'
                  : activeMetric === 'workout'
                  ? workoutData.totalCount > 0
                    ? `You finished ${workoutData.totalCount} workout${workoutData.totalCount === 1 ? '' : 's'} and hit your goal on ${workoutData.goalMetDays} of ${series.length} days.`
                    : 'No workouts logged yet. Tap any bar to check a day.'
                  : activeMetric === 'nutrition'
                  ? nutritionData.recentLogs.length > 0
                    ? `You logged ${nutritionData.recentLogs.length} meal${nutritionData.recentLogs.length === 1 ? '' : 's'} and hit your goal on ${nutritionData.goalMetDays} of ${series.length} days.`
                    : 'No meals logged yet. Tap any bar to check a day.'
                  : waterData.recentLogs.length > 0
                  ? `You hit your water goal on ${waterData.goalMetDays} of ${series.length} days.`
                  : 'No water logged yet. Tap any bar to check a day.'}
              </Text>
            </Animated.View>
          </>
        )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 110,
  },
  backgroundTapArea: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 4,
    paddingBottom: 14,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#FFFFFF',
    fontFamily: APPLE_FONT_FAMILY,
  },

  // Primary Metric Segmented Control
  metricSegmentedRow: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    padding: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    marginBottom: 12,
  },
  metricSlidingIndicator: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: 11,
    backgroundColor: '#FF3366',
    shadowColor: '#FF3366',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 3,
  },
  metricSegmentPill: {
    flex: 1,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    zIndex: 1,
  },
  metricSegmentText: {
    fontSize: 13,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.60)',
  },
  metricSegmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // Period Row with GlideSelect
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginBottom: 14,
    zIndex: 10,
  },
  glideSelectFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  // Analytics laid directly on the main black background (no container card)
  chartSection: {
    backgroundColor: 'transparent',
    paddingTop: 14,
    paddingBottom: 16,
    marginBottom: 14,
  },
  chartCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  chartOverlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chartCardOverline: {
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.65)',
    fontFamily: typography.fonts.body,
  },
  chartFriendlyHint: {
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.48)',
    textAlign: 'center',
    marginTop: 18,
    paddingHorizontal: 8,
    fontFamily: typography.fonts.body,
  },
  clearSelectionBtn: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 4,
    marginBottom: 4,
  },
  chartCardBigVal: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  chartCardUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.60)',
    fontFamily: typography.fonts.body,
  },
  chartCardSubtext: {
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.55)',
    fontFamily: typography.fonts.body,
  },
  targetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  targetBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: typography.fonts.headingBold,
    letterSpacing: 0.2,
  },
  svgContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginTop: 6,
  },

  // Primary Metrics: 2-Card Balanced Grid
  metricsTwoColRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  metricBigCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  metricCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  metricIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricCardTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.60)',
    letterSpacing: 0.6,
  },
  metricCardValue: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  metricCardSubtitle: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.45)',
    fontWeight: '500',
  },

  // Apple Trend Insights Card
  trendInsightCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    padding: 16,
    marginBottom: 16,
  },
  trendInsightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  trendInsightIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(162, 139, 234, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendInsightTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: typography.fonts.headingBold,
    letterSpacing: 0.2,
  },
  trendInsightBody: {
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.65)',
    fontFamily: typography.fonts.body,
  },
});
