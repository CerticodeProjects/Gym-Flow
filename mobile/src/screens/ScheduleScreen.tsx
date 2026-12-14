import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  ScrollView,
  Pressable,
  PanResponder,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import {
  Calendar,
  Clock,
  MapPin,
  User,
  Users,
  ChevronLeft,
  ChevronRight,
  XCircle,
  X,
  ShieldAlert,
  List as ListIcon,
  CalendarDays,
  Play,
  Plus,
  Dumbbell,
  Flame,
  Zap,
  CheckCircle2,
  Activity,
  RotateCcw,
  Sparkles,
} from '../components/icons';
import { BackButton } from '../components/BackButton';
import { colors, typography, borderRadius, spacing } from '../theme';
import { SessionCardSkeleton } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { ErrorCard } from '../components/ErrorCard';
import { getSyncRepository } from '../sync/SyncRepository';
import { useCustomWorkoutsStore } from '../store/customWorkoutsStore';
import type { Session, MemberProfile } from '../types';

type FilterTab = 'all' | 'booked' | 'classes' | 'plan';

interface DailySplitPlan {
  dayIndex: number; // 0 = Sun, 1 = Mon ...
  dayName: string;
  title: string;
  subtitle: string;
  category: string;
  duration_minutes: number;
  calories: number;
  intensity: 'High' | 'Moderate' | 'Recovery';
  targetMuscles: string[];
  recommendedWorkoutId?: string;
  isCustom?: boolean;
  customId?: string;
}

const WEEKLY_SPLIT_PRESETS: Record<number, DailySplitPlan> = {
  1: {
    dayIndex: 1,
    dayName: 'Monday',
    title: 'Push Day: Chest & Triceps',
    subtitle: 'Compound benching, overhead pressing & tricep extensions',
    category: 'Chest & Arms',
    duration_minutes: 45,
    calories: 340,
    intensity: 'High',
    targetMuscles: ['Chest', 'Shoulders', 'Triceps'],
    recommendedWorkoutId: '1',
  },
  2: {
    dayIndex: 2,
    dayName: 'Tuesday',
    title: 'Pull Day: Back & Biceps',
    subtitle: 'Deadlifts, heavy rows & bicep hypertrophy curves',
    category: 'Back & Biceps',
    duration_minutes: 50,
    calories: 360,
    intensity: 'High',
    targetMuscles: ['Lats', 'Upper Back', 'Biceps'],
    recommendedWorkoutId: '2',
  },
  3: {
    dayIndex: 3,
    dayName: 'Wednesday',
    title: 'Leg Day Crusher',
    subtitle: 'Barbell squats, Romanian deadlifts & calf burn',
    category: 'Lower Body',
    duration_minutes: 50,
    calories: 420,
    intensity: 'High',
    targetMuscles: ['Quadriceps', 'Hamstrings', 'Glutes'],
    recommendedWorkoutId: '3',
  },
  4: {
    dayIndex: 4,
    dayName: 'Thursday',
    title: 'Core & Functional Mobility',
    subtitle: 'Midsection isometric endurance, hips & spine flow',
    category: 'Core & Mobility',
    duration_minutes: 35,
    calories: 210,
    intensity: 'Recovery',
    targetMuscles: ['Abs', 'Obliques', 'Lower Back'],
    recommendedWorkoutId: '8',
  },
  5: {
    dayIndex: 5,
    dayName: 'Friday',
    title: 'Upper Body Hypertrophy',
    subtitle: 'Incline presses, lateral raises & pull variations',
    category: 'Upper Body',
    duration_minutes: 45,
    calories: 350,
    intensity: 'High',
    targetMuscles: ['Chest', 'Lats', 'Delts', 'Arms'],
    recommendedWorkoutId: '4',
  },
  6: {
    dayIndex: 6,
    dayName: 'Saturday',
    title: 'Full Body HIIT Conditioning',
    subtitle: 'Metabolic circuits, kettlebell swings & sprint intervals',
    category: 'Conditioning',
    duration_minutes: 40,
    calories: 390,
    intensity: 'High',
    targetMuscles: ['Full Body', 'Cardio'],
    recommendedWorkoutId: '6',
  },
  0: {
    dayIndex: 0,
    dayName: 'Sunday',
    title: 'Active Recovery & Mobility',
    subtitle: 'Low-impact stretching, joint decompression & brisk walk',
    category: 'Recovery',
    duration_minutes: 30,
    calories: 140,
    intensity: 'Recovery',
    targetMuscles: ['Fascia', 'Joints', 'Hamstrings'],
    recommendedWorkoutId: '7',
  },
};

