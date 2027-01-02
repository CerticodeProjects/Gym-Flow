import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Animated,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Calendar,
  Target,
  Dumbbell,
  ChevronRight,
} from '../icons';
import { BackButton } from '../BackButton';
import { colors } from '../../theme';
import { WorkoutIllustration } from '../WorkoutIllustration';
import { GeneratedSplitData } from '../../services/aiWorkoutGenerator';
import { playClickSound } from '../../services/soundService';

const APPLE_FONT_FAMILY =
  Platform.OS === 'web'
    ? '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif'
    : Platform.OS === 'ios'
    ? 'System'
    : 'Roboto';

interface GeneratedSplitViewProps {
  split: GeneratedSplitData;
  activeDayIndex: number;
  onSelectDay: (index: number) => void;
  onBack: () => void;
  onRegenerate: () => void;
  onSaveAllDays: () => void;
  onExercisePress: (exercise: any) => void;
}

export const GeneratedSplitView: React.FC<GeneratedSplitViewProps> = ({
  split,
  activeDayIndex,
  onSelectDay,
  onBack,
  onRegenerate,
  onSaveAllDays,
  onExercisePress,
}) => {
  const insets = useSafeAreaInsets();
  const activeDay = split.days[activeDayIndex];

  // Track exact pixel layout of each Day pill so the active orange indicator glides smoothly
  const [pillLayouts, setPillLayouts] = useState<Record<number, { x: number; width: number }>>({});
  const indicatorX = useRef(new Animated.Value(0)).current;
  const indicatorW = useRef(new Animated.Value(68)).current;
  const hasPlacedIndicatorRef = useRef(false);

  // Smooth directional slide + fade when switching Day content
  const contentFade = useRef(new Animated.Value(1)).current;
  const contentShiftX = useRef(new Animated.Value(0)).current;
  const prevDayRef = useRef(activeDayIndex);

  useEffect(() => {
    const layout = pillLayouts[activeDayIndex];
    if (!layout) return;
    if (!hasPlacedIndicatorRef.current) {
      hasPlacedIndicatorRef.current = true;
      indicatorX.setValue(layout.x);
      indicatorW.setValue(layout.width);
    } else {
      Animated.parallel([
        Animated.spring(indicatorX, {
          toValue: layout.x,
          damping: 22,
          stiffness: 260,
          mass: 0.8,
          useNativeDriver: false,
        }),
        Animated.spring(indicatorW, {
          toValue: layout.width,
          damping: 22,
          stiffness: 260,
          mass: 0.8,
          useNativeDriver: false,
        }),
      ]).start();
    }
  }, [activeDayIndex, pillLayouts, indicatorX, indicatorW]);

  useEffect(() => {
    if (prevDayRef.current === activeDayIndex) return;
    const dir = activeDayIndex > prevDayRef.current ? 1 : -1;
    prevDayRef.current = activeDayIndex;
    contentFade.setValue(0.2);
    contentShiftX.setValue(dir * 22);
    Animated.parallel([
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentShiftX, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeDayIndex, contentFade, contentShiftX]);

  return (
    <View style={styles.screenWrapper}>
      {/* Top Navigation Bar */}
      <View style={styles.step4NavBar}>
        <BackButton
          color="#EC6B3D"
          onPress={onBack}
          accessibilityLabel="Back to setup"
        />

        <Text style={styles.step4NavTitle}>Personalized Split</Text>

        <View style={styles.step4NavSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.resultScrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 96 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Split Overview — laid directly on main background, badge removed */}
        <View style={styles.routineHeroSection}>
          <Text style={styles.routineHeroTitle}>{split.splitName}</Text>

          {/* Summary metrics strip with generous breathing room */}
          <View style={styles.heroMetricsStrip}>
            <View style={styles.heroMetricItem}>
              <Calendar size={14} color="#EC6B3D" />
              <Text style={styles.heroMetricValue} numberOfLines={1}>
                {split.days.length} Days
              </Text>
            </View>
            <View style={styles.heroMetricDivider} />
            <View style={styles.heroMetricItem}>
              <Target size={14} color="#EC6B3D" />
              <Text style={styles.heroMetricValue} numberOfLines={1}>
                {split.difficulty.toUpperCase()}
              </Text>
            </View>
            <View style={styles.heroMetricDivider} />
            <View style={styles.heroMetricItem}>
              <Dumbbell size={14} color="#EC6B3D" />
              <Text style={styles.heroMetricValue} numberOfLines={1}>
                {split.days.reduce((sum, d) => sum + d.exercises.length, 0)} Total
              </Text>
            </View>
          </View>
        </View>

        {/* Clean Scrollable Day 1 – Day N Pill Selector with Smooth Sliding Active Pill */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayPillsScrollContent}
          style={styles.dayPillsScroll}
        >
          {pillLayouts[activeDayIndex] && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.dayPillSlidingIndicator,
                {
                  left: indicatorX,
                  width: indicatorW,
                },
              ]}
            />
          )}

          {split.days.map((day, idx) => {
            const isActive = activeDayIndex === idx;
            const shortLabel = `Day ${idx + 1}`;
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.dayPill, !pillLayouts[activeDayIndex] && isActive && styles.dayPillActive]}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  setPillLayouts((prev) => {
                    const existing = prev[idx];
                    if (existing && Math.abs(existing.x - x) < 0.5 && Math.abs(existing.width - width) < 0.5) {
                      return prev;
                    }
                    return { ...prev, [idx]: { x, width } };
                  });
                }}
                onPress={() => {
                  if (idx === activeDayIndex) return;
                  playClickSound();
                  try {
                    Haptics.selectionAsync();
                  } catch {}
                  onSelectDay(idx);
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.dayPillText,
                    isActive && styles.dayPillTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {shortLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Active Day Detail with Smooth Slide + Fade */}
        {activeDay && (
          <Animated.View
            style={[
              styles.dayDetailWrap,
              {
                opacity: contentFade,
                transform: [{ translateX: contentShiftX }],
              },
            ]}
          >
            <View style={styles.dayDetailHeader}>
              <Text style={styles.dayDetailTitle}>{activeDay.title}</Text>
              <Text style={styles.dayDetailSubtitle}>
                {activeDay.exercises.length} Exercises
              </Text>
            </View>

            <View style={styles.exercisesListStack}>
              {activeDay.exercises.map((ex, index) => (
                <TouchableOpacity
                  key={ex.id || `ex-${index}`}
                  style={styles.exerciseItemCard}
                  onPress={() => {
                    playClickSound();
                    onExercisePress(ex);
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`${ex.title}, ${ex.category}`}
                >
                  {/* Step Index Badge */}
                  <View style={styles.exerciseStepBadge}>
                    <Text style={styles.exerciseStepText}>{index + 1}</Text>
                  </View>

                  {/* Clean Clipped Illustration Squircle (no excess white corner tips) */}
                  <View style={styles.exerciseIllustrationWrap}>
                    <WorkoutIllustration
                      slug={ex.slug}
                      title={ex.title}
                      category={ex.category}
                      size={50}
                      autoPlay={false}
                      interactive={false}
                      backgroundColor="#FFFFFF"
                      containerStyle={styles.exerciseIllustrationInner}
                    />
                  </View>

                  {/* Exercise Details Column */}
                  <View style={styles.exerciseDetails}>
                    <Text style={styles.exerciseTitleText} numberOfLines={1}>
                      {ex.title}
                    </Text>
                    <Text style={styles.exerciseCategorySubtext}>
                      {ex.category?.toUpperCase() || 'STRENGTH'}
                    </Text>
                  </View>

                  {/* Disclosure Chevron */}
                  <ChevronRight
                    size={14}
                    color="#EC6B3D"
                    strokeWidth={2.5}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>
        )}
      </ScrollView>

      {/* Bottom Dock lifted cleanly above phone navigation bar */}
      <View
        style={[
          styles.appleBottomDock,
          { paddingBottom: Math.max(insets.bottom, 22) + 16 },
        ]}
      >
        <TouchableOpacity
          style={styles.applePrimarySaveBtn}
          onPress={() => {
            playClickSound();
            onSaveAllDays();
          }}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Save all days to my workouts"
        >
          <Text style={styles.applePrimarySaveBtnText}>
            Save All {split.days.length} Days to My Workouts
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: colors.background,
  },
  step4NavBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: colors.background,
  },
  step4NavSpacer: {
    width: 38,
    height: 38,
  },
  step4NavTitle: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  resultScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  routineHeroSection: {
    backgroundColor: 'transparent',
    paddingVertical: 8,
    marginBottom: 18,
  },
  heroBadgeRowLeft: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    marginBottom: 10,
  },
  frequencyTag: {
    backgroundColor: 'rgba(236, 107, 61, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(236, 107, 61, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  frequencyTagText: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 11,
    fontWeight: '700',
    color: '#EC6B3D',
    letterSpacing: 0.4,
  },
  routineHeroTitle: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 14,
    letterSpacing: -0.5,
  },
  heroMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: 'transparent',
    paddingVertical: 4,
  },
  heroMetricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroMetricValue: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  heroMetricDivider: {
    width: 1,
    height: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  dayPillsScroll: {
    marginBottom: 18,
    marginHorizontal: -20,
  },
  dayPillsScrollContent: {
    paddingHorizontal: 20,
    gap: 8,
    position: 'relative',
  },
  dayPillSlidingIndicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 12,
    backgroundColor: '#EC6B3D',
    shadowColor: '#EC6B3D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 3,
  },
  dayPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  dayPillActive: {
    backgroundColor: '#EC6B3D',
    borderColor: '#EC6B3D',
  },
  dayPillText: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.6)',
  },
  dayPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  dayDetailWrap: {
    gap: 12,
  },
  dayDetailHeader: {
    marginBottom: 4,
  },
  dayDetailTitle: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  dayDetailSubtitle: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 2,
  },
  exercisesListStack: {
    gap: 10,
  },
  exerciseItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(28, 28, 30, 0.78)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    gap: 12,
  },
  exerciseStepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(236, 107, 61, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseStepText: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 11,
    fontWeight: '700',
    color: '#EC6B3D',
  },
  exerciseIllustrationWrap: {
    width: 50,
    height: 50,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  exerciseIllustrationInner: {
    borderRadius: 14,
    borderWidth: 0,
  },
  exerciseDetails: {
    flex: 1,
  },
  exerciseTitleText: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  exerciseCategorySubtext: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.45)',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  appleBottomDock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: 'rgba(10, 10, 10, 0.94)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  applePrimarySaveBtn: {
    backgroundColor: '#EC6B3D',
    borderRadius: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EC6B3D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  applePrimarySaveBtnText: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
});
