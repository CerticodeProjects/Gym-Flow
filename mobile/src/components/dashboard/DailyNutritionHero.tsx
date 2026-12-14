import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight } from '../icons';
import { PercentRing } from '../PercentRing';
import { typography, spacing } from '../../theme';

interface DailyNutritionHeroProps {
  nutritionConsumed: number;
  nutritionTarget: number;
  nutritionPercentage?: number;
  proteinConsumed?: number;
  proteinTarget?: number;
  carbsConsumed?: number;
  carbsTarget?: number;
  fatConsumed?: number;
  fatTarget?: number;
  onViewDetails: () => void;
}

export const DailyNutritionHero: React.FC<DailyNutritionHeroProps> = ({
  nutritionConsumed,
  nutritionTarget,
  nutritionPercentage,
  onViewDetails,
}) => {
  const hasTarget = nutritionTarget > 0;
  const isOverCalories = hasTarget && nutritionConsumed > nutritionTarget;
  const caloriesLeft = hasTarget ? Math.max(0, nutritionTarget - nutritionConsumed) : 0;
  const caloriesOver = isOverCalories ? nutritionConsumed - nutritionTarget : 0;

  // When over calories, complete the ring at 100% in red
  const pct = isOverCalories
    ? 100
    : (nutritionPercentage ?? (hasTarget ? Math.min(100, Math.round((nutritionConsumed / nutritionTarget) * 100)) : 0));

  // Dynamic colors: Clean solid White normally, Red when over calorie budget (no glowing effects)
  const ringColor = isOverCalories ? '#FF453A' : '#FFFFFF';
  const trackColor = isOverCalories ? 'rgba(255, 69, 58, 0.28)' : 'rgba(255, 255, 255, 0.24)';

  return (
    <View style={styles.cardShadowWrap}>
      <LinearGradient
        colors={['#8A63E7', '#A590EA']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.nutritionCard}
      >
        {/* Left Side: Circular Ring showing remaining / overage calories */}
        <View style={styles.nutritionRingWrapper}>
          <PercentRing
            percentage={pct}
            size={128}
            strokeWidth={10}
            showPercentageText={false}
            color={ringColor}
            trackColor={trackColor}
            textColor="#FFFFFF"
          />
          {/* Overlay: remaining or over calories + label */}
          <View style={styles.nutritionRingOverlay}>
            <Text
              style={[
                styles.nutritionRingCalories,
                isOverCalories && styles.nutritionRingCaloriesOver,
              ]}
            >
              {hasTarget
                ? (isOverCalories ? `+${caloriesOver.toLocaleString()}` : caloriesLeft.toLocaleString())
                : '--'}
            </Text>
            <Text
              style={[
                styles.nutritionRingLabel,
                isOverCalories && styles.nutritionRingLabelOver,
              ]}
            >
              {hasTarget
                ? (isOverCalories ? 'CAL OVER' : 'CAL LEFT')
                : 'NO GOAL'}
            </Text>
          </View>
        </View>

        {/* Right Side: Title, stats, Crisp White View Details button */}
        <View style={styles.nutritionRightContent}>
          <Text style={styles.nutritionTitle}>Daily Nutrition</Text>

          <View style={styles.nutritionStatsList}>
            <View style={styles.nutritionStatRow}>
              <Text style={styles.nutritionStatLabel}>Consumed:</Text>
              <Text style={styles.nutritionStatValue}>
                {nutritionConsumed === 0 ? '0 cal' : `${nutritionConsumed.toLocaleString()} cal`}
              </Text>
            </View>
            <View style={styles.nutritionStatRow}>
              <Text style={styles.nutritionStatLabel}>Intake:</Text>
              <Text style={styles.nutritionStatValue}>
                {hasTarget ? `${nutritionTarget.toLocaleString()} cal` : '--'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.nutritionDetailsBtn}
            onPress={onViewDetails}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="View Daily Nutrition Details"
          >
            <Text style={styles.nutritionDetailsBtnText}>View Details</Text>
            <ChevronRight size={13} color="#6D28D9" strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  cardShadowWrap: {
    borderRadius: 22,
    marginBottom: spacing.lg,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 3,
  },
  nutritionCard: {
    position: 'relative',
    flexDirection: 'row',
    borderRadius: 22,
    paddingVertical: 22,
    paddingHorizontal: 20,
    alignItems: 'center',
    minHeight: 160,
    overflow: 'hidden',
    gap: 20,
  },
  nutritionRingWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    zIndex: 2,
  },
  nutritionRingOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nutritionRingCalories: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.8,
    lineHeight: 30,
    textAlign: 'center',
  },
  nutritionRingCaloriesOver: {
    color: '#FF453A',
  },
  nutritionRingLabel: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.90)',
    letterSpacing: 1.2,
    marginTop: 2,
    textAlign: 'center',
  },
  nutritionRingLabelOver: {
    color: '#FF453A',
  },
  nutritionRightContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingLeft: 4,
    zIndex: 2,
  },
  nutritionTitle: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 10,
    letterSpacing: -0.3,
  },
  nutritionStatsList: {
    marginBottom: 14,
    gap: 6,
  },
  nutritionStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nutritionStatLabel: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.88)',
    fontWeight: '500',
  },
  nutritionStatValue: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  nutritionDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  nutritionDetailsBtnText: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
    fontSize: 13,
    fontWeight: '700',
    color: '#6D28D9',
  },
});
