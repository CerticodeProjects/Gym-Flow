import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Image,
  RefreshControl,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as SecureStore from 'expo-secure-store';
import { Check } from '../components/icons';
import { BackButton } from '../components/BackButton';
import * as Haptics from 'expo-haptics';
import { typography } from '../theme';
import { getStreakData, StreakData } from '../services/streakService';
import { getSyncRepository } from '../sync/SyncRepository';
import { useAuthStore } from '../store/authStore';
import { playStreakSwooshSound } from '../services/soundService';

const APPLE_FONT_FAMILY = Platform.OS === 'web'
  ? "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"
  : 'Manrope-Regular';

const LAST_SEEN_STREAK_KEY = 'gymflow_last_seen_streak_';

interface StreakScreenProps {
  navigation: any;
}

export const StreakScreen: React.FC<StreakScreenProps> = ({ navigation }) => {
  const userId = useAuthStore((s) => s.user?.id);
  const [streakData, setStreakData] = useState<StreakData | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Upward rolling number transition (old number vanishes upward, new number rises upward)
  const [prevAnimatedCount, setPrevAnimatedCount] = useState<number | null>(null);
  const rollProgress = useRef(new Animated.Value(1)).current;

  // Duplicate golden checked circle transfer animation on This Week row
  const [weekRowWidth, setWeekRowWidth] = useState<number>(0);
  const [transferAnimState, setTransferAnimState] = useState<{
    fromIdx: number;
    toIdx: number;
  } | null>(null);
  const transferProgress = useRef(new Animated.Value(0)).current;
  const todayPopScale = useRef(new Animated.Value(1)).current;
  const animatedOnceRef = useRef(false);

  const triggerStreakCelebration = useCallback(
    (fromNum: number, toNum: number, data: StreakData) => {
      setPrevAnimatedCount(fromNum);
      rollProgress.setValue(0);

      // Swoosh sound + tactile feedback
      playStreakSwooshSound();
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}

      Animated.timing(rollProgress, {
        toValue: 1,
        duration: 540,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }).start(() => {
        setPrevAnimatedCount(null);
      });

      // Duplicate yellow check transfer animation toward today's circle
      const todayIdx = data.weekDays.findIndex((d) => d.isToday && d.active);
      if (todayIdx >= 0) {
        const fromIdx = todayIdx > 0 && data.weekDays[todayIdx - 1]?.active ? todayIdx - 1 : Math.max(0, todayIdx - 1);
        setTransferAnimState({ fromIdx, toIdx: todayIdx });
        transferProgress.setValue(0);
        todayPopScale.setValue(0.65);

        Animated.sequence([
          Animated.timing(transferProgress, {
            toValue: 1,
            duration: 520,
            easing: Easing.bezier(0.25, 1, 0.5, 1),
            useNativeDriver: true,
          }),
          Animated.spring(todayPopScale, {
            toValue: 1,
            friction: 5,
            tension: 160,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setTransferAnimState(null);
        });
      }
    },
    [rollProgress, transferProgress, todayPopScale]
  );

  const loadStreak = useCallback(async () => {
    try {
      const data = await getStreakData();
      setStreakData(data);

      // Detect streak increment since last visit (e.g. 0 -> 1 or 1 -> 2)
      const storageKey = `${LAST_SEEN_STREAK_KEY}${userId ?? 'default'}`;
      let lastSeen: number | null = null;
      try {
        const raw = await SecureStore.getItemAsync(storageKey);
        if (raw !== null) {
          const parsed = parseInt(raw, 10);
          if (!isNaN(parsed)) lastSeen = parsed;
        }
      } catch {}

      if (data.streakCount > 0 && !animatedOnceRef.current) {
        if (lastSeen === null || data.streakCount > lastSeen) {
          animatedOnceRef.current = true;
          const startFrom = lastSeen !== null ? lastSeen : Math.max(0, data.streakCount - 1);
          triggerStreakCelebration(startFrom, data.streakCount, data);
        }
      }

      try {
        await SecureStore.setItemAsync(storageKey, String(data.streakCount));
      } catch {}
    } catch {
      // Ignore load error
    }
  }, [userId, triggerStreakCelebration]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const repo = getSyncRepository();
      await repo.getProgressHistory('all', { forceRefresh: true });
    } catch {}
    await loadStreak();
    setIsRefreshing(false);
  }, [loadStreak]);

  useFocusEffect(
    useCallback(() => {
      animatedOnceRef.current = false;
      loadStreak();
      try {
        const repo = getSyncRepository();
        repo
          .getProgressHistory('all', { forceRefresh: true })
          .then(() => {
            loadStreak();
          })
          .catch(() => {});
      } catch {}
    }, [loadStreak])
  );

  const handleBack = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    navigation.goBack();
  };

  const streakCount = streakData?.streakCount ?? 0;
  const streakTitle = streakData?.headline ?? (streakCount === 1 ? 'Day Streak!' : 'Days Streak!');
  const streakSubtitle =
    streakData?.subtitle ??
    (streakCount === 0
      ? 'Complete a workout today to ignite your daily flame!'
      : 'You’re on fire! Keep working out every day to keep your flame burning strong.');
  const streakStarted = streakData?.startDateFormatted ?? 'Not started';
  const athleteRank = streakData?.athleteRank ?? 'Bronze';
  const maxStreak = streakData?.maxStreak ?? 0;
  const weekDays = streakData?.weekDays ?? [];
  const workedOutToday = Boolean(streakData?.workedOutToday);

  // Upward roll interpolations
  const oldNumberTranslateY = rollProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -44],
  });
  const oldNumberOpacity = rollProgress.interpolate({
    inputRange: [0, 0.55, 1],
    outputRange: [1, 0.15, 0],
  });
  const newNumberTranslateY = rollProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [44, 0],
  });
  const newNumberOpacity = rollProgress.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0, 0.85, 1],
  });

  // Transfer circle geometry across the 7-day row
  const slotStep = weekDays.length > 1 && weekRowWidth > 36
    ? (weekRowWidth - 36) / (weekDays.length - 1)
    : 0;
  const transferFromX = transferAnimState ? transferAnimState.fromIdx * slotStep : 0;
  const transferToX = transferAnimState ? transferAnimState.toIdx * slotStep : 0;
  const transferTranslateX = transferProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [transferFromX, transferToX],
  });
  const transferScale = transferProgress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.95, 1.18, 1],
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Left-aligned Header matching ProgressScreen & CatalogScreen */}
      <View style={styles.headerRow}>
        <BackButton
          color="#FFFFFF"
          onPress={handleBack}
          accessibilityLabel="Go back"
        />
        <Text style={styles.headerTitle}>Daily Streak</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#FF7A00"
            colors={['#FF7A00']}
          />
        }
      >
        {/* Hero Flame Section */}
        <View style={styles.heroSection}>
          <Image
            source={require('../../assets/gif/Fire Streak Orange.gif')}
            style={styles.heroFlameGif}
            resizeMode="contain"
          />

          {/* Upward-Rolling Streak Number */}
          <View style={styles.streakNumberStage}>
            {prevAnimatedCount !== null && (
              <Animated.Text
                style={[
                  styles.streakNumber,
                  styles.streakNumberAbsolute,
                  {
                    opacity: oldNumberOpacity,
                    transform: [{ translateY: oldNumberTranslateY }],
                  },
                ]}
              >
                {prevAnimatedCount}
              </Animated.Text>
            )}
            <Animated.Text
              style={[
                styles.streakNumber,
                prevAnimatedCount !== null
                  ? {
                      opacity: newNumberOpacity,
                      transform: [{ translateY: newNumberTranslateY }],
                    }
                  : null,
              ]}
            >
              {streakCount}
            </Animated.Text>
          </View>

          <Text style={styles.streakTitle}>{streakTitle}</Text>
          <Text style={styles.streakSubtitle}>{streakSubtitle}</Text>
        </View>

        {/* 3-Stat Metric Summary Banner */}
        <View style={styles.statsBanner}>
          <View style={styles.statColumn}>
            <Text style={styles.statValue}>{streakStarted}</Text>
            <Text style={styles.statLabel}>Streak started</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statColumn}>
            <Text style={styles.statValue}>{athleteRank}</Text>
            <Text style={styles.statLabel}>Athlete Rank</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statColumn}>
            <Text style={styles.statValue}>{maxStreak}</Text>
            <Text style={styles.statLabel}>Max streak</Text>
          </View>
        </View>

        {/* This Week Section — laid directly on main #000000 background (no card container) */}
        <View style={styles.weekCalendarSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>This Week</Text>
            <Text style={styles.sectionHeaderSubtitle}>
              {workedOutToday ? 'Streak secured today' : 'Check in today'}
            </Text>
          </View>

          <View
            style={styles.weekDaysRow}
            onLayout={(e) => setWeekRowWidth(e.nativeEvent.layout.width)}
          >
            {weekDays.map((item) => {
              const singleLetter = item.day ? item.day.charAt(0).toUpperCase() : '';
              return (
                <View key={item.day} style={styles.dayCol}>
                  <Text
                    style={[
                      styles.dayNameText,
                      item.active && styles.dayNameTextActive,
                      item.isToday && styles.dayNameTextToday,
                    ]}
                  >
                    {singleLetter}
                  </Text>

                  <Animated.View
                    style={[
                      styles.dayCircle,
                      item.active ? styles.dayCircleActive : styles.dayCircleInactive,
                      item.isToday && !item.active && styles.dayCircleTodayOutline,
                      item.isToday && item.active ? { transform: [{ scale: todayPopScale }] } : null,
                    ]}
                  >
                    {item.active ? (
                      <Check size={18} color="#FFFFFF" strokeWidth={3} />
                    ) : null}
                  </Animated.View>
                </View>
              );
            })}

            {/* Duplicated Yellow Checked Circle Transferring to Current Day */}
            {transferAnimState && slotStep > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.transferCircleOverlay,
                  {
                    transform: [
                      { translateX: transferTranslateX },
                      { scale: transferScale },
                    ],
                  },
                ]}
              >
                <Check size={18} color="#FFFFFF" strokeWidth={3} />
              </Animated.View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default StreakScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
    position: 'relative',
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    zIndex: 10,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#FFFFFF',
    fontFamily: APPLE_FONT_FAMILY,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },

  // Hero section with Flame
  heroSection: {
    alignItems: 'center',
    position: 'relative',
    marginTop: 8,
    marginBottom: 24,
  },
  heroFlameGif: {
    width: 140,
    height: 140,
    zIndex: 1,
    marginTop: 4,
    marginBottom: 6,
  },
  streakNumberStage: {
    height: 74,
    minWidth: 120,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  streakNumberAbsolute: {
    position: 'absolute',
  },
  streakNumber: {
    fontFamily: typography.fonts.headingBlack || typography.fonts.headingBold,
    fontSize: 64,
    fontWeight: '900',
    color: '#FF6B00',
    lineHeight: 70,
    letterSpacing: -1.5,
    textAlign: 'center',
  },
  streakTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 26,
    fontWeight: '800',
    color: '#FF7A00',
    letterSpacing: -0.4,
    marginBottom: 8,
    textAlign: 'center',
  },
  streakSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: 14,
    color: '#A1A1A6',
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 20,
  },

  // 3-Stat Metric Row
  statsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Platform.OS === 'web' ? 'rgba(18, 18, 22, 0.65)' : '#121214',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 12,
    marginBottom: 28,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 6,
  },
  statColumn: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  statLabel: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: '#71717A',
    fontWeight: '500',
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },

  // Section Headers
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  sectionHeaderTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  sectionHeaderSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: 12,
    color: '#71717A',
    fontWeight: '500',
  },

  // Week Days Tracker Row directly on #000000 background (no container card)
  weekCalendarSection: {
    paddingHorizontal: 4,
    marginBottom: 28,
  },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'relative',
  },
  dayCol: {
    alignItems: 'center',
    gap: 10,
  },
  dayNameText: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 13,
    fontWeight: '700',
    color: '#71717A',
  },
  dayNameTextActive: {
    color: '#A1A1AA',
  },
  dayNameTextToday: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleActive: {
    backgroundColor: '#FFA01C',
    shadowColor: '#FFA01C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  dayCircleInactive: {
    backgroundColor: '#1C1C1E',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  dayCircleTodayOutline: {
    borderColor: '#FFA01C',
    borderWidth: 1.5,
  },
  transferCircleOverlay: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFB020',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFA01C',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 10,
    elevation: 8,
  },
});
