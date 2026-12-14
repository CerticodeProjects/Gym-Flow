import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import Svg, {
  Path,
  Rect,
  Circle,
  Line,
  Defs,
  LinearGradient,
  Stop,
  ClipPath,
  G,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { colors, typography } from '../../theme';

export interface HumanAnatomyNutritionProps {
  caloriesConsumed?: number;
  caloriesTarget?: number;
  proteinConsumed: number;
  proteinTarget: number;
  carbsConsumed: number;
  carbsTarget: number;
  fatConsumed: number;
  fatTarget: number;
  hasTarget: boolean;
}

/**
 * Broad, muscular, highly-visible athletic human silhouette path.
 * Shoulders span from X=14 to X=86, muscular chest, athletic waist, and thick thighs.
 * Crown at Y=10, Forehead target at Y=18, Feet at Y=177.
 */
const WIDE_ATHLETIC_HUMAN_PATH = `
  M 50 10
  C 41.5 10 38.5 14 38.5 19.5
  C 38.5 24.5 42.5 27.5 45 28.5
  L 45 32
  C 41 33 30 36 21 39
  C 16 41 13 44.5 13 49.5
  C 12 55.5 11 65 10 74
  C 9.2 80 8.5 88 9.5 96
  C 10.5 102 12.5 107 15.5 107
  C 18.5 107 20.5 104 21.5 100
  C 22.5 94 22.5 86 23.5 79
  C 24.5 72 25.5 64 26.8 58
  C 28 53 29.5 50 31.5 48
  C 31 55 32.5 65 33.5 73
  C 34.5 80 34.5 85 35.5 89
  C 35.5 93 33.5 97 31.5 101
  C 29.5 108 28.5 118 29.5 128
  C 30.5 134 30.5 140 31.5 145
  C 30.5 151 31.5 159 32.5 166
  C 32.5 171 31.5 174 32.5 177
  C 33.5 179 42 179 44 177
  C 44 173 44 167 44 161
  C 44 154 45 146 45 141
  C 46 136 47 131 48 126
  C 49 118 49 110 50 99
  L 50 95
  L 50 99
  C 51 110 51 118 52 126
  C 53 131 54 136 55 141
  C 55 146 56 154 56 161
  C 56 167 56 173 56 177
  C 58 179 66.5 179 67.5 177
  C 68.5 174 67.5 171 67.5 166
  C 68.5 159 69.5 151 68.5 145
  C 69.5 140 69.5 134 70.5 128
  C 71.5 118 70.5 108 68.5 101
  C 66.5 97 64.5 93 64.5 89
  C 65.5 85 65.5 80 66.5 73
  C 67.5 65 69 55 68.5 48
  C 70.5 50 72 53 73.2 58
  C 74.5 64 75.5 72 76.5 79
  C 77.5 86 77.5 94 78.5 100
  C 79.5 104 81.5 107 84.5 107
  C 87.5 107 89.5 102 90.5 96
  C 91.5 88 90.8 80 90 74
  C 89 65 88 55.5 87 49.5
  C 87 44.5 84 41 79 39
  C 70 36 59 33 55 32
  L 55 28.5
  C 57.5 27.5 61.5 24.5 61.5 19.5
  C 61.5 14 58.5 10 50 10
  Z
`;

// Landmark coordinates
const FEET_Y = 177;       // 0% level (soles of the feet)
const FOREHEAD_Y = 18;     // 100% calorie goal (forehead line)
const CROWN_Y = 10;        // Max overflow level (>100%)
const TOTAL_SPAN = FEET_Y - FOREHEAD_Y; // 159 units

export const HumanAnatomyNutrition: React.FC<HumanAnatomyNutritionProps> = ({
  caloriesConsumed,
  caloriesTarget,
  proteinConsumed,
  proteinTarget,
  carbsConsumed,
  carbsTarget,
  fatConsumed,
  fatTarget,
  hasTarget,
}) => {
  // 1. Calculate caloric contributions from each macronutrient
  // 1g Protein = 4 kcal, 1g Carbs = 4 kcal, 1g Fat = 9 kcal
  const proteinCal = Math.max(0, proteinConsumed) * 4;
  const carbsCal = Math.max(0, carbsConsumed) * 4;
  const fatCal = Math.max(0, fatConsumed) * 9;
  const macroCalSum = proteinCal + carbsCal + fatCal;

  // Use explicit caloriesConsumed if passed, falling back to macro sum
  const effectiveCaloriesConsumed =
    caloriesConsumed !== undefined && caloriesConsumed > 0
      ? caloriesConsumed
      : macroCalSum;

  const effectiveCaloriesTarget =
    caloriesTarget !== undefined && caloriesTarget > 0
      ? caloriesTarget
      : (proteinTarget * 4 + carbsTarget * 4 + fatTarget * 9);

  const hasCalorieGoal = hasTarget && effectiveCaloriesTarget > 0;
  const rawCaloriePct = hasCalorieGoal
    ? (effectiveCaloriesConsumed / effectiveCaloriesTarget) * 100
    : 0;
  const caloriePct = Math.round(rawCaloriePct);
  const isGoalDone = rawCaloriePct >= 100;

  // 2. Relative proportions of the three macros
  let proteinRatio = 0.33;
  let carbsRatio = 0.33;
  let fatRatio = 0.34;

  if (macroCalSum > 0) {
    proteinRatio = proteinCal / macroCalSum;
    carbsRatio = carbsCal / macroCalSum;
    fatRatio = fatCal / macroCalSum;
  }

  // 3. Smooth liquid animation
  const [animatedFactor, setAnimatedFactor] = useState(0);
  const previousTargetRef = useRef<number>(0);
  const hasTriggeredGoalHaptic = useRef<boolean>(false);

  useEffect(() => {
    const target = Math.min(1.05, hasCalorieGoal ? effectiveCaloriesConsumed / effectiveCaloriesTarget : 0);
    if (Math.abs(target - previousTargetRef.current) < 0.005) return;
    previousTargetRef.current = target;

    let start: number | null = null;
    const initial = animatedFactor;
    const duration = 750;

    let animId: number;
    const step = (timestamp: number) => {
      if (!start) start = timestamp;
      const progress = Math.min(1, (timestamp - start) / duration);
      // Smooth ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedFactor(initial + (target - initial) * eased);
      if (progress < 1) {
        animId = requestAnimationFrame(step);
      }
    };
    animId = requestAnimationFrame(step);

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [effectiveCaloriesConsumed, effectiveCaloriesTarget, hasCalorieGoal]);

  // Haptic feedback on reaching 100%
  useEffect(() => {
    if (isGoalDone && !hasTriggeredGoalHaptic.current) {
      hasTriggeredGoalHaptic.current = true;
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    } else if (!isGoalDone) {
      hasTriggeredGoalHaptic.current = false;
    }
  }, [isGoalDone]);

  // 4. Calculate heights for each stacked liquid layer:
  // Stack from bottom to top:
  //   Bottom: FAT (Orange #FF9F0A)
  //   Middle: CARBS (Electric Lime #CCFF00)
  //   Top:    PROTEIN (Coral Red #FF375F)
  const totalFillHeight = animatedFactor * TOTAL_SPAN;

  const fatHeight = totalFillHeight * fatRatio;
  const carbsHeight = totalFillHeight * carbsRatio;
  const proteinHeight = totalFillHeight * proteinRatio;

  // Layer Y positions:
  // Fat: from FEET_Y up to fatTopY
  const fatTopY = FEET_Y - fatHeight;
  // Carbs: from fatTopY up to carbsTopY
  const carbsTopY = fatTopY - carbsHeight;
  // Protein: from carbsTopY up to proteinTopY (the overall liquid top!)
  let proteinTopY = carbsTopY - proteinHeight;

  // Handle overflow (>100%) slightly extending into crown
  if (animatedFactor > 1.0) {
    const overflowOffset = Math.min(FOREHEAD_Y - CROWN_Y, (animatedFactor - 1.0) * 16);
    proteinTopY = Math.max(CROWN_Y, FOREHEAD_Y - overflowOffset);
  }

  // Macro mini-bar percentages
  const proteinBarPct = proteinTarget > 0 ? Math.min(100, Math.round((proteinConsumed / proteinTarget) * 100)) : 0;
  const carbsBarPct = carbsTarget > 0 ? Math.min(100, Math.round((carbsConsumed / carbsTarget) * 100)) : 0;
  const fatBarPct = fatTarget > 0 ? Math.min(100, Math.round((fatConsumed / fatTarget) * 100)) : 0;

  return (
    <View style={styles.container}>
      {/* 1. Broad, Muscular Athletic Silhouette with Stacked Rising Macros */}
      <View style={styles.svgWrapper}>
        <Svg width={94} height={164} viewBox="0 0 100 185">
          <Defs>
            {/* The single broad human body clipping boundary */}
            <ClipPath id="wideHumanClip">
              <Path d={WIDE_ATHLETIC_HUMAN_PATH} />
            </ClipPath>

            {/* LAYER 1: FAT Liquid Gradient (Rich Glowing Amber/Orange) */}
            <LinearGradient id="fatFluidGrad" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0%" stopColor="#FF7A00" stopOpacity="0.92" />
              <Stop offset="100%" stopColor="#FFB800" stopOpacity="0.98" />
            </LinearGradient>

            {/* LAYER 2: CARBS Liquid Gradient (Electric Volt / Lime) */}
            <LinearGradient id="carbsFluidGrad" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0%" stopColor="#A3E600" stopOpacity="0.92" />
              <Stop offset="100%" stopColor="#CCFF00" stopOpacity="0.98" />
            </LinearGradient>

            {/* LAYER 3: PROTEIN Liquid Gradient (Coral Crimson / Red) */}
            <LinearGradient id="proteinFluidGrad" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0%" stopColor="#FF2D55" stopOpacity="0.94" />
              <Stop offset="100%" stopColor="#FF5E7E" stopOpacity="1" />
            </LinearGradient>

            {/* Leading Meniscus Glow (Top surface of the overall liquid) */}
            <LinearGradient id="meniscusGlow" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="rgba(255, 255, 255, 0.3)" />
              <Stop offset="50%" stopColor="#FFFFFF" />
              <Stop offset="100%" stopColor="rgba(255, 255, 255, 0.3)" />
            </LinearGradient>

            {/* Forehead Done Halo Glow */}
            <LinearGradient id="foreheadDoneGlow" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#CCFF00" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#CCFF00" stopOpacity="0.0" />
            </LinearGradient>
          </Defs>

          {/* LAYER A: Glass Silhouette Base (highly visible broad body) */}
          <Path
            d={WIDE_ATHLETIC_HUMAN_PATH}
            fill="rgba(255, 255, 255, 0.08)"
            stroke="rgba(255, 255, 255, 0.42)"
            strokeWidth="1.5"
          />

          {/* LAYER B: Inside the Silhouette: Stacked Rising Macros (Fat -> Carbs -> Protein) */}
          <G clipPath="url(#wideHumanClip)">
            {/* 1. FAT LAYER (Orange - at bottom) */}
            {fatHeight > 0 && (
              <Rect
                x="5"
                y={fatTopY}
                width="90"
                height={FEET_Y + 10 - fatTopY}
                fill="url(#fatFluidGrad)"
              />
            )}

            {/* 2. CARBS LAYER (Lime - in middle) */}
            {carbsHeight > 0 && (
              <Rect
                x="5"
                y={carbsTopY}
                width="90"
                height={fatTopY - carbsTopY}
                fill="url(#carbsFluidGrad)"
              />
            )}

            {/* 3. PROTEIN LAYER (Coral Red - on top) */}
            {proteinHeight > 0 && (
              <Rect
                x="5"
                y={proteinTopY}
                width="90"
                height={carbsTopY - proteinTopY}
                fill="url(#proteinFluidGrad)"
              />
            )}

            {/* Inter-layer wave lines for tactile liquid realism */}
            {fatHeight > 0 && carbsHeight > 0 && (
              <Line
                x1="8"
                y1={fatTopY}
                x2="92"
                y2={fatTopY}
                stroke="#FFD60A"
                strokeWidth="1.2"
                strokeOpacity="0.8"
              />
            )}
            {carbsHeight > 0 && proteinHeight > 0 && (
              <Line
                x1="8"
                y1={carbsTopY}
                x2="92"
                y2={carbsTopY}
                stroke="#E6FF66"
                strokeWidth="1.2"
                strokeOpacity="0.8"
              />
            )}

            {/* Overall Leading Meniscus Wave Line (White glowing top surface) */}
            {totalFillHeight > 0 && proteinTopY >= FOREHEAD_Y && (
              <G>
                <Line
                  x1="8"
                  y1={proteinTopY}
                  x2="92"
                  y2={proteinTopY}
                  stroke="url(#meniscusGlow)"
                  strokeWidth="2.2"
                />
                <Circle cx="50" cy={proteinTopY} r="1.8" fill="#FFFFFF" />
              </G>
            )}

            {/* Effervescent macro nutrient bubbles inside the liquid */}
            {proteinTopY <= 160 && <Circle cx="39" cy="165" r="1.6" fill="rgba(255, 255, 255, 0.7)" />}
            {proteinTopY <= 135 && <Circle cx="60" cy="142" r="1.8" fill="rgba(255, 184, 0, 0.7)" />}
            {proteinTopY <= 100 && <Circle cx="44" cy="112" r="2.0" fill="rgba(204, 255, 0, 0.7)" />}
            {proteinTopY <= 70 && <Circle cx="56" cy="78" r="1.8" fill="rgba(255, 55, 95, 0.7)" />}
            {proteinTopY <= 45 && <Circle cx="48" cy="52" r="1.5" fill="#FFFFFF" />}

            {/* Subtle broad athletic muscle definition hairlines */}
            <Path d="M 44 38 Q 33 41 24 44" stroke="rgba(255, 255, 255, 0.22)" strokeWidth="0.9" fill="none" />
            <Path d="M 56 38 Q 67 41 76 44" stroke="rgba(255, 255, 255, 0.22)" strokeWidth="0.9" fill="none" />
            <Path d="M 41 53 Q 46 56 49 53" stroke="rgba(255, 255, 255, 0.18)" strokeWidth="0.8" fill="none" />
            <Path d="M 59 53 Q 54 56 51 53" stroke="rgba(255, 255, 255, 0.18)" strokeWidth="0.8" fill="none" />
            {/* Six-pack subtle outlines */}
            <Line x1="50" y1="57" x2="50" y2="85" stroke="rgba(255, 255, 255, 0.15)" strokeWidth="0.8" />
            <Line x1="43" y1="65" x2="57" y2="65" stroke="rgba(255, 255, 255, 0.12)" strokeWidth="0.8" />
            <Line x1="43" y1="74" x2="57" y2="74" stroke="rgba(255, 255, 255, 0.12)" strokeWidth="0.8" />
            {/* Broad thighs and knees */}
            <Path d="M 33 140 Q 38 138 43 140" stroke="rgba(255, 255, 255, 0.16)" strokeWidth="0.9" fill="none" />
            <Path d="M 57 140 Q 62 138 67 140" stroke="rgba(255, 255, 255, 0.16)" strokeWidth="0.9" fill="none" />
          </G>

          {/* LAYER C: Crisp Specular Hairline Outline */}
          <Path
            d={WIDE_ATHLETIC_HUMAN_PATH}
            fill="none"
            stroke={isGoalDone ? '#CCFF00' : 'rgba(255, 255, 255, 0.45)'}
            strokeWidth={isGoalDone ? 1.6 : 1.3}
          />

          {/* LAYER D: FOREHEAD TARGET (Y = 18) */}
          <G id="forehead-goal-marker">
            {/* Dashed forehead calibration target line */}
            <Line
              x1="34"
              y1={FOREHEAD_Y}
              x2="66"
              y2={FOREHEAD_Y}
              stroke={isGoalDone ? '#CCFF00' : 'rgba(255, 255, 255, 0.55)'}
              strokeWidth={isGoalDone ? 1.6 : 1.1}
              strokeDasharray={isGoalDone ? 'none' : '2,2'}
            />

            {/* Left & right calibration ticks */}
            <Line
              x1="32"
              y1={FOREHEAD_Y - 2.5}
              x2="32"
              y2={FOREHEAD_Y + 2.5}
              stroke={isGoalDone ? '#CCFF00' : 'rgba(255, 255, 255, 0.55)'}
              strokeWidth="1.3"
            />
            <Line
              x1="68"
              y1={FOREHEAD_Y - 2.5}
              x2="68"
              y2={FOREHEAD_Y + 2.5}
              stroke={isGoalDone ? '#CCFF00' : 'rgba(255, 255, 255, 0.55)'}
              strokeWidth="1.3"
            />

            {/* Leader line pointing to forehead target */}
            <Line
              x1="68"
              y1={FOREHEAD_Y}
              x2="95"
              y2={FOREHEAD_Y}
              stroke={isGoalDone ? '#CCFF00' : 'rgba(255, 255, 255, 0.3)'}
              strokeWidth="0.8"
              strokeDasharray="1.5,1.5"
            />
            <Circle
              cx="95"
              cy={FOREHEAD_Y}
              r="2.2"
              fill={isGoalDone ? '#CCFF00' : 'rgba(255, 255, 255, 0.6)'}
            />

            {/* Celebration Halo at crown when calorie intake hits 100% */}
            {isGoalDone && (
              <G>
                <Circle cx="50" cy="18" r="8.5" fill="url(#foreheadDoneGlow)" opacity={0.7} />
                <Circle cx="50" cy="10" r="5" fill="#CCFF00" opacity={0.5} />
              </G>
            )}
          </G>
        </Svg>
      </View>

      {/* 2. Compact Macro Bars & Calorie Goal Status */}
      <View style={styles.legendColumn}>
        {/* Calorie Progress Pill / Done Badge */}
        <View style={[styles.statusBadge, isGoalDone && styles.statusBadgeDone]}>
          <Text style={[styles.statusBadgeText, isGoalDone && styles.statusBadgeTextDone]}>
            {isGoalDone ? '✓ FOREHEAD DONE' : `${caloriePct}% FILLED`}
          </Text>
        </View>

        {/* Protein Macro Bar (Coral Red) */}
        <View style={styles.legendItem}>
          <View style={styles.legendHeader}>
            <View style={[styles.dot, styles.dotProtein]} />
            <Text style={[styles.legendLabel, { color: '#FF375F' }]}>Protein</Text>
          </View>
          <Text style={styles.legendValue}>
            {proteinConsumed}g
            <Text style={styles.legendSubtext}>
              {hasTarget ? ` / ${proteinTarget}g` : ''}
            </Text>
          </Text>
          <View style={styles.macroTrack}>
            <View
              style={[
                styles.macroFill,
                { width: `${proteinBarPct}%`, backgroundColor: '#FF375F' },
              ]}
            />
          </View>
        </View>

        {/* Carbs Macro Bar (Electric Lime) */}
        <View style={styles.legendItem}>
          <View style={styles.legendHeader}>
            <View style={[styles.dot, styles.dotCarbs]} />
            <Text style={[styles.legendLabel, { color: '#CCFF00' }]}>Carbs</Text>
          </View>
          <Text style={styles.legendValue}>
            {carbsConsumed}g
            <Text style={styles.legendSubtext}>
              {hasTarget ? ` / ${carbsTarget}g` : ''}
            </Text>
          </Text>
          <View style={styles.macroTrack}>
            <View
              style={[
                styles.macroFill,
                { width: `${carbsBarPct}%`, backgroundColor: '#CCFF00' },
              ]}
            />
          </View>
        </View>

        {/* Fat Macro Bar (Orange Amber) */}
        <View style={styles.legendItem}>
          <View style={styles.legendHeader}>
            <View style={[styles.dot, styles.dotFat]} />
            <Text style={[styles.legendLabel, { color: '#FF9F0A' }]}>Fat</Text>
          </View>
          <Text style={styles.legendValue}>
            {fatConsumed}g
            <Text style={styles.legendSubtext}>
              {hasTarget ? ` / ${fatTarget}g` : ''}
            </Text>
          </Text>
          <View style={styles.macroTrack}>
            <View
              style={[
                styles.macroFill,
                { width: `${fatBarPct}%`, backgroundColor: '#FF9F0A' },
              ]}
            />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  svgWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendColumn: {
    flexDirection: 'column',
    justifyContent: 'space-between',
    paddingVertical: 1,
    gap: 7,
    minWidth: 72,
  },
  statusBadge: {
    backgroundColor: 'rgba(0, 240, 255, 0.12)',
    borderColor: 'rgba(0, 240, 255, 0.35)',
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 2,
    paddingHorizontal: 6,
    alignSelf: 'flex-start',
    marginBottom: 1,
  },
  statusBadgeDone: {
    backgroundColor: 'rgba(204, 255, 0, 0.16)',
    borderColor: 'rgba(204, 255, 0, 0.5)',
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#00F0FF',
    letterSpacing: 0.5,
    fontFamily: typography.fonts.headingBold,
  },
  statusBadgeTextDone: {
    color: '#CCFF00',
  },
  legendItem: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  legendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotProtein: {
    backgroundColor: '#FF375F',
    shadowColor: '#FF375F',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 3,
    elevation: 2,
  },
  dotCarbs: {
    backgroundColor: '#CCFF00',
    shadowColor: '#CCFF00',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 3,
    elevation: 2,
  },
  dotFat: {
    backgroundColor: '#FF9F0A',
    shadowColor: '#FF9F0A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 3,
    elevation: 2,
  },
  legendLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontFamily: typography.fonts.headingBold,
  },
  legendValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  legendSubtext: {
    fontSize: 9,
    color: '#8E8E93',
    fontWeight: '400',
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
  },
  macroTrack: {
    width: 64,
    height: 3.5,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: 2,
  },
});
