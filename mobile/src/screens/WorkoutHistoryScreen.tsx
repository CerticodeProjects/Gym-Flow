import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import {
  Clock,
  Flame,
  Dumbbell,
  CheckCircle2,
  Calendar,
  Sparkles,
  Award,
} from '../components/icons';
import { BackButton } from '../components/BackButton';
import { colors, typography } from '../theme';
import { EmptyState } from '../components/EmptyState';
import { useWorkoutHistoryStore, WorkoutHistoryItem } from '../store/workoutHistoryStore';

export const WorkoutHistoryScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { history, isLoading, loadHistory } = useWorkoutHistoryStore();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Reload and reconcile SQLite / sync history whenever screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadHistory(false);
    }, [loadHistory])
  );

  // Pull-to-refresh handler triggers remote sync and SQLite reload
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Haptics optional
    }

    try {
      await loadHistory(true);
    } finally {
      setIsRefreshing(false);
    }
  }, [loadHistory]);

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '0m';
    if (seconds < 60) return `${seconds}s`;
    
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const remainingSecs = seconds % 60;

    if (hours > 0) {
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
    if (remainingSecs === 0) return `${mins}m`;
    return `${mins}m ${remainingSecs}s`;
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const isToday =
        date.getDate() === now.getDate() &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();

      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const isYesterday =
        date.getDate() === yesterday.getDate() &&
        date.getMonth() === yesterday.getMonth() &&
        date.getFullYear() === yesterday.getFullYear();

      const timeStr = date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      if (isToday) {
        return `Today at ${timeStr}`;
      }
      if (isYesterday) {
        return `Yesterday at ${timeStr}`;
      }
      return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${timeStr}`;
    } catch {
      return isoString;
    }
  };

  // Compute aggregate totals across all historical workouts
  const totalWorkouts = history.length;
  const totalSeconds = history.reduce((sum, h) => sum + (h.duration_seconds || 0), 0);
  const totalCalories = history.reduce((sum, h) => sum + (h.calories_burned || 0), 0);

  const renderHeaderSummary = () => {
    if (totalWorkouts === 0) return null;

    return (
      <View style={styles.summaryContainer}>
        <View style={styles.summaryItem}>
          <View style={styles.summaryIconWrap}>
            <Award size={14} color="#EC6B3D" />
          </View>
          <Text style={styles.summaryValue}>{totalWorkouts}</Text>
          <Text style={styles.summaryLabel}>Workouts</Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.summaryItem}>
          <View style={styles.summaryIconWrap}>
            <Clock size={14} color="#EC6B3D" />
          </View>
          <Text style={styles.summaryValue}>{formatDuration(totalSeconds)}</Text>
          <Text style={styles.summaryLabel}>Total Time</Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.summaryItem}>
          <View style={styles.summaryIconWrap}>
            <Flame size={14} color="#EC6B3D" />
          </View>
          <Text style={styles.summaryValue}>{totalCalories.toLocaleString()}</Text>
          <Text style={styles.summaryLabel}>Total Kcal</Text>
        </View>
      </View>
    );
  };

  const renderHistoryCard = ({ item }: { item: WorkoutHistoryItem }) => {
    return (
      <View style={styles.historyCard}>
        {/* Top Meta Row */}
        <View style={styles.cardHeaderRow}>
          <View style={styles.dateWrap}>
            <Calendar size={13} color="#EC6B3D" />
            <Text style={styles.dateText}>{formatDate(item.completed_at)}</Text>
          </View>
          <View style={styles.completedBadge}>
            <CheckCircle2 size={11} color="#EC6B3D" strokeWidth={2.5} />
            <Text style={styles.completedBadgeText}>COMPLETED</Text>
          </View>
        </View>

        {/* Main Info Row */}
        <View style={styles.mainInfoRow}>
          <View style={styles.iconSquircle}>
            <Dumbbell size={22} color="#FFFFFF" />
          </View>

          <View style={styles.titleInfo}>
            <Text style={styles.categoryText}>
              {item.category?.toUpperCase() || 'CUSTOM WORKOUT'}
            </Text>
            <Text style={styles.workoutTitle} numberOfLines={1}>
              {item.workout_title}
            </Text>
            {item.total_exercises > 0 ? (
              <Text style={styles.exercisesCountText}>
                {item.exercises_completed}/{item.total_exercises} exercises finished
              </Text>
            ) : null}
          </View>
        </View>

        {/* Bottom Metrics Strip */}
        <View style={styles.statsStrip}>
          <View style={styles.statItem}>
            <Clock size={13} color="#EC6B3D" />
            <Text style={styles.statText}>
              {formatDuration(item.duration_seconds)}
            </Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statItem}>
            <Flame size={13} color="#EC6B3D" />
            <Text style={styles.statText}>{item.calories_burned} kcal</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statItem}>
            <Sparkles size={13} color="#EC6B3D" />
            <Text style={styles.statText}>100% Target</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* 1. TOP HEADER */}
      <View style={styles.header}>
        <BackButton
          style={styles.backButton}
          color="#EC6B3D"
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        />

        <Text style={styles.headerTitle}>Workout History</Text>

        <View style={styles.headerSpacer} />
      </View>

      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        renderItem={renderHistoryCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={renderHeaderSummary}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#EC6B3D"
            colors={['#EC6B3D']}
          />
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#EC6B3D" />
              <Text style={styles.loadingText}>Loading workout logs...</Text>
            </View>
          ) : (
            <EmptyState
              icon={Dumbbell}
              iconColor="#EC6B3D"
              title="No Workout History"
              description="Complete a workout session to see your training logs and stats recorded here."
              actionLabel="Return to Workouts"
              actionBackgroundColor="#EC6B3D"
              actionTextColor="#FFFFFF"
              onAction={() => navigation.goBack()}
            />
          )
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#000000',
    borderBottomWidth: 1,
    borderBottomColor: '#1C1C1E',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1C1E',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: typography.fonts.headingBold,
    color: '#FFFFFF',
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 38,
  },

  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },

  /* Aggregate Summary Header */
  summaryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#161618',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#242426',
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  summaryItem: {
    alignItems: 'center',
    flex: 1,
  },
  summaryIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(236, 107, 61, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
    fontFamily: typography.fonts.headingBold,
    color: '#FFFFFF',
    fontWeight: '700',
    marginBottom: 2,
  },
  summaryLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.body,
    color: '#8E8E93',
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#2C2C2E',
  },

  /* Loading Container */
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: typography.fonts.body,
    color: '#8E8E93',
  },

  /* History Card */
  historyCard: {
    backgroundColor: '#161618',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#242426',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  dateWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateText: {
    fontSize: 12,
    fontFamily: typography.fonts.body,
    color: '#8E8E93',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(236, 107, 61, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  completedBadgeText: {
    fontSize: 10,
    fontFamily: typography.fonts.headingBold,
    color: '#EC6B3D',
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  mainInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconSquircle: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#EC6B3D',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titleInfo: {
    flex: 1,
  },
  categoryText: {
    fontSize: 10,
    fontFamily: typography.fonts.headingBold,
    color: '#8E8E93',
    letterSpacing: 0.5,
    marginBottom: 1,
  },
  workoutTitle: {
    fontSize: 16,
    fontFamily: typography.fonts.headingBold,
    color: '#FFFFFF',
    fontWeight: '700',
    marginBottom: 2,
  },
  exercisesCountText: {
    fontSize: 12,
    fontFamily: typography.fonts.body,
    color: '#8E8E93',
  },

  /* Stats Strip */
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#202022',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statText: {
    fontSize: 12,
    fontFamily: typography.fonts.headingMedium,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#2C2C2E',
  },
});
