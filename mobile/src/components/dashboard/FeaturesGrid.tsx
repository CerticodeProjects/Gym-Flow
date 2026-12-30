import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Dumbbell,
  Flame,
  TrendingUp,
  Droplets,
  Salad,
  Bot,
} from '../icons';
import { colors, typography, spacing } from '../../theme';
import { playClickSound } from '../../services/soundService';

interface FeaturesGridProps {
  isProfileComplete: boolean;
  onNavigateWorkout: () => void;
  onNavigateStreak?: () => void;
  onNavigateMyPlan?: () => void;
  onNavigateProgress: () => void;
  onNavigateWater: () => void;
  onNavigateNutrition: () => void;
  onNavigateAiCoach: () => void;
  onProfileRequired: (featureName: string) => void;
}

export const FeaturesGrid: React.FC<FeaturesGridProps> = ({
  isProfileComplete,
  onNavigateWorkout,
  onNavigateStreak,
  onNavigateMyPlan,
  onNavigateProgress,
  onNavigateWater,
  onNavigateNutrition,
  onNavigateAiCoach,
  onProfileRequired,
}) => {
  const triggerHaptic = () => {
    playClickSound();
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  };

  const handleWaterPress = () => {
    triggerHaptic();
    if (!isProfileComplete) {
      onProfileRequired('Water Tracker');
      return;
    }
    onNavigateWater();
  };

  const handleNutritionPress = () => {
    triggerHaptic();
    if (!isProfileComplete) {
      onProfileRequired('Nutrition Tracker');
      return;
    }
    onNavigateNutrition();
  };

  return (
    <View>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Features</Text>
      </View>

      <View style={styles.quickActionsRow}>
        {/* Card 1: Workout */}
        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={() => {
            triggerHaptic();
            onNavigateWorkout();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Workout quick action"
        >
          <Dumbbell size={26} color={colors.orange} style={styles.quickActionIcon} />
          <Text style={styles.quickActionTitle}>Workout</Text>
          <Text style={styles.quickActionSubtitle}>Routines</Text>
        </TouchableOpacity>

        {/* Card 2: Nutrition */}
        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={handleNutritionPress}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Nutrition quick action"
        >
          <Salad size={26} color={colors.success} style={styles.quickActionIcon} />
          <Text style={styles.quickActionTitle}>Nutrition</Text>
          <Text style={styles.quickActionSubtitle}>Log Food</Text>
        </TouchableOpacity>

        {/* Card 3: Water */}
        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={handleWaterPress}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Water Tracker quick action"
        >
          <Droplets size={26} color={colors.cyan} style={styles.quickActionIcon} />
          <Text style={styles.quickActionTitle}>Water</Text>
          <Text style={styles.quickActionSubtitle}>Tracker</Text>
        </TouchableOpacity>

        {/* Card 4: AI Coach */}
        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={() => {
            triggerHaptic();
            onNavigateAiCoach();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="AI Coach quick action"
        >
          <Bot size={26} color={colors.purple} style={styles.quickActionIcon} />
          <Text style={styles.quickActionTitle}>AI Coach</Text>
          <Text style={styles.quickActionSubtitle}>Assistant</Text>
        </TouchableOpacity>

        {/* Card 5: Progress */}
        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={() => {
            triggerHaptic();
            onNavigateProgress();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Progress quick action"
        >
          <TrendingUp size={26} color={colors.coral} style={styles.quickActionIcon} />
          <Text style={styles.quickActionTitle}>Progress</Text>
          <Text style={styles.quickActionSubtitle}>Analytics</Text>
        </TouchableOpacity>

        {/* Card 6: Streak */}
        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={() => {
            triggerHaptic();
            (onNavigateStreak ?? onNavigateMyPlan)?.();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Streak quick action"
        >
          <Flame size={26} color="#FF7A00" style={styles.quickActionIcon} />
          <Text style={styles.quickActionTitle}>Streak</Text>
          <Text style={styles.quickActionSubtitle}>Daily Flame</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  sectionTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: typography.sizes.lg,
    color: colors.text,
  },
  quickActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  quickActionCard: {
    flexBasis: '30%',
    flexGrow: 1,
    flexShrink: 0,
    backgroundColor: Platform.OS === 'web' ? 'rgba(28, 28, 36, 0.78)' : '#1C1C24',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        } as any)
      : {}),
  },
  quickActionIcon: {
    marginBottom: 10,
  },
  quickActionTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  quickActionSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.52)',
    textAlign: 'center',
    marginTop: 3,
    letterSpacing: -0.1,
  },
});
