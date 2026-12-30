import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  TextInput, FlatList, KeyboardAvoidingView, Platform,
  Animated, Easing, Modal, Dimensions, Image, Pressable, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { ArrowUp, Bot, Menu, Plus, Trash2, X, Mic, SquarePen, Clock, Square, Sparkles, Dumbbell, Target, Flame } from '../components/icons';
import { BackButton } from '../components/BackButton';
import * as Haptics from 'expo-haptics';
import { colors, typography, borderRadius } from '../theme';
import { getDatabase } from '../db/connection';
import * as Crypto from 'expo-crypto';
import { apiClient } from '../api/client';
import { useAuthStore } from '../store/authStore';
import * as Speech from 'expo-speech';
import { playClickSound } from '../services/soundService';
import { TypewriterText } from '../components/TypewriterText';
import { RainbowGlowWrapper } from '../components/RainbowGlowWrapper';
import { AudioFrequencyWave } from '../components/AudioFrequencyWave';
import { LatticeLoader } from '../components/LatticeLoader';
import { calculateDailyCalorieTarget, resolveAge } from '../utils/nutritionCalculator';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SIDEBAR_WIDTH = Math.min(320, Math.round(SCREEN_WIDTH * 0.82));
const APPLE_FONT_FAMILY = Platform.OS === 'web'
  ? "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"
  : 'Manrope-Regular';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface ChatSession {
  sessionId: string;
  title: string;
  lastActivity: string;
  messageCount: number;
}

// ─── Full health/fitness context sent to the AI Coach ──────────────────────
interface UserHealthContext {
  // Body metrics
  weight_kg: number | null;
  height_cm: number | null;
  gender: string | null;
  age: number | null;
  bmi: number | null;
  fitness_goal: string | null;
  // Training preferences
  weekly_workout_goal: number;
  intensity: string;
  // Nutrition — today
  daily_calorie_target: number | null;
  calories_consumed_today: number;
  protein_g_today: number;
  carbs_g_today: number;
  fat_g_today: number;
  meals_logged_today: string[];
  // Water — today
  water_intake_ml_today: number;
  water_target_ml: number | null;
  // Workout history
  recent_workouts: { title: string; date: string; calories_burned: number }[];
  workouts_this_week: number;
  current_streak_days: number;
}

function localDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Gather the user's full health & fitness snapshot from SQLite + auth store.
 * Runs on screen focus and before each message so the AI always has the latest numbers.
 */
async function gatherUserHealthContext(
  user: {
    weight_kg?: number;
    height_cm?: number;
    gender?: string;
    birthdate?: string;
    fitness_goal?: string;
    daily_calorie_target?: number;
  } | null,
): Promise<UserHealthContext> {
  const db = await getDatabase();
  const dateKey = localDateKey();

  // 1. Preferences
  const prefs = await db.getFirstAsync<{
    weight_kg: number | null;
    weekly_workout_goal: number;
    intensity: string;
    fitness_goal: string | null;
    daily_nutrition_target_calories: number | null;
  }>(
    'SELECT weight_kg, weekly_workout_goal, intensity, fitness_goal, daily_nutrition_target_calories FROM Preferences WHERE id = ?',
    ['default']
  );

  // 2. Body metrics — prefer user profile from auth store, fallback to Preferences
  const weight = user?.weight_kg ?? prefs?.weight_kg ?? 70;
  const height = user?.height_cm ?? 175;
  const gender = user?.gender ?? 'male';
  const age = user?.birthdate ? resolveAge({ birthdate: user.birthdate }) : null;
  const bmi = +(weight / ((height / 100) ** 2)).toFixed(1);

  // Active fitness goal from user profile takes strict priority over SQLite defaults
  const fitnessGoal = user?.fitness_goal || prefs?.fitness_goal || 'lose_fat';

  // Sync Preferences in SQLite if user has a defined fitness goal
  if (user?.fitness_goal && user.fitness_goal !== prefs?.fitness_goal) {
    try {
      await db.runAsync('UPDATE Preferences SET fitness_goal = ? WHERE id = ?', [user.fitness_goal, 'default']);
    } catch {}
  }

  // 3. Calorie target — exact parity with DashboardScreen & NutritionScreen
  let dailyCalorieTarget: number | null = null;
  if (user?.daily_calorie_target && user.daily_calorie_target > 0) {
    dailyCalorieTarget = user.daily_calorie_target;
  } else if (weight && height) {
    try {
      const result = calculateDailyCalorieTarget({
        weightKg: weight,
        heightCm: height,
        gender: gender || 'male',
        birthdate: user?.birthdate,
        fitnessGoal: fitnessGoal,
      });
      dailyCalorieTarget = result.targetCalories;
      try {
        await db.runAsync(
          `UPDATE Preferences SET daily_nutrition_target_calories = ?, fitness_goal = ? WHERE id = 'default'`,
          [dailyCalorieTarget, fitnessGoal]
        );
      } catch {}
    } catch { /* graceful fallback */ }
  } else if (prefs?.daily_nutrition_target_calories && prefs.daily_nutrition_target_calories > 0) {
    dailyCalorieTarget = prefs.daily_nutrition_target_calories;
  }

  // 4. Today's nutrition totals
  const nutritionRow = await db.getFirstAsync<{
    total_cal: number; total_p: number; total_c: number; total_f: number;
  }>(
    `SELECT COALESCE(SUM(calories),0) as total_cal,
            COALESCE(SUM(protein_g),0) as total_p,
            COALESCE(SUM(carbs_g),0) as total_c,
            COALESCE(SUM(fat_g),0) as total_f
     FROM NutritionEntry WHERE date_key = ?`, [dateKey]
  );

  const mealsLogged = await db.getAllAsync<{ meal_type: string }>(
    `SELECT DISTINCT meal_type FROM NutritionEntry WHERE date_key = ?`, [dateKey]
  );

  // 5. Today's water intake
  const waterRow = await db.getFirstAsync<{ total_ml: number }>(
    `SELECT COALESCE(SUM(amount_ml),0) as total_ml FROM WaterIntakeEntry WHERE date_key = ?`,
    [dateKey]
  );
  const intensityStr = prefs?.intensity ?? 'moderate';
  const waterTarget = weight
    ? Math.round(weight * 35) + (intensityStr.toUpperCase() === 'HIGH' ? 500 : 0)
    : null;

  // 6. Recent workouts (last 7 days, max 5)
  const recentWorkouts = await db.getAllAsync<{
    workout_title: string; completed_at: string; calories_burned: number;
  }>(
    `SELECT workout_title, completed_at, calories_burned
     FROM ProgressEntry
     WHERE completed_at >= date('now', '-7 days')
     ORDER BY completed_at DESC LIMIT 5`
  );

  // 7. Workouts completed this week
  const weekCountRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM ProgressEntry
     WHERE completed_at >= date('now', 'weekday 0', '-6 days')`
  );

  // 8. Streak — count consecutive days with at least 1 workout
  let streak = 0;
  try {
    const streakRows = await db.getAllAsync<{ d: string }>(
      `SELECT DISTINCT date(completed_at) as d FROM ProgressEntry ORDER BY d DESC LIMIT 60`
    );
    if (streakRows.length > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (let i = 0; i < streakRows.length; i++) {
        const expected = new Date(today);
        expected.setDate(expected.getDate() - i);
        const expectedStr = `${expected.getFullYear()}-${String(expected.getMonth() + 1).padStart(2, '0')}-${String(expected.getDate()).padStart(2, '0')}`;
        if (streakRows[i]?.d === expectedStr) {
          streak++;
        } else {
          break;
        }
      }
    }
  } catch { /* streak is a nice-to-have, don't fail the whole context */ }

  return {
    weight_kg: weight,
    height_cm: height,
    gender,
    age,
    bmi,
    fitness_goal: fitnessGoal,
    weekly_workout_goal: prefs?.weekly_workout_goal ?? 5,
    intensity: intensityStr,
    daily_calorie_target: dailyCalorieTarget,
    calories_consumed_today: nutritionRow?.total_cal ?? 0,
    protein_g_today: Math.round(nutritionRow?.total_p ?? 0),
    carbs_g_today: Math.round(nutritionRow?.total_c ?? 0),
    fat_g_today: Math.round(nutritionRow?.total_f ?? 0),
    meals_logged_today: mealsLogged.map(m => m.meal_type),
    water_intake_ml_today: waterRow?.total_ml ?? 0,
    water_target_ml: waterTarget,
    recent_workouts: recentWorkouts.map(w => ({
      title: w.workout_title ?? 'Workout',
      date: w.completed_at,
      calories_burned: w.calories_burned,
    })),
    workouts_this_week: weekCountRow?.cnt ?? 0,
    current_streak_days: streak,
  };
}

const GREETING_VARIANTS = [
  (name: string) => `The floor is yours, ${name}`,
  (name: string) => `The mic is yours, ${name}`,
  (name: string) => `Ready when you are, ${name}`,
  (name: string) => `What are we crushing today, ${name}?`,
  (name: string) => `The barbell is yours, ${name}`,
  (name: string) => `Locked in and ready, ${name}`,
  (name: string) => `How can I coach you today, ${name}?`,
  (name: string) => `Let's make progress, ${name}`,
];