export const ScheduleScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [bookingInProgressId, setBookingInProgressId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [weekOffset, setWeekOffset] = useState(0); // 0 = current week
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    const today = new Date();
    const parts = today.toISOString().split('T');
    return parts[0] ?? '';
  });
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);

  const { customWorkouts } = useCustomWorkoutsStore();
  const repo = getSyncRepository();

  // Membership status check (active vs past_due/cancelled/expired)
  const isMembershipActive = profile?.membership
    ? profile.membership.status === 'active'
    : true;

  const loadSessions = useCallback(async (forceRefresh = false) => {
    setError(null);
    try {
      const [sessionsData, profileData] = await Promise.all([
        repo.getSessions({ forceRefresh, scope: 'all' }),
        repo.getProfile({ forceRefresh }).catch(() => null),
      ]);
      setSessions(sessionsData);
      if (profileData) {
        setProfile(profileData);
      }
    } catch {
      setError('Unable to sync live schedule with gym servers. Showing cached schedule.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [repo]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [sessionsData, profileData] = await Promise.all([
            repo.getSessions({ forceRefresh: false, scope: 'all' }),
            repo.getProfile({ forceRefresh: false }).catch(() => null),
          ]);
          if (active) {
            setSessions(sessionsData);
            if (profileData) setProfile(profileData);
          }
        } catch {
          if (active) setError('Unable to sync live schedule with gym servers. Showing cached schedule.');
        } finally {
          if (active) setIsLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [repo])
  );

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadSessions(true);
  };

  const handleBookSession = async (session: Session) => {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Ignore
    }

    setBookingInProgressId(session.id);
    try {
      const result = await repo.bookSession(session.id);
      if (result.success) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === session.id
              ? { ...s, is_booked: true, can_cancel: true, status: 'scheduled' }
              : s
          )
        );
        setSelectedSession((prev) =>
          prev && prev.id === session.id
            ? { ...prev, is_booked: true, can_cancel: true, status: 'scheduled' }
            : prev
        );
        Alert.alert(
          'Class Confirmed! 🎯',
          `You are confirmed for "${session.title}". We've reserved your spot.`,
          [{ text: 'Awesome', style: 'default' }]
        );
      } else {
        Alert.alert('Booking Notice', result.message || 'Unable to complete reservation.');
      }
    } catch {
      Alert.alert('Booking Error', 'Could not reserve session. Please try again.');
    } finally {
      setBookingInProgressId(null);
    }
  };

  const handleCancelSession = async (session: Session) => {
    Alert.alert(
      'Cancel Reservation',
      `Are you sure you want to cancel your spot for "${session.title}"?`,
      [
        { text: 'Keep Reservation', style: 'cancel' },
        {
          text: 'Opt Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            } catch {
              // Ignore
            }

            const res = await repo.cancelSession(session.id, 'User cancelled');
            if (res.success) {
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === session.id
                    ? { ...s, is_booked: false, status: 'cancelled_by_member', can_cancel: false }
                    : s
                )
              );
              setSelectedSession((prev) =>
                prev && prev.id === session.id
                  ? { ...prev, is_booked: false, status: 'cancelled_by_member', can_cancel: false }
                  : prev
              );
              Alert.alert('Reservation Cancelled', 'Your reservation was successfully removed.');
            }
          },
        },
      ]
    );
  };

  // Generate 7 days for current weekOffset (Monday to Sunday)
  const weekDays = useMemo(() => {
    const now = new Date();
    // Monday as start of week
    const currentDay = now.getDay(); // 0 is Sunday, 1 is Monday
    const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;

    const monday = new Date(now);
    monday.setDate(now.getDate() + distanceToMonday + weekOffset * 7);

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);

      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const isoDate = `${yyyy}-${mm}-${dd}`;

      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayNum = d.getDate();
      const isToday =
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();

      // Check if there are sessions on this date
      const hasSessions = sessions.some((s) => {
        if (!s.starts_at) return false;
        return s.starts_at.startsWith(isoDate);
      });

      days.push({
        isoDate,
        dayName,
        dayNum,
        dayOfWeek: d.getDay(),
        isToday,
        hasSessions,
        fullDate: d,
      });
    }
    return days;
  }, [weekOffset, sessions]);

  const getWeekRangeLabel = (offset: number) => {
    if (weekDays.length < 7 || !weekDays[0] || !weekDays[6]) return '';
    const start = weekDays[0].fullDate;
    const end = weekDays[6].fullDate;
    const startMonth = start.toLocaleString('default', { month: 'short' });
    const endMonth = end.toLocaleString('default', { month: 'short' });
    return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}`;
  };

  // Active selected date
  const activeDateStr = useMemo(() => {
    if (weekDays.some((d) => d.isoDate === selectedDateStr)) {
      return selectedDateStr;
    }
    return weekDays[0]?.isoDate ?? selectedDateStr;
  }, [weekDays, selectedDateStr]);

  const selectedDayObject = useMemo(() => {
    return weekDays.find((d) => d.isoDate === activeDateStr) ?? weekDays[0];
  }, [weekDays, activeDateStr]);

  const selectedDayInfo = useMemo(() => {
    if (!selectedDayObject) return '';
    return selectedDayObject.fullDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }, [selectedDayObject]);

  // Workout Routine for the selected day
  const dailyWorkoutRoutine: DailySplitPlan = useMemo(() => {
    const defaultPreset = WEEKLY_SPLIT_PRESETS[1] || {
      dayIndex: 1,
      dayName: 'Monday',
      title: 'Push Day: Chest & Triceps',
      subtitle: 'Compound benching, overhead pressing & tricep extensions',
      category: 'Chest & Arms',
      duration_minutes: 45,
      calories: 340,
      intensity: 'High',
      targetMuscles: ['Chest', 'Triceps', 'Shoulders'],
    };
    if (!selectedDayObject) return { ...defaultPreset, isCustom: false };
    const dow = selectedDayObject.dayOfWeek;

    // Check if user has a custom workout routine
    const customMatch = customWorkouts.find(
      (w) =>
        w.title.toLowerCase().includes(selectedDayObject.dayName.toLowerCase()) ||
        (dow === 1 && w.category?.toLowerCase() === 'chest') ||
        (dow === 2 && w.category?.toLowerCase() === 'back') ||
        (dow === 3 && w.category?.toLowerCase() === 'legs')
    );

    if (customMatch) {
      return {
        dayIndex: dow,
        dayName: selectedDayObject.dayName,
        isCustom: true,
        customId: customMatch.id,
        title: customMatch.title,
        subtitle: `${customMatch.routineExercises?.length || 4} custom tailored exercises`,
        category: customMatch.category || 'Custom Split',
        duration_minutes: customMatch.duration_minutes || 45,
        calories: customMatch.calories || 350,
        intensity: 'High' as const,
        targetMuscles: [customMatch.category || 'All Muscles'],
      };
    }

    const preset = WEEKLY_SPLIT_PRESETS[dow] ?? defaultPreset;
    return {
      isCustom: false,
      ...preset,
    };
  }, [selectedDayObject, customWorkouts]);

  // Filtered sessions based on viewMode, activeDateStr, and filterTab
  const filteredSessions = useMemo(() => {
    let list = sessions;

    if (viewMode === 'list') {
      if (weekDays.length < 7 || !weekDays[0] || !weekDays[6]) return list;
      const startIso = weekDays[0].isoDate;
      const endIso = weekDays[6].isoDate;
      list = list.filter((s) => {
        if (!s.starts_at) return true;
        const sessionDate = s.starts_at.split('T')[0] ?? '';
        return sessionDate >= startIso && sessionDate <= endIso;
      });
    } else {
      list = list.filter((s) => {
        if (!s.starts_at) return false;
        return s.starts_at.startsWith(activeDateStr);
      });
    }

    // Apply Filter Tabs
    if (filterTab === 'booked') {
      return list.filter((s) => s.is_booked || s.can_cancel || s.status === 'booked');
    }
    if (filterTab === 'classes') {
      return list.filter((s) => !s.is_booked && s.status === 'scheduled');
    }
    if (filterTab === 'plan') {
      // Plan tab focuses on routine workout, so hide class list or show booked only
      return [];
    }

    return list;
  }, [sessions, viewMode, activeDateStr, weekDays, filterTab]);

  const handleNextDay = useCallback(() => {
    const currentIndex = weekDays.findIndex((d) => d.isoDate === activeDateStr);
    if (currentIndex >= 0 && currentIndex < weekDays.length - 1) {
      const next = weekDays[currentIndex + 1];
      if (next) setSelectedDateStr(next.isoDate);
    } else {
      setWeekOffset((w) => w + 1);
    }
  }, [weekDays, activeDateStr]);

  const handlePrevDay = useCallback(() => {
    const currentIndex = weekDays.findIndex((d) => d.isoDate === activeDateStr);
    if (currentIndex > 0) {
      const prev = weekDays[currentIndex - 1];
      if (prev) setSelectedDateStr(prev.isoDate);
    } else {
      setWeekOffset((w) => w - 1);
    }
  }, [weekDays, activeDateStr]);

  const handleJumpToToday = useCallback(() => {
    const today = new Date();
    const parts = today.toISOString().split('T');
    setWeekOffset(0);
    setSelectedDateStr(parts[0] ?? '');
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return Math.abs(gestureState.dx) > 35 && Math.abs(gestureState.dy) < 40;
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dx < -50) {
            handleNextDay();
          } else if (gestureState.dx > 50) {
            handlePrevDay();
          }
        },
      }),
    [handleNextDay, handlePrevDay]
  );

  const handleStartWorkout = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Ignore
    }
    if (dailyWorkoutRoutine.isCustom && dailyWorkoutRoutine.customId) {
      navigation.navigate('CustomWorkoutDetailScreen', {
        routineId: dailyWorkoutRoutine.customId,
      });
    } else {
      navigation.navigate('WorkoutDetail', {
        workoutId: dailyWorkoutRoutine.recommendedWorkoutId || '1',
      });
    }
  };

  const renderDailyRoutineCard = () => {
    if (filterTab === 'booked') return null;

    return (
      <View style={styles.routineSection}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleRow}>
            <Dumbbell size={16} color={colors.primary} />
            <Text style={styles.sectionTitle}>
              {selectedDayObject?.isToday ? "Today's Training Plan" : `${selectedDayObject?.dayName}'s Plan`}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.addRoutinePill}
            onPress={() => navigation.navigate('WorkoutSelectScreen')}
            accessibilityRole="button"
            accessibilityLabel="Add or customize workout routine"
          >
            <Plus size={12} color={colors.primary} />
            <Text style={styles.addRoutineText}>Custom</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.routineCard}>
          <View style={styles.routineCardTop}>
            <View style={{ flex: 1, paddingRight: spacing.sm }}>
              <View style={styles.categoryPill}>
                <Text style={styles.categoryPillText}>{dailyWorkoutRoutine.category}</Text>
                <View style={styles.dotDivider} />
                <Text style={styles.intensityText}>{dailyWorkoutRoutine.intensity} Intensity</Text>
              </View>
              <Text style={styles.routineTitle}>{dailyWorkoutRoutine.title}</Text>
              <Text style={styles.routineSubtitle} numberOfLines={2}>
                {dailyWorkoutRoutine.subtitle}
              </Text>
            </View>

            <View style={styles.intensityBadge}>
              <Flame size={14} color={colors.primary} />
              <Text style={styles.intensityNumber}>{dailyWorkoutRoutine.calories} kcal</Text>
            </View>
          </View>

          <View style={styles.routineMetricsRow}>
            <View style={styles.routineMetric}>
              <Clock size={13} color={colors.textSecondary} />
              <Text style={styles.routineMetricText}>{dailyWorkoutRoutine.duration_minutes} min</Text>
            </View>
            <View style={styles.routineMetric}>
              <Activity size={13} color={colors.textSecondary} />
              <Text style={styles.routineMetricText}>
                {dailyWorkoutRoutine.targetMuscles.join(' • ')}
              </Text>
            </View>
          </View>

          <View style={styles.routineActionsRow}>
            <TouchableOpacity
              style={styles.startWorkoutButton}
              onPress={handleStartWorkout}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel={`Start workout: ${dailyWorkoutRoutine.title}`}
            >
              <Play size={15} color={colors.textInverse} style={{ marginRight: 6 }} />
              <Text style={styles.startWorkoutText}>Start Workout</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.aiGenerateButton}
              onPress={() => navigation.navigate('AiWorkoutGenerateScreen')}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="AI Workout Generator"
            >
              <Sparkles size={14} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const renderSessionItem = ({ item }: { item: Session }) => {
    const isCancelled = item.is_cancelled || item.status.includes('cancelled');
    const isCancelledByGym = item.status === 'cancelled_by_gym';
    const isCancelledByMember = item.status === 'cancelled_by_member';
    const isBooked = Boolean(item.is_booked || item.can_cancel || item.status === 'booked');
    const isBookingThis = bookingInProgressId === item.id;

    return (
      <TouchableOpacity
        style={[styles.sessionCard, isCancelled && styles.sessionCardCancelled]}
        onPress={() => setSelectedSession(item)}
        activeOpacity={0.88}
        accessibilityRole="button"
        accessibilityLabel={`Session: ${item.title}. ${isBooked ? 'Booked' : 'Available'}. Tap for details.`}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, paddingRight: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
              <Text style={styles.sessionTitle}>{item.title}</Text>
            </View>
            <View style={styles.metaRow}>
              <Clock size={13} color={colors.textSecondary} />
              <Text style={styles.metaText}>
                {item.starts_at
                  ? new Date(item.starts_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '07:00 AM'}
                {' – '}
                {item.ends_at
                  ? new Date(item.ends_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '07:45 AM'}
              </Text>
              <MapPin size={13} color={colors.textSecondary} style={{ marginLeft: 8 }} />
              <Text style={styles.metaText}>{item.location}</Text>
            </View>
          </View>

          {/* Badges */}
          {isCancelledByGym && (
            <View style={styles.gymCancelledBadge}>
              <Text style={styles.gymCancelledText}>Cancelled</Text>
            </View>
          )}
          {isCancelledByMember && (
            <View style={styles.memberCancelledBadge}>
              <Text style={styles.memberCancelledText}>Cancelled</Text>
            </View>
          )}
          {!isCancelled && isBooked && (
            <View style={styles.confirmedBadge}>
              <CheckCircle2 size={11} color={colors.primary} style={{ marginRight: 3 }} />
              <Text style={styles.confirmedText}>Confirmed</Text>
            </View>
          )}
          {!isCancelled && !isBooked && (
            <View style={styles.availableBadge}>
              <Text style={styles.availableText}>Available</Text>
            </View>
          )}
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.trainerInfo}>
            <User size={13} color={colors.textMuted} />
            <Text style={styles.trainerName}>{item.trainer?.name || item.trainer_name || 'Coach'}</Text>
            <View style={styles.dotDivider} />
            <Users size={12} color={colors.textMuted} />
            <Text style={styles.capacityText}>
              {item.booked_count !== undefined ? `${item.booked_count}/${item.capacity || 20}` : 'Spots open'}
            </Text>
          </View>

          {/* CTA Button */}
          {!isCancelled && isBooked ? (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => handleCancelSession(item)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Opt out of ${item.title}`}
            >
              <XCircle size={13} color={colors.textSecondary} style={{ marginRight: 4 }} />
              <Text style={styles.cancelText}>Opt Out</Text>
            </TouchableOpacity>
          ) : !isCancelled && !isBooked ? (
            <TouchableOpacity
              style={[styles.bookButton, isBookingThis && { opacity: 0.7 }]}
              onPress={() => handleBookSession(item)}
              disabled={isBookingThis}
              accessibilityRole="button"
              accessibilityLabel={`Book ${item.title}`}
            >
              <Text style={styles.bookButtonText}>
                {isBookingThis ? 'Booking...' : 'Book Class'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  // Inactive Membership Locked State
  if (!isMembershipActive) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Text style={styles.title}>Weekly Schedule</Text>
          <Text style={styles.subtitle}>Reserved sessions and group workouts</Text>
        </View>

        <View style={styles.lockedContainer}>
          <View style={styles.lockedIconWrapper}>
            <ShieldAlert size={48} color={colors.text} />
          </View>
          <Text style={styles.lockedTitle}>Membership Inactive</Text>
          <Text style={styles.lockedDescription}>
            Your GymFlow membership is currently inactive or expired. Renew your plan to reserve trainer sessions and access group classes.
          </Text>
          <TouchableOpacity
            style={styles.renewButton}
            onPress={() => {
              Alert.alert('Renew Membership', 'Please visit member services or your account profile to renew.');
            }}
            accessibilityRole="button"
            accessibilityLabel="Renew Membership"
          >
            <Text style={styles.renewButtonText}>Renew Membership</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isCurrentWeek = weekOffset === 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header with Title & View Mode Toggle */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            {navigation.canGoBack() ? (
              <BackButton
                style={styles.backButton}
                onPress={() => navigation.goBack()}
                accessibilityLabel="Go back"
              />
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Weekly Schedule</Text>
              <Text style={styles.subtitle}>Training plan & class reservations</Text>
            </View>
          </View>

          {/* Calendar / List View Toggle */}
          <View style={styles.viewToggle}>
            <TouchableOpacity
              style={[styles.toggleBtn, viewMode === 'calendar' && styles.toggleBtnActive]}
              onPress={() => setViewMode('calendar')}
              accessibilityRole="button"
              accessibilityLabel="Calendar Day View"
            >
              <CalendarDays
                size={16}
                color={viewMode === 'calendar' ? colors.textInverse : colors.text}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, viewMode === 'list' && styles.toggleBtnActive]}
              onPress={() => setViewMode('list')}
              accessibilityRole="button"
              accessibilityLabel="Full Week List View"
            >
              <ListIcon
                size={16}
                color={viewMode === 'list' ? colors.textInverse : colors.text}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Filter Pills */}
        <View style={styles.filterTabsRow}>
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'booked', label: 'My Bookings' },
              { key: 'classes', label: 'Classes' },
              { key: 'plan', label: 'Routine Plan' },
            ] as const
          ).map((tab) => {
            const isActive = filterTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setFilterTab(tab.key)}
                accessibilityRole="button"
                accessibilityLabel={`Filter ${tab.label}`}
              >
                <Text style={[styles.filterPillText, isActive && styles.filterPillTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Week Navigator */}
      <View style={styles.weekNav}>
        <TouchableOpacity
          style={styles.weekArrow}
          onPress={() => setWeekOffset((prev) => prev - 1)}
          accessibilityRole="button"
          accessibilityLabel="Previous week"
        >
          <ChevronLeft size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={{ alignItems: 'center' }}>
          <Text style={styles.weekLabel}>{getWeekRangeLabel(weekOffset)}</Text>
          {!isCurrentWeek && (
            <TouchableOpacity
              onPress={handleJumpToToday}
              hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Jump to today"
            >
              <Text style={styles.jumpTodayText}>Jump to Today</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={styles.weekArrow}
          onPress={() => setWeekOffset((prev) => prev + 1)}
          accessibilityRole="button"
          accessibilityLabel="Next week"
        >
          <ChevronRight size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* 7-Day Strip */}
      <View style={styles.daysStripContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.daysStripContent}
        >
          {weekDays.map((day) => {
            const isSelected = viewMode === 'calendar' && activeDateStr === day.isoDate;
            return (
              <TouchableOpacity
                key={day.isoDate}
                style={[
                  styles.dayChip,
                  isSelected && styles.dayChipSelected,
                  day.isToday && !isSelected && styles.dayChipToday,
                ]}
                onPress={() => {
                  setSelectedDateStr(day.isoDate);
                  if (viewMode !== 'calendar') setViewMode('calendar');
                }}
                accessibilityRole="button"
                accessibilityLabel={`${day.dayName} ${day.dayNum}`}
              >
                <Text
                  style={[
                    styles.dayChipName,
                    isSelected && styles.dayChipTextSelected,
                  ]}
                >
                  {day.dayName}
                </Text>
                <Text
                  style={[
                    styles.dayChipNum,
                    isSelected && styles.dayChipTextSelected,
                  ]}
                >
                  {day.dayNum}
                </Text>
                {day.hasSessions && (
                  <View
                    style={[
                      styles.sessionIndicatorDot,
                      isSelected && styles.sessionIndicatorDotSelected,
                    ]}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {error ? <ErrorCard message={error} onRetry={() => loadSessions(true)} /> : null}

      {/* Main Sessions List */}
      <View
        style={{ flex: 1 }}
        {...(viewMode === 'calendar' ? panResponder.panHandlers : {})}
      >
        {isLoading ? (
          <View style={styles.listPadding}>
            <SessionCardSkeleton />
            <SessionCardSkeleton />
          </View>
        ) : (
          <FlatList
            data={filteredSessions}
            keyExtractor={(item) => item.id}
            renderItem={renderSessionItem}
            contentContainerStyle={styles.listPadding}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
            ListHeaderComponent={
              <>
                {/* 1. Daily Training Plan Section */}
                {viewMode === 'calendar' && renderDailyRoutineCard()}

                {/* 2. Group Classes Section Header */}
                {filterTab !== 'plan' && (
                  <View style={styles.dayHeading}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Calendar size={14} color={colors.primary} style={{ marginRight: 6 }} />
                      <Text style={styles.dayHeadingText}>
                        {viewMode === 'calendar'
                          ? `Gym Classes • ${selectedDayInfo}`
                          : `Scheduled Classes (${getWeekRangeLabel(weekOffset)})`}
                      </Text>
                    </View>
                    <Text style={styles.dayHeadingCount}>
                      {filteredSessions.length} {filteredSessions.length === 1 ? 'class' : 'classes'}
                    </Text>
                  </View>
                )}
              </>
            }
            ListEmptyComponent={
              filterTab === 'plan' ? null : (
                <EmptyState
                  icon={Calendar}
                  title={
                    filterTab === 'booked'
                      ? 'No Booked Classes'
                      : viewMode === 'calendar'
                      ? 'No Classes Scheduled for This Day'
                      : 'No Sessions This Week'
                  }
                  description={
                    filterTab === 'booked'
                      ? "You haven't reserved any trainer sessions or classes yet. Tap 'Classes' to browse open spots."
                      : viewMode === 'calendar'
                      ? `There are no group sessions scheduled on ${selectedDayInfo || 'this date'}. You can still execute your personal workout routine above!`
                      : 'No group sessions scheduled for this week.'
                  }
                  actionLabel={filterTab === 'booked' ? 'Browse Available Classes' : undefined}
                  onAction={() => setFilterTab('classes')}
                />
              )
            }
          />
        )}
      </View>

      {/* Session Detail Modal */}
      <Modal
        visible={Boolean(selectedSession)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedSession(null)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setSelectedSession(null)}
        >
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {selectedSession && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle} numberOfLines={2}>
                    {selectedSession.title}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setSelectedSession(null)}
                    style={styles.modalCloseButton}
                    accessibilityRole="button"
                    accessibilityLabel="Close dialog"
                  >
                    <X size={20} color={colors.text} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.modalBody}>
                  {/* Time & Date */}
                  <View style={styles.modalRow}>
                    <Clock size={18} color={colors.primary} />
                    <View style={styles.modalRowText}>
                      <Text style={styles.modalRowLabel}>Date & Time</Text>
                      <Text style={styles.modalRowValue}>
                        {selectedSession.starts_at
                          ? new Date(selectedSession.starts_at).toLocaleDateString([], {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric',
                            })
                          : 'Scheduled Day'}
                        {' • '}
                        {selectedSession.starts_at
                          ? new Date(selectedSession.starts_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '07:00 AM'}
                        {' – '}
                        {selectedSession.ends_at
                          ? new Date(selectedSession.ends_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '07:45 AM'}
                      </Text>
                    </View>
                  </View>

                  {/* Location & Room */}
                  <View style={styles.modalRow}>
                    <MapPin size={18} color={colors.primary} />
                    <View style={styles.modalRowText}>
                      <Text style={styles.modalRowLabel}>Studio Location</Text>
                      <Text style={styles.modalRowValue}>{selectedSession.location}</Text>
                    </View>
                  </View>

                  {/* Trainer */}
                  <View style={styles.modalRow}>
                    <User size={18} color={colors.primary} />
                    <View style={styles.modalRowText}>
                      <Text style={styles.modalRowLabel}>Instructor / Coach</Text>
                      <Text style={styles.modalRowValue}>
                        {selectedSession.trainer?.name || selectedSession.trainer_name || 'Staff Coach'}
                      </Text>
                    </View>
                  </View>

                  {/* Capacity & Booking status */}
                  <View style={styles.modalRow}>
                    <Users size={18} color={colors.primary} />
                    <View style={styles.modalRowText}>
                      <Text style={styles.modalRowLabel}>Status & Availability</Text>
                      <Text style={styles.modalRowValue}>
                        {selectedSession.status === 'cancelled_by_gym'
                          ? 'Cancelled by Gym'
                          : selectedSession.status === 'cancelled_by_member' || selectedSession.is_cancelled
                          ? 'Cancelled'
                          : selectedSession.is_booked || selectedSession.can_cancel
                          ? 'Confirmed Reservation ✅'
                          : `Open for Booking (${selectedSession.booked_count || 12}/${selectedSession.capacity || 20} spots filled)`}
                      </Text>
                    </View>
                  </View>

                  {/* Preparation Notes */}
                  <View style={styles.modalNotes}>
                    <Text style={styles.notesLabel}>Preparation & Access</Text>
                    <Text style={styles.notesText}>
                      Arrive 5–10 minutes prior to session start. Bring athletic footwear, clean towel, and hydration. Lockers and shower facilities are located on the ground floor.
                    </Text>
                  </View>
                </ScrollView>

                {/* Modal Footer Actions */}
                <View style={styles.modalFooter}>
                  {Boolean(selectedSession.is_booked || selectedSession.can_cancel) && (
                    <TouchableOpacity
                      style={styles.modalCancelBtn}
                      onPress={() => {
                        setSelectedSession(null);
                        handleCancelSession(selectedSession);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Opt out of session"
                    >
                      <Text style={styles.modalCancelText}>Opt Out of Reservation</Text>
                    </TouchableOpacity>
                  )}

                  {!selectedSession.is_booked &&
                    !selectedSession.can_cancel &&
                    selectedSession.status === 'scheduled' && (
                      <TouchableOpacity
                        style={styles.modalBookBtn}
                        onPress={() => {
                          setSelectedSession(null);
                          handleBookSession(selectedSession);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Book this class"
                      >
                        <Text style={styles.modalBookText}>Book This Class</Text>
                      </TouchableOpacity>
                    )}

                  <TouchableOpacity
                    style={styles.modalDoneBtn}
                    onPress={() => setSelectedSession(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss dialog"
                  >
                    <Text style={styles.modalDoneText}>Done</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  backButton: {
    marginRight: 10,
    padding: 6,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontFamily: typography.fonts.headingBold,
    fontSize: typography.sizes.xxl,
    color: colors.text,
  },
  subtitle: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: 2,
  },
  toggleBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtnActive: {
    backgroundColor: colors.primary,
  },
  filterTabsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  filterPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  filterPillText: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  filterPillTextActive: {
    color: colors.primary,
  },
  weekNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  weekArrow: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekLabel: {
    fontSize: typography.sizes.sm,
    color: colors.text,
    fontWeight: '600',
  },
  jumpTodayText: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: '700',
    marginTop: 1,
  },
  daysStripContainer: {
    marginVertical: spacing.xs,
  },
  daysStripContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  dayChip: {
    width: 48,
    height: 64,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dayChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dayChipToday: {
    borderColor: colors.text,
  },
  dayChipName: {
    fontSize: 10,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    fontWeight: '500',
  },
  dayChipNum: {
    fontSize: typography.sizes.base,
    fontFamily: typography.fonts.headingBlack,
    color: colors.text,
    marginTop: 2,
  },
  dayChipTextSelected: {
    color: colors.textInverse,
  },
  sessionIndicatorDot: {
    position: 'absolute',
    bottom: 6,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.text,
  },
  sessionIndicatorDotSelected: {
    backgroundColor: colors.textInverse,
  },
  routineSection: {
    marginBottom: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: typography.sizes.sm,
    color: colors.text,
    marginLeft: 6,
  },
  addRoutinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  addRoutineText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    marginLeft: 3,
  },
  routineCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  routineCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  categoryPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dotDivider: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.textMuted,
    marginHorizontal: 6,
  },
  intensityText: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '500',
  },
  routineTitle: {
    fontFamily: typography.fonts.headingBlack,
    fontSize: typography.sizes.base,
    color: colors.text,
    marginBottom: 2,
  },
  routineSubtitle: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  intensityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.borderHighlight,
  },
  intensityNumber: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    marginLeft: 4,
  },
  routineMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xs,
    gap: spacing.md,
  },
  routineMetric: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routineMetricText: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  routineActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  startWorkoutButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startWorkoutText: {
    color: colors.textInverse,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fonts.headingBold,
  },
  aiGenerateButton: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
    marginTop: spacing.xs,
  },
  dayHeadingText: {
    fontFamily: typography.fonts.headingBold,
    fontSize: typography.sizes.xs,
    color: colors.text,
  },
  dayHeadingCount: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  listPadding: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: 110, // accommodate bottom tab bar
  },
  sessionCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sessionCardCancelled: {
    opacity: 0.65,
    borderColor: colors.borderSubtle,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  sessionTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: typography.sizes.sm,
    color: colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginLeft: 3,
  },
  confirmedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  confirmedText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  availableBadge: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderHighlight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  availableText: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  gymCancelledBadge: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderHighlight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  gymCancelledText: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  memberCancelledBadge: {
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  memberCancelledText: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '500',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 8,
    marginTop: 4,
  },
  trainerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trainerName: {
    fontSize: 11,
    color: colors.textMuted,
    marginLeft: 4,
  },
  capacityText: {
    fontSize: 10,
    color: colors.textMuted,
    marginLeft: 4,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: spacing.xs,
  },
  cancelText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  bookButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
  },
  bookButtonText: {
    color: colors.textInverse,
    fontSize: 11,
    fontFamily: typography.fonts.headingBold,
  },
  lockedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  lockedIconWrapper: {
    width: 80,
    height: 80,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  lockedTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: typography.sizes.xl,
    color: colors.text,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  lockedDescription: {
    fontSize: typography.sizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  renewButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  renewButtonText: {
    color: colors.textInverse,
    fontSize: typography.sizes.sm,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    maxHeight: '82%',
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: typography.sizes.lg,
    color: colors.text,
    flex: 1,
  },
  modalCloseButton: {
    padding: 6,
  },
  modalBody: {
    marginBottom: spacing.md,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  modalRowText: {
    marginLeft: spacing.sm,
    flex: 1,
  },
  modalRowLabel: {
    fontSize: 10,
    color: colors.textMuted,
    textTransform: 'uppercase',
    fontWeight: '500',
  },
  modalRowValue: {
    fontSize: typography.sizes.sm,
    color: colors.text,
    marginTop: 2,
  },
  modalNotes: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  notesLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  notesText: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  modalFooter: {
    gap: spacing.sm,
  },
  modalBookBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  modalBookText: {
    color: colors.textInverse,
    fontSize: typography.sizes.sm,
    fontWeight: '700',
  },
  modalCancelBtn: {
    borderWidth: 1,
    borderColor: colors.borderHighlight,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  modalCancelText: {
    color: colors.text,
    fontSize: typography.sizes.sm,
    fontWeight: '500',
  },
  modalDoneBtn: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  modalDoneText: {
    color: colors.text,
    fontSize: typography.sizes.sm,
    fontWeight: '600',
  },
});
