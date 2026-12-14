import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Flame, Award, Calendar, CheckCircle2 } from '../components/icons';
import { BackButton } from '../components/BackButton';
import * as Haptics from 'expo-haptics';
import { colors, typography, spacing } from '../theme';
import { getStreakData, StreakData } from '../services/streakService';
import { getSyncRepository } from '../sync/SyncRepository';

interface StreakScreenProps {
  navigation: any;
}

interface Milestone {
  days: number;
  title: string;
  subtitle: string;
  badge: string;
}

const STREAK_MILESTONES: Milestone[] = [
  { days: 3, title: 'Bronze Spark', subtitle: 'Momentum Builder', badge: 'Top 25%' },
  { days: 7, title: 'Silver Flame', subtitle: 'Consistency Master', badge: 'Top 10%' },
  { days: 14, title: 'Gold Blaze', subtitle: 'Dedicated Athlete', badge: 'Top 5%' },
  { days: 30, title: 'Diamond Inferno', subtitle: 'Elite Fitness Legend', badge: 'Top 1%' },
];

export const StreakScreen: React.FC<StreakScreenProps> = ({ navigation }) => {
  const [streakData, setStreakData] = useState<StreakData | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadStreak = useCallback(async () => {
    try {
      const data = await getStreakData();
      setStreakData(data);
    } catch {
      // Ignore load error
    }
  }, []);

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
      loadStreak();
      // Optimistically fetch remote progress history if available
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

  const handleStartWorkout = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
    // Route to the CatalogTab within MainTabs
    navigation.navigate('MainTabs', { screen: 'CatalogTab' });
  };

  const handleOpenHistory = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    navigation.navigate('WorkoutHistoryScreen');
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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <BackButton
          style={styles.backButton}
          onPress={handleBack}
          accessibilityLabel="Go back"
        />
        <Text style={styles.navTitle}>Daily Streak</Text>
        <TouchableOpacity
          style={styles.historyNavBtn}
          onPress={handleOpenHistory}
          accessibilityRole="button"
          accessibilityLabel="View workout history"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Calendar size={20} color="#FFFFFF" />
        </TouchableOpacity>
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

          {/* Streak Number and Headline */}
          <Text style={styles.streakNumber}>{streakCount}</Text>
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

        {/* Week Days Tracker Carousel / Row */}
        <View style={styles.weekCalendarSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>This Week</Text>
            <Text style={styles.sectionHeaderSubtitle}>
              {workedOutToday ? 'Streak secured today' : 'Session pending today'}
            </Text>
          </View>

          <View style={styles.weekDaysRow}>
            {weekDays.map((item) => {
              const dayNum = item.dateKey ? item.dateKey.split('-')[2] : '';
              const dayNumInt = dayNum ? parseInt(dayNum, 10) : '';

              return (
                <View key={item.day} style={styles.dayCol}>
                  {/* Weekday Name Label */}
                  <Text
                    style={[
                      styles.dayNameText,
                      item.active && styles.dayNameTextActive,
                      item.isToday && styles.dayNameTextToday,
                    ]}
                  >
                    {item.day}
                  </Text>

                  {/* Vertical Day Capsule Pill */}
                  <View
                    style={[
                      styles.dayCapsule,
                      item.active ? styles.dayCapsuleActive : styles.dayCapsuleInactive,
                      item.isToday && styles.dayCapsuleToday,
                    ]}
                  >
                    {item.active ? (
                      <Image
                        source={require('../../assets/gif/Fire Streak Orange.gif')}
                        style={styles.capsuleFlameGif}
                        resizeMode="contain"
                      />
                    ) : (
                      <Flame size={18} color="rgba(255, 255, 255, 0.16)" />
                    )}
                    <Text
                      style={[
                        styles.dayNumberText,
                        item.active && styles.dayNumberTextActive,
                        item.isToday && styles.dayNumberTextToday,
                      ]}
                    >
                      {dayNumInt}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Action / Status Badge */}
          {workedOutToday ? (
            <View style={styles.todayCompletedBadge}>
              <View style={styles.todayCompletedDot} />
              <Text style={styles.todayCompletedText}>
                Today&apos;s workout completed! Streak secured.
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.workoutCtaButton}
              activeOpacity={0.8}
              onPress={handleStartWorkout}
              testID="start-workout-cta"
            >
              <Flame size={20} color="#000000" />
              <Text style={styles.workoutCtaText}>Start Today&apos;s Workout</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Streak Milestones Section */}
        <View style={styles.milestonesSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>Milestones</Text>
            <Text style={styles.sectionHeaderSubtitle}>Build your legacy</Text>
          </View>

          <View style={styles.milestonesList}>
            {STREAK_MILESTONES.map((m) => {
              const isUnlocked = maxStreak >= m.days;
              const progressPct = Math.min(100, Math.round((maxStreak / m.days) * 100));

              return (
                <View
                  key={m.days}
                  style={[
                    styles.milestoneCard,
                    isUnlocked && styles.milestoneCardUnlocked,
                  ]}
                >
                  <View
                    style={[
                      styles.milestoneIconWrap,
                      isUnlocked ? styles.milestoneIconWrapUnlocked : styles.milestoneIconWrapLocked,
                    ]}
                  >
                    {isUnlocked ? (
                      <Award size={20} color="#FF7A00" />
                    ) : (
                      <Award size={20} color="#52525B" />
                    )}
                  </View>

                  <View style={styles.milestoneInfo}>
                    <View style={styles.milestoneTitleRow}>
                      <Text style={styles.milestoneTitle}>{m.title}</Text>
                      <View
                        style={[
                          styles.milestoneBadge,
                          isUnlocked ? styles.milestoneBadgeUnlocked : styles.milestoneBadgeLocked,
                        ]}
                      >
                        <Text
                          style={[
                            styles.milestoneBadgeText,
                            isUnlocked && styles.milestoneBadgeTextUnlocked,
                          ]}
                        >
                          {isUnlocked ? 'UNLOCKED' : `${m.days} DAYS`}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.milestoneSubtitle}>{m.subtitle}</Text>

                    {/* Progress Bar for Locked / Progressed Milestones */}
                    {!isUnlocked && (
                      <View style={styles.progressBarTrack}>
                        <View style={[styles.progressBarFill, { width: `${progressPct}%` }]} />
                      </View>
                    )}
                  </View>

                  {isUnlocked && (
                    <CheckCircle2 size={18} color="#34C759" style={{ marginLeft: 6 }} />
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Shortcut to Full Workout History */}
        <TouchableOpacity
          style={styles.historyShortcutCard}
          onPress={handleOpenHistory}
          activeOpacity={0.8}
        >
          <View style={styles.historyShortcutLeft}>
            <Calendar size={18} color="#FF7A00" />
            <Text style={styles.historyShortcutText}>View Complete Workout History</Text>
          </View>
          <Text style={styles.historyShortcutArrow}>›</Text>
        </TouchableOpacity>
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
  navBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    zIndex: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Platform.OS === 'web' ? 'rgba(22, 22, 26, 0.65)' : '#161616',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        } as any)
      : {}),
  },
  historyNavBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Platform.OS === 'web' ? 'rgba(22, 22, 26, 0.65)' : '#161616',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        } as any)
      : {}),
  },
  navTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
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
    marginTop: 10,
    marginBottom: 24,
  },
  heroFlameGif: {
    width: 140,
    height: 140,
    zIndex: 1,
    marginTop: 4,
    marginBottom: 6,
  },
  capsuleFlameGif: {
    width: 22,
    height: 22,
    marginBottom: 2,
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
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(20px) saturate(190%)',
          WebkitBackdropFilter: 'blur(20px) saturate(190%)',
        } as any)
      : {}),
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
    marginBottom: 14,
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

  // Week Days Tracker Row
  weekCalendarSection: {
    paddingHorizontal: 2,
    marginBottom: 28,
  },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayCol: {
    alignItems: 'center',
    gap: 6,
  },
  dayNameText: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 12,
    fontWeight: '600',
    color: '#52525B',
  },
  dayNameTextActive: {
    color: '#D4D4D8',
  },
  dayNameTextToday: {
    color: '#FF7A00',
    fontWeight: '800',
  },
  dayCapsule: {
    width: 44,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    paddingVertical: 4,
    gap: 3,
  },
  dayCapsuleActive: {
    backgroundColor: '#1C130D',
    borderColor: 'rgba(255, 122, 0, 0.4)',
  },
  dayCapsuleToday: {
    backgroundColor: '#26180E',
    borderColor: '#FF7A00',
    shadowColor: '#FF6B00',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  dayCapsuleInactive: {
    backgroundColor: '#121214',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  dayNumberText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: '#52525B',
    fontWeight: '600',
  },
  dayNumberTextActive: {
    color: '#E4E4E7',
  },
  dayNumberTextToday: {
    color: '#FF7A00',
    fontWeight: '800',
  },

  // Dynamic Call to action / Status banner
  todayCompletedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'rgba(52, 199, 89, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.3)',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 20,
  },
  todayCompletedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34C759',
  },
  todayCompletedText: {
    fontFamily: typography.fonts.body,
    fontSize: 13.5,
    color: '#34C759',
    fontWeight: '600',
  },
  workoutCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FF7A00',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    marginTop: 20,
    shadowColor: '#FF7A00',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  workoutCtaText: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 15,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: -0.2,
  },

  // Milestones Section
  milestonesSection: {
    marginBottom: 20,
  },
  milestonesList: {
    gap: 10,
  },
  milestoneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Platform.OS === 'web' ? 'rgba(18, 18, 22, 0.65)' : '#121214',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 14,
  },
  milestoneCardUnlocked: {
    borderColor: 'rgba(255, 122, 0, 0.3)',
    backgroundColor: Platform.OS === 'web' ? 'rgba(28, 20, 14, 0.65)' : '#18120C',
  },
  milestoneIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  milestoneIconWrapLocked: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  milestoneIconWrapUnlocked: {
    backgroundColor: 'rgba(255, 122, 0, 0.16)',
  },
  milestoneInfo: {
    flex: 1,
  },
  milestoneTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  milestoneTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  milestoneSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: 12,
    color: '#71717A',
  },
  milestoneBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  milestoneBadgeLocked: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  milestoneBadgeUnlocked: {
    backgroundColor: 'rgba(255, 122, 0, 0.2)',
  },
  milestoneBadgeText: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 10,
    fontWeight: '700',
    color: '#71717A',
  },
  milestoneBadgeTextUnlocked: {
    color: '#FF7A00',
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FF7A00',
    borderRadius: 2,
  },

  // Shortcut to history
  historyShortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  historyShortcutLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  historyShortcutText: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#E4E4E7',
  },
  historyShortcutArrow: {
    fontSize: 20,
    color: '#71717A',
    fontWeight: '300',
    lineHeight: 20,
  },
});