interface SuggestedQuestion {
  id: string;
  title: string;
  icon: React.ComponentType<any>;
}

const SUGGESTED_QUESTIONS: SuggestedQuestion[] = [
  {
    id: 'protein',
    title: 'How much protein do I need today?',
    icon: Sparkles,
  },
  {
    id: 'split',
    title: 'Build a 4-day muscle workout split',
    icon: Dumbbell,
  },
  {
    id: 'squat',
    title: 'How can I improve my squat depth?',
    icon: Target,
  },
  {
    id: 'meals',
    title: 'Healthy pre-workout snack ideas',
    icon: Flame,
  },
];

// Clean any asterisks and markdown header hashes from AI responses
// (* bullets -> •, **bold** -> clean text, lone * -> stripped, ## headings -> clean text)
const cleanMessageText = (raw: string): string => {
  if (!raw) return '';
  return raw
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/\*/g, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/#{2,}/g, '')
    .trim();
};

/**
 * Context-aware on-device AI Coach fallback so the app answers every fitness,
 * nutrition, workout, and form question reliably even offline or on 4G without
 * a reachable local backend server.
 */
function buildOfflineCoachReply(question: string, ctx: UserHealthContext): string {
  const q = question.toLowerCase();
  const weight = ctx.weight_kg || 70;
  const calTarget = ctx.daily_calorie_target || 2200;
  const calRemaining = Math.max(0, calTarget - ctx.calories_consumed_today);
  const proteinMin = Math.round(weight * 1.6);
  const proteinMax = Math.round(weight * 2.2);
  const proteinTarget = Math.round(weight * 1.8);
  const proteinRemaining = Math.max(0, proteinTarget - ctx.protein_g_today);
  const waterTarget = ctx.water_target_ml || Math.round(weight * 35);
  const goalLabel = (ctx.fitness_goal || 'build_muscle').replace(/_/g, ' ');

  if (/\b(protein|macro|macros)\b/.test(q)) {
    return [
      `Based on your ${weight} kg body weight and ${goalLabel} goal, aim for ${proteinMin}–${proteinMax}g of protein per day (sweet spot: ~${proteinTarget}g).`,
      `• Logged today: ${ctx.protein_g_today}g protein (${proteinRemaining}g remaining to hit ${proteinTarget}g).`,
      `• Spread it across 3–4 meals of 30–45g each (chicken breast, eggs, Greek yogurt, lean beef, tuna, tofu, or whey).`,
      `• Tip: Prioritize a high-protein meal within 2 hours after training to maximize muscle protein synthesis.`,
    ].join('\n');
  }

  if (/\b(calor|deficit|surplus|bulk|cut|lose fat|lose weight|weight loss|bmi)\b/.test(q)) {
    return [
      `Your calibrated daily calorie target is ${calTarget} kcal (BMI: ${ctx.bmi ?? 'N/A'}, goal: ${goalLabel}).`,
      `• Consumed today: ${ctx.calories_consumed_today} kcal (${calRemaining} kcal left today).`,
      `• Macros logged: ${ctx.protein_g_today}g protein • ${ctx.carbs_g_today}g carbs • ${ctx.fat_g_today}g fat.`,
      `• For steady progress: stay within ±100 kcal of your target, keep protein near ${proteinTarget}g, and hit 7,000–10,000 steps daily.`,
    ].join('\n');
  }

  if (/\b(split|routine|program|schedule|4-day|4 day|3-day|5-day|push pull|upper lower)\b/.test(q)) {
    return [
      `Here is a balanced 4-Day Upper / Lower Hypertrophy Split:`,
      `• Day 1 — Upper A (Strength): Barbell Bench Press 4×6–8, Bent-Over Row 4×8–10, Overhead Press 3×8–10, Lat Pulldown 3×10–12, Face Pulls 3×15.`,
      `• Day 2 — Lower A (Quad Focus): Back Squat 4×6–8, Romanian Deadlift 3×8–10, Bulgarian Split Squat 3×10/leg, Standing Calf Raise 4×12–15.`,
      `• Day 3 — Rest / Active Recovery (walk + mobility).`,
      `• Day 4 — Upper B (Hypertrophy): Incline Dumbbell Press 4×8–12, Seated Cable Row 4×10–12, Lateral Raises 4×12–15, Bicep Curls 3×12, Tricep Pushdowns 3×12.`,
      `• Day 5 — Lower B (Posterior): Deadlift or Hip Thrust 4×6–8, Leg Press 3×10–12, Hamstring Curl 3×12, Hanging Leg Raises 3×12–15.`,
      `• Progression rule: When you hit the top of the rep range with clean form, add 2.5 kg next session.`,
    ].join('\n');
  }

  if (/\b(squat|depth|knee|ankle|hip)\b/.test(q)) {
    return [
      `To improve your squat depth safely and consistently:`,
      `• Ankle mobility: Do 2×10 knee-to-wall ankle dorsiflexion drills before squatting, or elevate your heels on 2.5 kg plates / squat shoes.`,
      `• Stance & toe angle: Try shoulder-width stance with toes pointed out 15–30° so your hips have room to drop between your knees.`,
      `• Brace first: Take a deep belly breath into your ribs, brace tight, and initiate by unlocking hips and knees together.`,
      `• Tempo practice: Add 3-second eccentric goblet squats (3×8) with a 2-second pause at the bottom to build control at full depth.`,
    ].join('\n');
  }

  if (/\b(pre-workout|pre workout|snack|before workout|post workout|post-workout|meal|eat|food)\b/.test(q)) {
    return [
      `Great pre-workout snack ideas (eat 45–90 minutes before training):`,
      `• Banana + 1 tbsp peanut butter or a scoop of whey (fast carbs + light protein).`,
      `• Greek yogurt with berries and honey (20g+ protein, easy digestion).`,
      `• Oatmeal with sliced banana and a pinch of salt (sustained energy + pump).`,
      `• 2 rice cakes with turkey slices or honey (light option if training in 30 mins).`,
      `• Keep fat and heavy fiber low right before lifting so your stomach feels light.`,
    ].join('\n');
  }

  if (/\b(water|hydrat|drink)\b/.test(q)) {
    const remainingWater = Math.max(0, waterTarget - ctx.water_intake_ml_today);
    return [
      `Your daily hydration target is ${waterTarget} ml based on your ${weight} kg body weight.`,
      `• Logged today: ${ctx.water_intake_ml_today} ml (${remainingWater} ml remaining).`,
      `• Aim for 500 ml upon waking, 500–750 ml during your workout, and steady sips with each meal.`,
    ].join('\n');
  }

  if (/\b(bench|chest|deadlift|back|shoulder|bicep|tricep|arm|leg|abs|core|cardio|hiit)\b/.test(q)) {
    return [
      `Here's how to get the most out of that muscle group:`,
      `• Start with 1–2 compound lifts for 3–4 sets of 6–10 reps (resting 2–3 minutes between heavy sets).`,
      `• Follow with 2–3 isolation exercises for 3 sets of 10–15 reps, controlling a 2–3 second lowering phase.`,
      `• Train each muscle group 2× per week (10–16 total hard sets/week) and stop 1–2 reps shy of failure (RPE 8–9).`,
      `• Want a specific exercise list or set/rep scheme? Tell me which equipment you have!`,
    ].join('\n');
  }

  if (/\b(sleep|recover|sore|rest|streak|progress|motivation)\b/.test(q)) {
    return [
      `Recovery is where muscle and strength actually grow:`,
      `• Target 7–9 hours of quality sleep and hit your ${proteinTarget}g daily protein goal.`,
      `• Light walking (20–30 min) and dynamic stretching speed up soreness recovery better than total bed rest.`,
      `• Your current weekly check-in: ${ctx.workouts_this_week} workouts this week and a ${ctx.current_streak_days}-day streak. Keep stacking consistent days!`,
    ].join('\n');
  }

  return [
    `Here is your GymFlow Coach game plan for "${question.trim()}":`,
    `• Daily target: ${calTarget} kcal (${calRemaining} kcal remaining) and ~${proteinTarget}g protein (${ctx.protein_g_today}g logged today).`,
    `• Hydration: ${ctx.water_intake_ml_today} / ${waterTarget} ml logged today.`,
    `• Training focus (${goalLabel}): Stick to progressive overload — track your weights and add 1–2 reps or 2.5 kg whenever a set feels controlled.`,
    `• Ask me specifically about protein, calories, a 4-day split, squat/bench/deadlift form, or pre-workout meals and I'll break it down step by step!`,
  ].join('\n');
}

