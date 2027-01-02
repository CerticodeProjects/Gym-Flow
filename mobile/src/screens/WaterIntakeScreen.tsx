import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Alert, Modal, Pressable, Dimensions,
  Platform, Animated, LayoutAnimation, UIManager, Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { Droplets, Plus, X, Lock, History } from '../components/icons';
import { BackButton } from '../components/BackButton';
import { playClickSound } from '../services/soundService';
import { colors, typography, borderRadius } from '../theme';
import { PercentRing } from '../components/PercentRing';
import { getDatabase } from '../db/connection';
import { getActiveUserId, getPreferencesRowId, ensureUserScopedColumns } from '../db/userScope';
import { useAuthStore } from '../store/authStore';
import * as Crypto from 'expo-crypto';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ---------------------------------------------------------------------------
// WATER FORMULA — documented per CONTRACT.md §2
// Source: European Food Safety Authority (EFSA), Dietary Reference Values for Water, 2010.
//   Base:              weight_kg × 35 ml/day
//   HIGH intensity:    + 500 ml (exercise sweat-loss adjustment)
// ---------------------------------------------------------------------------
function calcDailyTargetMl(weightKg: number, intensity: string): number {
  const base = Math.round(weightKg * 35);
  const bonus = intensity.toUpperCase() === 'HIGH' ? 500 : 0;
  return base + bonus;
}

function localDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const APPLE_FONT_FAMILY = Platform.OS === 'web'
  ? "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"
  : 'Manrope-Regular';

interface WaterEntry { id: string; amount_ml: number; logged_at: string; }
interface DayHistory  { date_key: string; total_ml: number; }

