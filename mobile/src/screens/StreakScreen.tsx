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
import { Check } from '../components/icons';
import { BackButton } from '../components/BackButton';
import * as Haptics from 'expo-haptics';
import { typography } from '../theme';
import { getStreakData, StreakData } from '../services/streakService';
import { getSyncRepository } from '../sync/SyncRepository';

interface StreakScreenProps {
  navigation: any;
}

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
          onPress={handleBack}
          accessibilityLabel="Go back"
        />
        <Text style={styles.navTitle}>Daily Streak</Text>
        <View style={styles.navSpacer} />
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

        {/* Week Days Tracker Row (Clean Circle + Checkmark UI) */}
        <View style={styles.weekCalendarSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>This Week</Text>
            <Text style={styles.sectionHeaderSubtitle}>
              {workedOutToday ? 'Streak secured today' : 'Check in today'}
            </Text>
          </View>

          <View style={styles.weekCard}>
            <View style={styles.weekDaysRow}>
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

                    <View
                      style={[
                        styles.dayCircle,
                        item.active ? styles.dayCircleActive : styles.dayCircleInactive,
                        item.isToday && !item.active && styles.dayCircleTodayOutline,
                      ]}
                    >
                      {item.active ? (
                        <Check size={18} color="#FFFFFF" strokeWidth={3} />
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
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
  navBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    zIndex: 10,
  },
  navSpacer: {
    width: 38,
    height: 38,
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
  weekCard: {
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 14,
  },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
});