// Retain active utterance reference to prevent Chrome garbage-collection pause
let currentUtterance: SpeechSynthesisUtterance | null = null;

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
    return window.speechSynthesis;
  }
  if (typeof global !== 'undefined' && (global as any).speechSynthesis) {
    return (global as any).speechSynthesis;
  }
  return null;
}

// Cache highest-quality natural human voice identifier for expo-speech on mobile
let cachedBestNativeVoice: string | undefined | null = null;

async function resolveNaturalNativeVoice(): Promise<string | undefined> {
  if (cachedBestNativeVoice !== null) {
    return cachedBestNativeVoice || undefined;
  }
  try {
    if (Speech && typeof Speech.getAvailableVoicesAsync === 'function') {
      const voices = await Speech.getAvailableVoicesAsync();
      const englishVoices = (voices || []).filter((v) =>
        String(v.language || '').toLowerCase().startsWith('en')
      );

      // Prefer neural / network / enhanced human-sounding voices over basic robotic TTS
      const preferred =
        englishVoices.find((v) => /network|neural|natural|enhanced|premium/i.test(`${v.identifier} ${v.name}`)) ||
        englishVoices.find((v) => /en-us-x-(tpf|sfg|iom|iol|iob|tpd)/i.test(String(v.identifier || ''))) ||
        englishVoices.find((v) => /samantha|ava|allison|alex|karen|daniel|aria|jenny|guy/i.test(String(v.name || ''))) ||
        englishVoices.find((v) => String(v.quality || '').toLowerCase() === 'enhanced') ||
        englishVoices.find((v) => String(v.language || '').toLowerCase() === 'en-us') ||
        englishVoices[0];

      cachedBestNativeVoice = preferred?.identifier || '';
      return preferred?.identifier;
    }
  } catch {
    cachedBestNativeVoice = '';
  }
  return undefined;
}

function speakWithWebSpeech(
  text: string,
  onStart?: () => void,
  onEnd?: () => void
) {
  // Clean formatting and add natural conversational pauses at bullet/line breaks
  const speechCleaned = text
    .replace(/•\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/[*_#`~>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!speechCleaned) {
    onEnd?.();
    return;
  }

  // Set speaking active immediately so UI responds without waiting for audio hardware latency
  onStart?.();

  // 1. Web Speech Synthesis (standard web browser & Jest test environment)
  const synth = getSpeechSynthesis();
  if (synth) {
    try {
      synth.cancel();
      currentUtterance = null;

      const utterance = new SpeechSynthesisUtterance(speechCleaned);
      utterance.lang = 'en-US';
      utterance.rate = 0.96;
      utterance.pitch = 1.02;
      utterance.volume = 1.0;

      const voices = synth.getVoices ? synth.getVoices() : [];
      if (voices && voices.length > 0) {
        const preferred =
          voices.find(
            (v) =>
              (v.lang === 'en-US' || v.lang.startsWith('en')) &&
              /Natural|Online|Neural|Google US English|Aria|Jenny|Ava|Samantha|Daniel/i.test(v.name)
          ) || voices.find((v) => v.lang.startsWith('en'));

        if (preferred) {
          utterance.voice = preferred;
        }
      }

      utterance.onstart = () => {
        onStart?.();
      };

      utterance.onend = () => {
        currentUtterance = null;
        onEnd?.();
      };

      utterance.onerror = (e) => {
        console.warn('[AiCoach] Speech synthesis error:', e);
        currentUtterance = null;
        onEnd?.();
      };

      currentUtterance = utterance;
      synth.speak(utterance);
      return;
    } catch (err) {
      console.warn('[AiCoach] synth.speak failed:', err);
    }
  }

  // 2. Native expo-speech with best available neural/enhanced human voice
  try {
    if (Speech && typeof Speech.speak === 'function') {
      try {
        Speech.stop();
      } catch {}
      void resolveNaturalNativeVoice().then((voiceId) => {
        try {
          Speech.speak(speechCleaned, {
            language: 'en-US',
            ...(voiceId ? { voice: voiceId } : {}),
            pitch: 1.02,
            rate: 0.96,
            onStart: () => onStart?.(),
            onDone: () => onEnd?.(),
            onStopped: () => onEnd?.(),
            onError: (err) => {
              console.warn('[AiCoach] Speech error:', err);
              onEnd?.();
            },
          });
        } catch {
          onEnd?.();
        }
      });
      return;
    }
  } catch (err) {
    console.warn('[AiCoach] Speech.speak failed:', err);
  }

  // Fallback if neither was able to speak
  onEnd?.();
}

function cancelWebSpeech(onCancelled?: () => void) {
  // Cancel Web Speech API
  const synth = getSpeechSynthesis();
  if (synth) {
    try {
      synth.cancel();
      currentUtterance = null;
    } catch {}
  }

  // Cancel expo-speech
  try {
    if (Speech && typeof Speech.stop === 'function') {
      Speech.stop();
    }
  } catch {}

  onCancelled?.();
}

const formatSessionTime = (isoString: string): string => {
  try {
    const d = new Date(isoString);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
};



// ── Miniature bouncing audio waveform bars for active speech feedback ───────
const SpeakingWaveBars: React.FC<{ color?: string }> = ({ color = '#FF453A' }) => {
  const bar1 = useRef(new Animated.Value(0.3)).current;
  const bar2 = useRef(new Animated.Value(0.7)).current;
  const bar3 = useRef(new Animated.Value(0.4)).current;
  const bar4 = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    const pulse = (val: Animated.Value, minVal: number, maxVal: number, duration: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: maxVal,
            duration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: minVal,
            duration,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
    };

    const a1 = pulse(bar1, 0.25, 1.0, 320);
    const a2 = pulse(bar2, 0.35, 1.0, 410);
    const a3 = pulse(bar3, 0.2, 0.95, 280);
    const a4 = pulse(bar4, 0.3, 0.85, 450);

    a1.start();
    a2.start();
    a3.start();
    a4.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
      a4.stop();
    };
  }, [bar1, bar2, bar3, bar4]);

  return (
    <View style={styles.speakingBarsRow}>
      {[bar1, bar2, bar3, bar4].map((anim, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.speakingBar,
            {
              backgroundColor: color,
              transform: [{ scaleY: anim }],
            },
          ]}
        />
      ))}
    </View>
  );
};

// ── Smooth animated bubble for newly submitted user sentences ──────────────
interface AnimatedUserBubbleProps {
  item: ChatMsg;
  isEntering: boolean;
  onEnterComplete: () => void;
  onScrollToBottom: () => void;
}