export const WaterIntakeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const user = useAuthStore((state) => state.user);
  const isProfileComplete = Boolean(
    user?.is_profile_completed &&
    user?.height_cm &&
    user.height_cm > 0 &&
    user?.weight_kg &&
    user.weight_kg > 0
  );

  const [weightKg,     setWeightKg]     = useState(70);
  const [intensity,    setIntensity]    = useState('moderate');
  const [todayEntries, setTodayEntries] = useState<WaterEntry[]>([]);
  const [weekHistory,  setWeekHistory]  = useState<DayHistory[]>([]);
  const [customAmount, setCustomAmount] = useState('');
  const [showModal,    setShowModal]    = useState(false);
  const [isLoading,    setIsLoading]    = useState(true);

  // Smooth Water Animations & Transitions
  const ringScaleAnim = useRef(new Animated.Value(1)).current;
  const [addedBadge, setAddedBadge] = useState<string | null>(null);
  const badgeOpacity = useRef(new Animated.Value(0)).current;
  const badgeTranslateY = useRef(new Animated.Value(-10)).current;

  // Screen Mount / Focus Smooth Entrance Animation
  const contentFadeAnim = useRef(new Animated.Value(0)).current;
  const contentSlideAnim = useRef(new Animated.Value(18)).current;

  const playEntranceAnim = useCallback(() => {
    contentFadeAnim.setValue(0);
    contentSlideAnim.setValue(18);
    Animated.parallel([
      Animated.timing(contentFadeAnim, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(contentSlideAnim, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [contentFadeAnim, contentSlideAnim]);

  const dateKey    = localDateKey();
  const dailyTarget = calcDailyTargetMl(weightKg, intensity);
  const currentIntake = todayEntries.reduce((s, e) => s + e.amount_ml, 0);
  const percentage    = Math.min((currentIntake / dailyTarget) * 100, 100);

  const loadData = useCallback(async () => {
    if (!isProfileComplete) {
      setIsLoading(false);
      return;
    }
    try {
      const db = await getDatabase();
      await ensureUserScopedColumns(db);
      const uid = getActiveUserId(user?.id);
      const prefId = getPreferencesRowId(user?.id);

      const prefs = await db.getFirstAsync<{ weight_kg: number | null; intensity: string }>(
        'SELECT weight_kg, intensity FROM Preferences WHERE id = ?', [prefId]
      );
      if (prefs?.weight_kg) setWeightKg(prefs.weight_kg);
      else if (user?.weight_kg) setWeightKg(user.weight_kg);
      if (prefs?.intensity) setIntensity(prefs.intensity);

      const entries = await db.getAllAsync<WaterEntry>(
        'SELECT id, amount_ml, logged_at FROM WaterIntakeEntry WHERE user_id = ? AND date_key = ? ORDER BY logged_at ASC',
        [uid, dateKey]
      );
      setTodayEntries(entries);

      const history = await db.getAllAsync<DayHistory>(
        `SELECT date_key, SUM(amount_ml) as total_ml
         FROM WaterIntakeEntry
         WHERE user_id = ? AND date_key >= date('now','-6 days')
         GROUP BY date_key ORDER BY date_key ASC`,
        [uid]
      );
      setWeekHistory(history);
    } catch (err) {
      console.error('[WaterIntake] loadData:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isProfileComplete, dateKey, user?.id, user?.weight_kg]);

  useFocusEffect(useCallback(() => {
    if (!isProfileComplete) return;
    playEntranceAnim();
    loadData();
  }, [isProfileComplete, loadData, playEntranceAnim]));

  const triggerWaterAnimation = (amountMl: number) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}

    setAddedBadge(`+${amountMl} ml added!`);
    badgeOpacity.setValue(0);
    badgeTranslateY.setValue(-10);

    Animated.parallel([
      Animated.sequence([
        Animated.timing(ringScaleAnim, {
          toValue: 1.055,
          duration: 160,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(ringScaleAnim, {
          toValue: 1,
          friction: 5,
          tension: 45,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
      Animated.sequence([
        Animated.parallel([
          Animated.timing(badgeOpacity, {
            toValue: 1,
            duration: 180,
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(badgeTranslateY, {
            toValue: 0,
            duration: 180,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ]),
        Animated.delay(1100),
        Animated.parallel([
          Animated.timing(badgeOpacity, {
            toValue: 0,
            duration: 250,
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(badgeTranslateY, {
            toValue: -10,
            duration: 250,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ]),
      ]),
    ]).start(() => {
      setAddedBadge(null);
    });
  };

  const logWater = async (amountMl: number) => {
    if (!amountMl || amountMl <= 0) return;
    try {
      triggerWaterAnimation(amountMl);
      const db  = await getDatabase();
      await ensureUserScopedColumns(db);
      const uid = getActiveUserId(user?.id);
      const id  = Crypto.randomUUID();
      const now = new Date().toISOString();
      await db.runAsync(
        'INSERT INTO WaterIntakeEntry (id, user_id, amount_ml, logged_at, date_key) VALUES (?, ?, ?, ?, ?)',
        [id, uid, amountMl, now, dateKey]
      );
      try {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      } catch {}
      setTodayEntries(prev => [...prev, { id, amount_ml: amountMl, logged_at: now }]);
      await loadData();
    } catch (err) {
      console.error('[WaterIntake] logWater:', err);
      Alert.alert('Error', 'Could not log water intake. Please try again.');
    }
  };

  const handleCustomAdd = async () => {
    const parsed = parseInt(customAmount, 10);
    if (!parsed || parsed <= 0) { Alert.alert('Invalid amount', 'Please enter a positive number.'); return; }
    setShowModal(false);
    setCustomAmount('');
    await logWater(parsed);
  };

  const deleteEntry = async (id: string) => {
    try {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
      try {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      } catch {}
      const db = await getDatabase();
      const uid = getActiveUserId(user?.id);
      await db.runAsync('DELETE FROM WaterIntakeEntry WHERE id = ? AND user_id = ?', [id, uid]);
      setTodayEntries(prev => prev.filter(e => e.id !== id));
      await loadData();
    } catch (err) { console.error('[WaterIntake] deleteEntry:', err); }
  };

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

  if (!isProfileComplete) {
    return (
      <SafeAreaView style={styles.container}>
        {/* Header: Back Button & Title on the Same Row */}
        <View style={styles.headerRow}>
          <BackButton
            color="#FFFFFF"
            onPress={handleGoBack}
            accessibilityLabel="Go back"
          />
          <Text style={styles.headerTitle}>Water Intake</Text>
        </View>

        <View style={styles.gateContainer}>
          <View style={styles.gateCard}>
            <View style={styles.gateIconWrapper}>
              <Lock size={38} color="#0FB6EB" />
            </View>
            <Text style={styles.gateTitle}>Profile Setup Required</Text>
            <Text style={styles.gateMessage}>
              You must complete the profile setup in order to use this feature. Setting your weight and intensity is required to calculate accurate daily hydration targets.
            </Text>

            <TouchableOpacity
              style={styles.gatePrimaryBtn}
              onPress={() => navigation.navigate('ProfileSetup')}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Complete Profile Setup"
            >
              <Text style={styles.gatePrimaryBtnText}>Complete Profile Setup</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.gateSecondaryBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Go Back"
            >
              <Text style={styles.gateSecondaryBtnText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header: Back Button, Title & History Button on the Right */}
      <View style={[styles.headerRow, { justifyContent: 'space-between' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton
            color="#FFFFFF"
            onPress={handleGoBack}
            accessibilityLabel="Go back"
          />
          <Text style={styles.headerTitle}>Water Intake</Text>
        </View>
        <TouchableOpacity
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            backgroundColor: '#141414',
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.12)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onPress={() => {
            playClickSound();
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            } catch {}
            navigation.navigate('WaterHistoryScreen');
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="View water history"
        >
          <History size={19} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Animated.View
          style={{
            opacity: contentFadeAnim,
            transform: [{ translateY: contentSlideAnim }],
          }}
        >
          {/* Progress Ring with Smooth Scale Animation */}
        <Animated.View
          style={[
            styles.ringContainer,
            {
              transform: [{ scale: ringScaleAnim }],
            },
          ]}
        >
          {addedBadge && (
            <Animated.View
              style={[
                styles.toastBadge,
                {
                  opacity: badgeOpacity,
                  transform: [{ translateY: badgeTranslateY }],
                },
              ]}
            >
              <Droplets color="#FFFFFF" size={14} strokeWidth={2.4} />
              <Text style={styles.toastBadgeText}>{addedBadge}</Text>
            </Animated.View>
          )}

          <PercentRing
            percentage={percentage}
            size={200}
            strokeWidth={16}
            color="#0FB6EB"
            trackColor="rgba(15, 182, 235, 0.18)"
            label={`${currentIntake} / ${dailyTarget} ml`}
            showPercentageText
          />
          <Text style={styles.targetLabel}>
            Daily target: {dailyTarget} ml
          </Text>
        </Animated.View>

        {/* Quick Add (2x2 Grid) */}
        <Text style={styles.sectionTitle}>Quick Add</Text>
        <View style={styles.quickGrid}>
          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => logWater(250)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Quick add 250 milliliters"
            >
              <Droplets color="#FFFFFF" size={18} strokeWidth={2.4} />
              <Text style={styles.quickCardText}>+250 ml</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => logWater(500)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Quick add 500 milliliters"
            >
              <Droplets color="#FFFFFF" size={18} strokeWidth={2.4} />
              <Text style={styles.quickCardText}>+500 ml</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => logWater(750)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Quick add 750 milliliters"
            >
              <Droplets color="#FFFFFF" size={18} strokeWidth={2.4} />
              <Text style={styles.quickCardText}>+750 ml</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => setShowModal(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Quick add custom amount"
            >
              <Plus color="#FFFFFF" size={18} strokeWidth={2.4} />
              <Text style={styles.quickCardText}>+ Custom</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Log */}
        <Text style={styles.sectionTitle}>Log</Text>
        {todayEntries.length === 0 ? (
          <View style={styles.emptyLogClean}>
            <View style={styles.emptyIconCircle}>
              <Droplets color="#0FB6EB" size={24} strokeWidth={2.2} />
            </View>
            <Text style={styles.emptyLogCleanText}>No water log today yet</Text>
          </View>
        ) : (
          <View style={styles.logList}>
            {todayEntries.map((entry) => (
              <View key={entry.id} style={styles.logCard}>
                <View style={styles.logIconCircle}>
                  <Droplets color="#0FB6EB" size={16} strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.logAmount}>{entry.amount_ml} ml</Text>
                  <Text style={styles.logTime}>
                    {new Date(entry.logged_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => deleteEntry(entry.id)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Delete entry"
                >
                  <X color={colors.textMuted} size={16} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
        </Animated.View>
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Custom Amount Modal */}
      <Modal visible={showModal} transparent animationType="fade" onRequestClose={() => setShowModal(false)}>
        <Pressable style={styles.overlay} onPress={() => setShowModal(false)}>
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.modalTitle}>Custom Amount</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Amount in ml"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              value={customAmount}
              onChangeText={setCustomAmount}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleCustomAdd}
            />
            <View style={styles.modalRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.addBtn} onPress={handleCustomAdd}>
                <Text style={styles.addText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
    position: 'relative',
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
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
  },
  ringContainer: {
    alignItems: 'center',
    marginBottom: 28,
    marginTop: 8,
    position: 'relative',
  },
  toastBadge: {
    position: 'absolute',
    top: -12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0FB6EB',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    zIndex: 10,
    shadowColor: '#0FB6EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  toastBadgeText: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  targetLabel: {
    marginTop: 14,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fonts.headingBold,
    color: colors.text,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  formulaNote: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: typography.sizes.base,
    fontFamily: typography.fonts.headingBold,
    color: colors.text,
    marginBottom: 12,
    marginTop: 6,
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  quickGrid: {
    gap: 12,
    marginBottom: 24,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 12,
  },
  quickCard: {
    flex: 1,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: borderRadius.lg,
    gap: 8,
    backgroundColor: '#0FB6EB',
    shadowColor: '#0FB6EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  quickCardText: {
    color: '#FFFFFF',
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
    fontSize: typography.sizes.sm,
    letterSpacing: -0.2,
  },
  emptyLogClean: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 28,
    marginTop: 4,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(15, 182, 235, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(15, 182, 235, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0FB6EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  logIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 182, 235, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(15, 182, 235, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyLogCleanText: {
    fontSize: typography.sizes.sm,
    fontFamily: typography.fonts.body,
    fontWeight: '500',
    color: colors.textMuted,
    textAlign: 'center',
  },
  logList: {
    gap: 10,
  },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Platform.OS === 'web' ? 'rgba(14, 14, 18, 0.65)' : 'rgba(18, 18, 22, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(20px) saturate(190%)',
      WebkitBackdropFilter: 'blur(20px) saturate(190%)',
    } as any : {}),
  },
  logAmount: {
    fontSize: typography.sizes.sm,
    fontWeight: '700',
    color: colors.text,
  },
  logTime: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(16, 16, 22, 0.88)' : 'rgba(20, 20, 26, 0.95)',
    borderRadius: borderRadius.xl,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 10,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(28px) saturate(190%)',
      WebkitBackdropFilter: 'blur(28px) saturate(190%)',
    } as any : {}),
  },
  modalTitle: {
    fontSize: typography.sizes.lg,
    fontFamily: typography.fonts.headingBold,
    color: colors.text,
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: borderRadius.md,
    padding: 14,
    fontSize: typography.sizes.base,
    color: colors.text,
    marginBottom: 16,
  },
  modalRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    padding: 14,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: typography.sizes.sm,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  addBtn: {
    flex: 1,
    padding: 14,
    borderRadius: borderRadius.md,
    backgroundColor: '#0FB6EB',
    alignItems: 'center',
  },
  addText: {
    fontSize: typography.sizes.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  gateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  gateCard: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(14, 14, 18, 0.65)' : 'rgba(18, 18, 22, 0.85)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    padding: 28,
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 8,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(24px) saturate(190%)',
      WebkitBackdropFilter: 'blur(24px) saturate(190%)',
    } as any : {}),
  },
  gateIconWrapper: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(15, 182, 235, 0.16)',
    borderWidth: 1.5,
    borderColor: 'rgba(15, 182, 235, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  gateTitle: {
    fontSize: 22,
    fontWeight: '800',
    fontFamily: typography.fonts.headingBold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: 12,
  },
  gateMessage: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: typography.fonts.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
  },
  gatePrimaryBtn: {
    backgroundColor: '#0FB6EB',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: borderRadius.lg,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#0FB6EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  gatePrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    fontFamily: typography.fonts.headingBold,
  },
  gateSecondaryBtn: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: borderRadius.lg,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.12)',
  },
  gateSecondaryBtnText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: typography.fonts.body,
  },
});