const AnimatedUserBubble: React.FC<AnimatedUserBubbleProps> = ({
  item,
  isEntering,
  onEnterComplete,
  onScrollToBottom,
}) => {
  const enterAnim = useRef(new Animated.Value(isEntering ? 0 : 1)).current;

  useEffect(() => {
    if (isEntering) {
      Animated.timing(enterAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [isEntering, enterAnim]);

  const translateY = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });

  const scale = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.93, 1],
  });

  const opacity = enterAnim.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0, 0.75, 1],
  });

  return (
    <Animated.View
      style={[
        styles.bubbleRow,
        styles.bubbleRowUser,
        isEntering && {
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <View style={[styles.bubble, styles.bubbleUser]}>
        {isEntering ? (
          <TypewriterText
            text={cleanMessageText(item.content)}
            speed={8}
            chunkSize={3}
            hideCursor={true}
            style={[styles.bubbleText, styles.bubbleTextUser]}
            onUpdate={onScrollToBottom}
            onComplete={onEnterComplete}
          />
        ) : (
          <Text style={[styles.bubbleText, styles.bubbleTextUser]}>
            {cleanMessageText(item.content)}
          </Text>
        )}
        <Text style={[styles.bubbleTime, styles.bubbleTimeUser]}>
          {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    </Animated.View>
  );
};

// ── Smooth animated bubble for AI Coach responses ──────────────────────────
interface AnimatedAiBubbleProps {
  item: ChatMsg;
  isTyping: boolean;
  isSpeaking?: boolean;
  onStopSpeaking?: () => void;
  onTypeComplete: () => void;
  onScrollToBottom: () => void;
}

const AnimatedAiBubble: React.FC<AnimatedAiBubbleProps> = ({
  item,
  isTyping,
  isSpeaking,
  onStopSpeaking,
  onTypeComplete,
  onScrollToBottom,
}) => {
  const enterAnim = useRef(new Animated.Value(isTyping ? 0 : 1)).current;

  useEffect(() => {
    if (isTyping) {
      Animated.timing(enterAnim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [isTyping, enterAnim]);

  const translateY = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  const opacity = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <Animated.View
      style={[
        styles.bubbleRow,
        styles.bubbleRowAi,
        isTyping && {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <View style={[styles.bubble, styles.bubbleAi]}>
        {isTyping ? (
          <TypewriterText
            text={cleanMessageText(item.content)}
            speed={15}
            chunkSize={2}
            style={[styles.bubbleText, styles.bubbleTextAi]}
            onUpdate={onScrollToBottom}
            onComplete={onTypeComplete}
          />
        ) : (
          <Text style={[styles.bubbleText, styles.bubbleTextAi]}>
            {cleanMessageText(item.content)}
          </Text>
        )}
        <View style={styles.bubbleFooterAi}>
          <Text style={[styles.bubbleTime, styles.bubbleTimeAi]}>
            {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
          {isSpeaking && onStopSpeaking && (
            <TouchableOpacity
              style={styles.bubbleSpeakingStopBadge}
              onPress={onStopSpeaking}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Stop AI speaking"
            >
              <SpeakingWaveBars color="#FF453A" />
              <Text style={styles.bubbleSpeakingStopText}>Stop</Text>
              <Square size={8} color="#FF453A" fill="#FF453A" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Animated.View>
  );
};

export const AiCoachScreen: React.FC = () => {
  const navigation = useNavigation();
  const user = useAuthStore((state) => state.user);
  const rawName = user?.name?.trim();
  const firstName = rawName ? rawName.split(' ')[0] : 'Champ';
  const currentUserId = user?.id != null ? String(user.id) : null;

  const [greetingIndex, setGreetingIndex] = useState(() => Math.floor(Math.random() * GREETING_VARIANTS.length));
  const greetingQuote = useMemo(() => {
    const safeIndex = ((greetingIndex % GREETING_VARIANTS.length) + GREETING_VARIANTS.length) % GREETING_VARIANTS.length;
    const fn = GREETING_VARIANTS[safeIndex];
    const name = firstName || 'Champ';
    return fn ? fn(name) : `The floor is yours, ${name}`;
  }, [greetingIndex, firstName]);

  const [messages,      setMessages]      = useState<ChatMsg[]>([]);
  const [inputText,     setInputText]     = useState('');
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [activeTypingMsgId, setActiveTypingMsgId] = useState<string | null>(null);
  const [enteringUserMsgId, setEnteringUserMsgId] = useState<string | null>(null);
  const sendBtnScale = useRef(new Animated.Value(1)).current;
  const [isTyping,      setIsTyping]      = useState(false);
  const [isSpeaking,    setIsSpeaking]    = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const speakingAnim = useRef(new Animated.Value(0)).current;
  const [isListening,   setIsListening]   = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const recognitionRef = useRef<any>(null);
  const audioContextRef = useRef<any>(null);
  const analyserRef = useRef<any>(null);
  const mediaStreamRef = useRef<any>(null);
  const silenceTimerRef = useRef<any>(null);
  const baseTextRef = useRef<string>('');
  const inputRef = useRef<TextInput>(null);
  const waveOpacityAnim = useRef(new Animated.Value(1)).current;
  const [sessionId,     setSessionId]     = useState<string>(() => Crypto.randomUUID());
  const [sessions,      setSessions]      = useState<ChatSession[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const sidebarAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  const [context, setContext] = useState<UserHealthContext>({
    weight_kg: null, height_cm: null, gender: null, age: null, bmi: null,
    fitness_goal: null, weekly_workout_goal: 5, intensity: 'moderate',
    daily_calorie_target: null, calories_consumed_today: 0,
    protein_g_today: 0, carbs_g_today: 0, fat_g_today: 0,
    meals_logged_today: [], water_intake_ml_today: 0, water_target_ml: null,
    recent_workouts: [], workouts_this_week: 0, current_streak_days: 0,
  });
  const listRef = useRef<FlatList<ChatMsg>>(null);

  // Load full user health/fitness context, claim legacy unassigned messages for current user, and start a fresh chat session on focus
  useFocusEffect(useCallback(() => {
    (async () => {
      try {
        const db = await getDatabase();
        // Claim any legacy unassigned messages for current user so existing chats are preserved
        if (currentUserId) {
          try {
            await db.runAsync(
              'UPDATE ChatMessage SET user_id = ? WHERE user_id IS NULL OR user_id = ?',
              [currentUserId, '']
            );
          } catch (e) {
            console.warn('[AiCoach] Error claiming unassigned messages:', e);
          }
        }

        const fullContext = await gatherUserHealthContext(user);
        setContext(fullContext);

        // Start a brand new chat session by default
        const newSessionId = Crypto.randomUUID();
        setSessionId(newSessionId);
        setMessages([]);
        setInputText('');
      } catch (err) { console.error('[AiCoach] load:', err); }
    })();

    return () => {
      cancelWebSpeech();
      setIsSpeaking(false);
      setSpeakingMsgId(null);
    };
  }, [user, currentUserId]));

  // Isolate state immediately when user switches account
  const activeUserRef = useRef(currentUserId);
  useEffect(() => {
    if (activeUserRef.current !== currentUserId) {
      activeUserRef.current = currentUserId;
      cancelWebSpeech();
      setIsSpeaking(false);
      setSpeakingMsgId(null);
      setSessionId(Crypto.randomUUID());
      setMessages([]);
      setInputText('');
      setSessions([]);
    }
  }, [currentUserId]);

  // Animate the floating stop banner in/out when speech state changes
  useEffect(() => {
    if (isSpeaking) {
      Animated.timing(speakingAnim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    } else {
      Animated.timing(speakingAnim, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
  }, [isSpeaking, speakingAnim]);

  // Unified callback to stop AI voice immediately
  const stopSpeaking = useCallback(() => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch {}
    cancelWebSpeech();
    setIsSpeaking(false);
    setSpeakingMsgId(null);
    setActiveTypingMsgId(null);
  }, []);

  // Smooth crossfade: when user starts talking, smoothly hide frequency wave and show user text
  useEffect(() => {
    if (isListening) {
      if (liveTranscript.trim()) {
        Animated.timing(waveOpacityAnim, {
          toValue: 0,
          duration: 220,
          easing: Easing.out(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      } else {
        Animated.timing(waveOpacityAnim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      }
    } else {
      waveOpacityAnim.setValue(1);
    }
  }, [isListening, liveTranscript, waveOpacityAnim]);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages, isTyping]);

  // Load all distinct previous conversations for current user only
  const loadSessions = async () => {
    if (!currentUserId) {
      setSessions([]);
      return;
    }
    try {
      const db = await getDatabase();
      const rows = await db.getAllAsync<{
        session_id: string;
        started_at: string;
        last_activity: string;
        message_count: number;
      }>(
        `SELECT session_id, MIN(timestamp) as started_at, MAX(timestamp) as last_activity, COUNT(*) as message_count
         FROM ChatMessage
         WHERE user_id = ?
         GROUP BY session_id
         ORDER BY last_activity DESC`,
        [currentUserId]
      );

      const list: ChatSession[] = [];
      for (const row of rows) {
        const firstMsg = await db.getFirstAsync<{ content: string }>(
          `SELECT content FROM ChatMessage WHERE session_id = ? AND user_id = ? AND role = 'user' ORDER BY timestamp ASC LIMIT 1`,
          [row.session_id, currentUserId]
        );
        const rawTitle = firstMsg?.content ? cleanMessageText(firstMsg.content) : 'New Conversation';
        const title = rawTitle.length > 32 ? rawTitle.substring(0, 32) + '…' : rawTitle;

        list.push({
          sessionId: row.session_id,
          title,
          lastActivity: row.last_activity,
          messageCount: row.message_count,
        });
      }

      setSessions(list);
    } catch (err) {
      console.error('[AiCoach] loadSessions error:', err);
    }
  };

  const openSidebar = async () => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch {}
    await loadSessions();
    setIsSidebarOpen(true);
    Animated.parallel([
      Animated.timing(sidebarAnim, {
        toValue: 0,
        duration: 280,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver: true,
      }),
      Animated.timing(backdropAnim, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeSidebar = () => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch {}
    Animated.parallel([
      Animated.timing(sidebarAnim, {
        toValue: -SIDEBAR_WIDTH,
        duration: 220,
        easing: Easing.bezier(0.32, 0, 0.67, 0),
        useNativeDriver: true,
      }),
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsSidebarOpen(false);
    });
  };

  const selectSession = async (targetSessionId: string) => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync();
      }
    } catch {}
    if (targetSessionId === sessionId) {
      closeSidebar();
      return;
    }
    setSessionId(targetSessionId);
    try {
      const db = await getDatabase();
      const rows = currentUserId
        ? await db.getAllAsync<ChatMsg>(
            'SELECT id, role, content, timestamp FROM ChatMessage WHERE session_id = ? AND user_id = ? ORDER BY timestamp ASC',
            [targetSessionId, currentUserId]
          )
        : [];
      setMessages(rows);
    } catch (err) {
      console.error('[AiCoach] selectSession error:', err);
    }
    closeSidebar();
  };

  const cleanupAudioStream = useCallback(() => {
    if (mediaStreamRef.current) {
      try {
        const tracks = mediaStreamRef.current.getTracks ? mediaStreamRef.current.getTracks() : [];
        tracks.forEach((track: any) => {
          try { track.stop(); } catch {}
        });
      } catch {}
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        if (audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close();
        }
      } catch {}
      audioContextRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
      cleanupAudioStream();
      cancelWebSpeech();
      setIsSpeaking(false);
      setSpeakingMsgId(null);
    };
  }, [cleanupAudioStream]);

  const startListening = async () => {
    stopSpeaking();

    // Native mobile APK fallback: focus keyboard input so device keyboard voice dictation can be used
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
      inputRef.current?.focus();
      Alert.alert(
        'Voice Dictation',
        'Tap the microphone icon on your phone keyboard to dictate hands-free directly into AI Coach.'
      );
      return;
    }

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}

    baseTextRef.current = inputText.trim();
    setLiveTranscript('');
    setIsListening(true);

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    // Default timeout if silence continues with no speech
    silenceTimerRef.current = setTimeout(() => {
      stopListening('silence_timeout');
    }, 8000);

    // 1. Web Audio API Analyser for real-time frequency visualization
    if (Platform.OS === 'web' && typeof window !== 'undefined' && navigator?.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          audioContextRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.8;
          source.connect(analyser);
          analyserRef.current = analyser;
        }
      } catch (micErr) {
        console.warn('[AiCoach] Microphone stream notice:', micErr);
      }
    }

    // 2. Web Speech API SpeechRecognition
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-US';

          recognition.onstart = () => {
            setIsListening(true);
          };

          recognition.onresult = (event: any) => {
            let interim = '';
            let final = '';

            for (let i = 0; i < event.results.length; i++) {
              const res = event.results[i];
              const transcriptPiece = res[0]?.transcript || '';
              if (res.isFinal) {
                final += (final ? ' ' : '') + transcriptPiece;
              } else {
                interim += (interim ? ' ' : '') + transcriptPiece;
              }
            }

            const spokenText = (final + (interim ? ' ' + interim : '')).trim();
            if (spokenText) {
              const fullText = baseTextRef.current ? `${baseTextRef.current} ${spokenText}` : spokenText;
              setInputText(fullText);
              setLiveTranscript(spokenText);

              // 3-SECOND SILENCE VALIDATION:
              // When user speaks and then stops speaking for 3 seconds,
              // automatically type user speech in the typing bar and stop listening
              if (silenceTimerRef.current) {
                clearTimeout(silenceTimerRef.current);
              }
              silenceTimerRef.current = setTimeout(() => {
                stopListening('silence_timeout');
              }, 3000);
            }
          };

          recognition.onerror = (event: any) => {
            console.warn('[AiCoach] Speech error:', event?.error);
            if (event?.error !== 'no-speech') {
              stopListening();
            }
          };

          recognition.onend = () => {
            setIsListening(false);
            cleanupAudioStream();
          };

          recognitionRef.current = recognition;
          recognition.start();
          return;
        } catch (err) {
          console.warn('[AiCoach] SpeechRecognition start failed:', err);
        }
      }
    }
  };

  const stopListening = (reason?: string) => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch {}

    if (recognitionRef.current) {
      try {
        if (reason === 'cancel') {
          recognitionRef.current.abort();
        } else {
          recognitionRef.current.stop();
        }
      } catch {}
      recognitionRef.current = null;
    }

    cleanupAudioStream();
    setIsListening(false);
    setLiveTranscript('');
  };

  const startNewChat = () => {
    stopSpeaking();
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch {}
    const newId = Crypto.randomUUID();
    setSessionId(newId);
    setMessages([]);
    setGreetingIndex(prev => (prev + 1) % GREETING_VARIANTS.length);
    closeSidebar();
  };

  const deleteSession = async (targetSessionId: string) => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
    } catch {}
    try {
      const db = await getDatabase();
      if (currentUserId) {
        await db.runAsync('DELETE FROM ChatMessage WHERE session_id = ? AND user_id = ?', [targetSessionId, currentUserId]);
      } else {
        await db.runAsync('DELETE FROM ChatMessage WHERE session_id = ?', [targetSessionId]);
      }
      await loadSessions();

      if (targetSessionId === sessionId) {
        const newId = Crypto.randomUUID();
        setSessionId(newId);
        setMessages([]);
      }
    } catch (err) {
      console.error('[AiCoach] deleteSession error:', err);
    }
  };

  const saveMessage = async (msg: ChatMsg) => {
    try {
      const db = await getDatabase();
      await db.runAsync(
        'INSERT INTO ChatMessage (id, role, content, timestamp, session_id, user_id) VALUES (?, ?, ?, ?, ?, ?)',
        [msg.id, msg.role, msg.content, msg.timestamp, sessionId, currentUserId]
      );
    } catch (err) { console.error('[AiCoach] saveMessage:', err); }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (typeof overrideText === 'string' ? overrideText : inputText).trim();
    if (!text || isTyping) return;

    if (isSpeaking) {
      stopSpeaking();
    }

    const userMsg: ChatMsg = {
      id: Crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    // Micro-spring press animation on send button
    Animated.sequence([
      Animated.timing(sendBtnScale, { toValue: 0.82, duration: 80, useNativeDriver: true }),
      Animated.spring(sendBtnScale, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true }),
    ]).start();

    // Subtle tactile haptic feedback
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch { /* graceful fallback */ }

    // Start smooth entrance animation & text stream into conversation
    setEnteringUserMsgId(userMsg.id);
    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);
    await saveMessage(userMsg);

    // Initial smooth scroll as the sentence leaves the type bar
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 30);

    let latestContext: UserHealthContext | null = null;
    try {
      // Gather latest health & nutrition context right before sending
      latestContext = await gatherUserHealthContext(user);
      setContext(latestContext);

      let responseText = '';
      try {
        const res = await apiClient.post<{ content: string }>(
          '/api/v1/chat',
          {
            messages: [
              ...messages.slice(-10).map(m => ({ role: m.role, content: m.content })),
              { role: 'user', content: text },
            ],
            user_context: latestContext,
          },
          { timeout: 6000 }
        );
        responseText = cleanMessageText(res.data?.content || '');
      } catch (apiErr) {
        console.warn('[AiCoach] Backend unreachable, using on-device coach engine:', apiErr);
      }

      if (!responseText) {
        responseText = buildOfflineCoachReply(text, latestContext);
      }

      const aiMsg: ChatMsg = {
        id: Crypto.randomUUID(),
        role: 'assistant',
        content: responseText,
        timestamp: new Date().toISOString(),
      };
      setActiveTypingMsgId(aiMsg.id);
      setMessages(prev => [...prev, aiMsg]);
      await saveMessage(aiMsg);
      setSpeakingMsgId(aiMsg.id);
      speakWithWebSpeech(
        responseText,
        () => setIsSpeaking(true),
        () => {
          setIsSpeaking(false);
          setSpeakingMsgId(null);
        }
      );
    } catch (err) {
      console.error('[AiCoach] getResponse:', err);
      const fallbackText = buildOfflineCoachReply(
        text,
        latestContext || {
          weight_kg: user?.weight_kg ?? 70,
          height_cm: user?.height_cm ?? 175,
          gender: user?.gender ?? 'male',
          age: null,
          bmi: null,
          fitness_goal: user?.fitness_goal ?? 'build_muscle',
          weekly_workout_goal: 4,
          intensity: 'moderate',
          daily_calorie_target: user?.daily_calorie_target ?? 2200,
          calories_consumed_today: 0,
          protein_g_today: 0,
          carbs_g_today: 0,
          fat_g_today: 0,
          meals_logged_today: [],
          water_intake_ml_today: 0,
          water_target_ml: 2500,
          recent_workouts: [],
          workouts_this_week: 0,
          current_streak_days: 0,
        }
      );
      const aiMsg: ChatMsg = {
        id: Crypto.randomUUID(),
        role: 'assistant',
        content: fallbackText,
        timestamp: new Date().toISOString(),
      };
      setActiveTypingMsgId(aiMsg.id);
      setMessages(prev => [...prev, aiMsg]);
      await saveMessage(aiMsg);
      setSpeakingMsgId(aiMsg.id);
      speakWithWebSpeech(
        aiMsg.content,
        () => setIsSpeaking(true),
        () => {
          setIsSpeaking(false);
          setSpeakingMsgId(null);
        }
      );
    } finally {
      setIsTyping(false);
    }
  };

  const handleSelectSuggestion = (promptText: string) => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch {}
    sendMessage(promptText);
  };

  const renderItem = ({ item }: { item: ChatMsg }) => {
    const isUser = item.role === 'user';
    const isEnteringUser = isUser && item.id === enteringUserMsgId;
    const isTypingAi = !isUser && item.id === activeTypingMsgId;

    if (isUser) {
      return (
        <AnimatedUserBubble
          item={item}
          isEntering={isEnteringUser}
          onEnterComplete={() => {
            setEnteringUserMsgId(null);
            listRef.current?.scrollToEnd({ animated: true });
          }}
          onScrollToBottom={() => {
            listRef.current?.scrollToEnd({ animated: true });
          }}
        />
      );
    }

    return (
      <AnimatedAiBubble
        item={item}
        isTyping={isTypingAi}
        isSpeaking={isSpeaking && item.id === speakingMsgId}
        onStopSpeaking={stopSpeaking}
        onTypeComplete={() => {
          setActiveTypingMsgId(null);
          listRef.current?.scrollToEnd({ animated: true });
        }}
        onScrollToBottom={() => {
          listRef.current?.scrollToEnd({ animated: true });
        }}
      />
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton
          color="#FFFFFF"
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        />

        <TouchableOpacity
          onPress={() => {
            playClickSound();
            openSidebar();
          }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.burgerBtn}
        >
          <Menu color={colors.text} size={24} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Message list */}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          style={styles.messageList}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyGreeting}>{greetingQuote}</Text>
              <View style={styles.suggestionsContainer}>
                {SUGGESTED_QUESTIONS.map((item) => {
                  const IconComp = item.icon;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.suggestionCard}
                      onPress={() => handleSelectSuggestion(item.title)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                    >
                      <View style={styles.suggestionIconWrapper}>
                        <IconComp size={14} color="#FFFFFF" strokeWidth={2.2} />
                      </View>
                      <Text style={styles.suggestionText} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <ArrowUp size={13} color="rgba(255, 255, 255, 0.4)" strokeWidth={2.4} style={styles.suggestionArrow} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          }
          ListFooterComponent={
            isTyping ? (
              <View style={styles.typingRow}>
                {/* Micro-Matrix LatticeLoader thinking phase animation */}
                <LatticeLoader
                  label="Synthesizing routine & PR insights..."
                  pattern="orbit"
                  color="#ffffff"
                  doneColor="#ffffff"
                  glowColor="#ffffff"
                  shape="round"
                  grid={3}
                  cellSize={5}
                  gap={2.5}
                  fontSize={12}
                  showTimer={true}
                  status="working"
                />
              </View>
            ) : null
          }
        />

        {/* Floating Input bar */}
        <View style={styles.floatingInputWrapper} pointerEvents="box-none">
          {/* Floating Stop Speaking Pill on top of the typing bar when AI is speaking */}
          {isSpeaking && (
            <Animated.View
              style={[
                styles.speakingFloatContainer,
                {
                  opacity: speakingAnim,
                  transform: [
                    {
                      translateY: speakingAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [8, 0],
                      }),
                    },
                  ],
                },
              ]}
              pointerEvents="auto"
            >
              <TouchableOpacity
                style={styles.speakingFloatPill}
                onPress={stopSpeaking}
                activeOpacity={0.78}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Stop AI speaking"
              >
                <View style={styles.speakingFloatLeft}>
                  <SpeakingWaveBars color="#FF453A" />
                  <Text style={styles.speakingFloatTitle}>AI Coach is speaking…</Text>
                </View>

                <View style={styles.speakingFloatStopBtn}>
                  <Square size={10} color="#FF453A" fill="#FF453A" />
                  <Text style={styles.speakingFloatStopText}>Stop</Text>
                </View>
              </TouchableOpacity>
            </Animated.View>
          )}

          <RainbowGlowWrapper
            active={isListening}
            borderRadius={28}
            style={styles.rainbowWrapper}
          >
            <View
              style={[
                styles.floatingBar,
                isListening && styles.floatingBarListening,
              ]}
              pointerEvents="auto"
            >
              {/* Mic button without white container, in clean Apple gray */}
              <TouchableOpacity
                style={styles.micBtn}
                onPress={() => {
                  if (isListening) {
                    stopListening();
                  } else {
                    startListening();
                  }
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={isListening ? 'Stop listening' : 'Start voice input'}
              >
                <Mic
                  size={20}
                  color={isListening ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.5)'}
                  strokeWidth={2.2}
                />
              </TouchableOpacity>

              {/* Center Input Area: smooth crossfade between wide frequency wave and live spoken text */}
              <View style={styles.centerInputArea}>
                {/* Typing bar text input: shows user's speech or typed text */}
                <Animated.View
                  style={[
                    styles.inputFieldContainer,
                    isListening && {
                      opacity: waveOpacityAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 0],
                      }),
                    },
                  ]}
                  pointerEvents={isListening && !liveTranscript.trim() ? 'none' : 'auto'}
                >
                  <TextInput
                    ref={inputRef}
                    style={styles.floatingInput}
                    value={inputText}
                    onChangeText={setInputText}
                    onFocus={() => setIsInputFocused(true)}
                    onBlur={() => setIsInputFocused(false)}
                    placeholder={isListening ? '' : 'Ask GymFlow AI…'}
                    placeholderTextColor="rgba(255, 255, 255, 0.45)"
                    multiline
                    maxLength={500}
                    returnKeyType="send"
                    onSubmitEditing={() => sendMessage()}
                    blurOnSubmit={false}
                    onKeyPress={(e) => {
                      if (Platform.OS === 'web' && (e.nativeEvent as any).key === 'Enter' && !(e.nativeEvent as any).shiftKey) {
                        e.preventDefault?.();
                        sendMessage();
                      }
                    }}
                  />
                </Animated.View>

                {/* Wide Gray Frequency Wave: smoothly crossfades out as user begins talking */}
                {isListening && (
                  <Animated.View
                    style={[
                      styles.wideWaveWrapper,
                      {
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: 0,
                        bottom: 0,
                        opacity: waveOpacityAnim,
                      },
                    ]}
                    pointerEvents={liveTranscript.trim() ? 'none' : 'auto'}
                  >
                    <AudioFrequencyWave
                      isListening={isListening}
                      audioAnalyser={analyserRef.current}
                      barCount={32}
                    />
                  </Animated.View>
                )}
              </View>

              <Animated.View style={{ transform: [{ scale: sendBtnScale }] }}>
                <TouchableOpacity
                  style={[
                    styles.sendBtn,
                    isSpeaking && !inputText.trim()
                      ? styles.sendBtnStop
                      : (inputText.trim() && !isTyping ? styles.sendBtnActive : styles.sendBtnDisabled),
                  ]}
                  onPress={() => {
                    if (isSpeaking && !inputText.trim()) {
                      stopSpeaking();
                      return;
                    }
                    if (isListening) {
                      stopListening();
                    }
                    sendMessage();
                  }}
                  disabled={!isSpeaking && (!inputText.trim() || isTyping)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={isSpeaking && !inputText.trim() ? "Stop AI speaking" : "Send message"}
                >
                  {isSpeaking && !inputText.trim() ? (
                    <Square
                      color="#FF453A"
                      fill="#FF453A"
                      size={13}
                    />
                  ) : (
                    <ArrowUp
                      color={inputText.trim() && !isTyping ? '#FFFFFF' : 'rgba(255, 255, 255, 0.3)'}
                      size={18}
                      strokeWidth={2.4}
                    />
                  )}
                </TouchableOpacity>
              </Animated.View>
            </View>
          </RainbowGlowWrapper>
        </View>
      </KeyboardAvoidingView>

      {/* Sidebar Drawer Modal for previous conversations */}
      <Modal
        visible={isSidebarOpen}
        transparent
        animationType="none"
        onRequestClose={closeSidebar}
      >
        <View style={styles.sidebarOverlay}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              styles.sidebarBackdrop,
              { opacity: backdropAnim },
            ]}
          >
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={closeSidebar}
            />
          </Animated.View>
          <Animated.View style={[styles.sidebarContent, { transform: [{ translateX: sidebarAnim }] }]}>
            {/* Apple Navigation Bar Header */}
            <View style={styles.sidebarHeader}>
              <View style={styles.sidebarHeaderLeft}>
                <Text style={styles.sidebarTitle}>History</Text>
              </View>
              <TouchableOpacity
                onPress={closeSidebar}
                style={styles.closeBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel="Close history"
              >
                <X color="#FFFFFF" size={12} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>

            {/* Apple Ultra-Thin Frosted Glass Action Button */}
            <Pressable
              style={({ pressed, hovered }: any) => [
                styles.newChatBtn,
                (pressed || hovered) && { backgroundColor: 'rgba(255, 255, 255, 0.12)' },
              ]}
              onPress={startNewChat}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel="New Chat"
            >
              <SquarePen color="#FFFFFF" size={17} strokeWidth={2.2} />
              <Text style={styles.newChatBtnText}>New Chat</Text>
            </Pressable>

            {/* Apple Inset Grouped Section Header */}
            <View style={styles.sessionsHeaderRow}>
              <Text style={styles.sessionsHeaderText}>PREVIOUS CHATS</Text>
              <View style={styles.sessionsCountBadge}>
                <Text style={styles.sessionsCountText}>{sessions.length}</Text>
              </View>
            </View>

            {/* Inset Grouped Sessions List */}
            <FlatList
              data={sessions}
              keyExtractor={item => item.sessionId}
              contentContainerStyle={styles.sessionsListContent}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.sessionsEmpty}>
                  <Clock
                    color="rgba(255, 255, 255, 0.4)"
                    size={30}
                    strokeWidth={2.0}
                    style={{ marginBottom: 12 }}
                  />
                  <Text style={styles.sessionsEmptyText}>No Previous Chats</Text>
                  <Text style={styles.sessionsEmptySub}>
                    Conversations with Alab AI will appear here so you can revisit workout tips and splits.
                  </Text>
                </View>
              }
              renderItem={({ item }) => {
                const isActive = item.sessionId === sessionId;
                return (
                  <TouchableOpacity
                    style={[styles.sessionCard, isActive && styles.sessionCardActive]}
                    onPress={() => selectSession(item.sessionId)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.sessionCardHeader}>
                      <View style={[styles.sessionIndicator, isActive && styles.sessionIndicatorActive]} />
                      <Text
                        style={[styles.sessionCardTitle, isActive && styles.sessionCardTitleActive]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          deleteSession(item.sessionId);
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={styles.trashBtn}
                        activeOpacity={0.6}
                      >
                        <Trash2 size={13} color="rgba(255, 255, 255, 0.45)" strokeWidth={2} />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.sessionCardFooter}>
                      <View style={styles.sessionTimeRow}>
                        <Clock size={11} color="rgba(235, 235, 245, 0.40)" strokeWidth={2} />
                        <Text style={styles.sessionCardTime}>{formatSessionTime(item.lastActivity)}</Text>
                      </View>
                      <View style={styles.sessionBadge}>
                        <Text style={styles.sessionBadgeText}>
                          {item.messageCount} {item.messageCount === 1 ? 'msg' : 'msgs'}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container:             { flex: 1, backgroundColor: colors.background },
  header:                { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  burgerBtn:             { padding: 4 },
  messageList:           { flex: 1 },
  listContent:           { padding: 16, paddingBottom: Platform.OS === 'ios' ? 96 : 104, flexGrow: 1 },
  bubbleRow:             { flexDirection: 'row', marginBottom: 12, maxWidth: '88%', alignItems: 'flex-end', gap: 8 },
  bubbleRowUser:         { alignSelf: 'flex-end', flexDirection: 'row-reverse' },
  bubbleRowAi:           { alignSelf: 'flex-start' },
  aiBotIcon:             { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  bubble:                { borderRadius: borderRadius.lg, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '100%' },
  bubbleUser:            { backgroundColor: '#FFFFFF', borderBottomRightRadius: 4 },
  bubbleAi:              { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  bubbleText:            { fontSize: typography.sizes.sm, lineHeight: 22 },
  bubbleTextUser:        { color: '#000000' },
  bubbleTextAi:          { color: colors.text },
  bubbleTime:            { fontSize: 10, marginTop: 4 },
  bubbleTimeUser:        { color: '#000000', opacity: 0.65, textAlign: 'right', fontWeight: '500' },
  bubbleTimeAi:          { color: colors.textMuted },
  typingRow:             { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingHorizontal: 0 },
  emptyState:            { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: 24, paddingTop: Platform.OS === 'ios' ? 48 : 56, paddingBottom: 24 },
  emptyGreeting:         { fontSize: typography.sizes.xl, fontFamily: typography.fonts.headingBold, color: colors.text, textAlign: 'center', letterSpacing: -0.3, maxWidth: 320 },
  suggestionsContainer:  {
    width: '100%',
    maxWidth: 340,
    marginTop: 24,
    gap: 8,
  },
  suggestionCard:        {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Platform.OS === 'web' ? 'rgba(28, 28, 30, 0.60)' : 'rgba(32, 32, 36, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 13,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
    ...(Platform.OS === 'web' ? {
      boxSizing: 'border-box',
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      cursor: 'pointer',
      transition: 'all 0.15s ease',
    } as any : {}),
  },
  suggestionIconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  suggestionText:        {
    flex: 1,
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 13,
    fontWeight: '500',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  suggestionArrow:       {
    transform: [{ rotate: '45deg' }],
    marginLeft: 6,
  },
  floatingInputWrapper:  {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 14 : 18,
    paddingTop: 6,
    backgroundColor: 'transparent',
  },
  rainbowWrapper:        {
    width: '100%',
  },
  floatingBar:           {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Platform.OS === 'web' ? 'rgba(14, 14, 18, 0.65)' : 'rgba(16, 16, 22, 0.78)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 0,
    height: 52,
    minHeight: 52,
    maxHeight: 52,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 18,
    elevation: 8,
    ...(Platform.OS === 'web' ? {
      boxSizing: 'border-box',
      backdropFilter: 'blur(20px) saturate(190%)',
      WebkitBackdropFilter: 'blur(20px) saturate(190%)',
    } as any : {}),
  },
  floatingBarListening:  {
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  centerInputArea:       {
    flex: 1,
    height: 52,
    position: 'relative',
    justifyContent: 'center',
  },
  wideWaveWrapper:       {
    flex: 1,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputFieldContainer:   {
    flex: 1,
    height: 52,
    position: 'relative',
    justifyContent: 'center',
  },
  floatingInput:         {
    width: '100%',
    height: 38,
    fontSize: typography.sizes.sm,
    fontWeight: '400',
    lineHeight: 20,
    color: '#FFFFFF',
    paddingHorizontal: 8,
    paddingTop: Platform.OS === 'web' ? 9 : 6,
    paddingBottom: 0,
    textAlignVertical: 'center',
    ...(Platform.OS === 'web' ? { outlineWidth: 0, outlineStyle: 'none' } as any : {}),
  },
  sendBtn:               { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', flexShrink: 0, backgroundColor: 'transparent', borderWidth: 1, borderColor: 'transparent' },
  sendBtnActive:         { backgroundColor: 'rgba(255, 255, 255, 0.12)', borderColor: 'rgba(255, 255, 255, 0.22)' },
  sendBtnStop:           { backgroundColor: 'rgba(255, 69, 58, 0.22)', borderColor: 'rgba(255, 69, 58, 0.45)', borderWidth: StyleSheet.hairlineWidth, opacity: 1 },
  sendBtnDisabled:       { opacity: 0.4 },
  speakingFloatContainer:{
    width: '100%',
    alignItems: 'center',
    marginBottom: 8,
  },
  speakingFloatPill:     {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Platform.OS === 'web' ? 'rgba(28, 28, 30, 0.88)' : 'rgba(32, 32, 36, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 69, 58, 0.35)',
    borderRadius: 22,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    minHeight: 40,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
    ...(Platform.OS === 'web' ? {
      boxSizing: 'border-box',
      backdropFilter: 'blur(25px) saturate(180%)',
      WebkitBackdropFilter: 'blur(25px) saturate(180%)',
      cursor: 'pointer',
    } as any : {}),
  },
  speakingFloatLeft:     {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginRight: 16,
  },
  speakingFloatTitle:    {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 13,
    fontWeight: '500',
    color: '#FFFFFF',
    letterSpacing: -0.15,
  },
  speakingFloatStopBtn:  {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 69, 58, 0.22)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 69, 58, 0.45)',
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 5,
    ...(Platform.OS === 'web' ? {
      cursor: 'pointer',
    } as any : {}),
  },
  speakingFloatStopText: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 12,
    fontWeight: '600',
    color: '#FF453A',
    letterSpacing: -0.1,
  },
  speakingBarsRow:       {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    height: 14,
    justifyContent: 'center',
  },
  speakingBar:           {
    width: 2.8,
    height: 14,
    borderRadius: 1.4,
  },
  bubbleFooterAi:        {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  bubbleSpeakingStopBadge:{
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 69, 58, 0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 69, 58, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    ...(Platform.OS === 'web' ? {
      cursor: 'pointer',
    } as any : {}),
  },
  bubbleSpeakingStopText:{
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 10,
    fontWeight: '600',
    color: '#FF453A',
  },
  micBtn:                {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    backgroundColor: 'transparent',
    borderWidth: 0,
    ...(Platform.OS === 'web' ? {
      cursor: 'pointer',
      transition: 'transform 0.15s ease, opacity 0.15s ease',
    } as any : {}),
  },

  // Apple HIG Sidebar styles
  sidebarOverlay:        {
    flex: 1,
    flexDirection: 'row',
  },
  sidebarBackdrop:       {
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  sidebarContent:        {
    width: SIDEBAR_WIDTH,
    height: '100%',
    backgroundColor: '#111114',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.12)',
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    paddingTop: Platform.OS === 'ios' ? 52 : 24,
    zIndex: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 10, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 30,
    elevation: 20,
    overflow: 'hidden',
  },
  sidebarHeader:         {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 0,
  },
  sidebarHeaderLeft:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sidebarTitle:          {
    fontSize: 20,
    fontFamily: APPLE_FONT_FAMILY,
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  closeBtn:              {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  newChatBtn:            {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 0,
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 14,
    paddingVertical: 12,
    ...(Platform.OS === 'web' ? {
      transition: 'background-color 0.15s ease',
      cursor: 'pointer',
    } as any : {}),
  },
  newChatBtnText:        {
    fontFamily: APPLE_FONT_FAMILY,
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
    letterSpacing: -0.24,
  },
  sessionsHeaderRow:     {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  sessionsHeaderText:    {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.4)',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  sessionsCountBadge:    {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sessionsCountText:     {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(235, 235, 245, 0.70)',
    fontVariant: ['tabular-nums'],
  },
  sessionsListContent:   { paddingHorizontal: 14, paddingBottom: 28 },
  sessionCard:           {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 14,
    marginBottom: 8,
    padding: 13,
  },
  sessionCardActive:     {
    borderColor: 'rgba(255, 255, 255, 0.30)',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  sessionCardHeader:     { flexDirection: 'row', alignItems: 'center' },
  sessionIndicator:      {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'transparent',
    marginRight: 8,
  },
  sessionIndicatorActive:{
    backgroundColor: '#0A84FF',
    shadowColor: '#0A84FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  sessionCardTitle:      {
    fontFamily: APPLE_FONT_FAMILY,
    flex: 1,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.88)',
    fontWeight: '600',
    letterSpacing: -0.2,
    marginRight: 6,
  },
  sessionCardTitleActive:{ color: '#FFFFFF', fontWeight: '700' },
  trashBtn:              {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sessionCardFooter:     {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  sessionTimeRow:        { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sessionCardTime:       {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 12,
    color: 'rgba(235, 235, 245, 0.45)',
    fontVariant: ['tabular-nums'],
  },
  sessionBadge:          {
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  sessionBadgeText:      {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 10,
    fontWeight: '500',
    color: 'rgba(235, 235, 245, 0.65)',
  },
  sessionsEmpty:         {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
  },
  sessionsEmptyText:     {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  sessionsEmptySub:      {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.6)',
    textAlign: 'center',
    paddingHorizontal: 22,
    lineHeight: 18,
  },
});
