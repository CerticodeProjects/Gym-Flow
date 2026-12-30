import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Check } from '../icons';
import { LatticeLoader } from '../LatticeLoader';
import { DifficultyOption, FrequencyOption } from '../../services/aiWorkoutGenerator';

interface AgenticLoadingStepProps {
  agentStepIndex: number;
  selectedFrequency: FrequencyOption;
  selectedDifficulty: DifficultyOption;
}

export const AgenticLoadingStep: React.FC<AgenticLoadingStepProps> = ({
  agentStepIndex,
  selectedFrequency,
  selectedDifficulty,
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  const steps = [
    'Analyzing training frequency',
    `Calibrating ${selectedDifficulty} intensity`,
    `Designing ${selectedFrequency}-day workout split`,
    'Selecting exercises & volume',
    'Finalizing personalized protocol',
  ];

  const activeLabel =
    steps[Math.min(agentStepIndex, steps.length - 1)] || 'Finalizing personalized protocol';

  return (
    <Animated.View style={[styles.agenticLoadingFull, { opacity: fadeAnim }]}>
      <View style={styles.agenticCenterContent}>
        {/* Same LatticeLoader thinking animation used in AI Coach */}
        <LatticeLoader
          label={`${activeLabel}...`}
          pattern="orbit"
          color="#FFFFFF"
          doneColor="#FFFFFF"
          glowColor="#FFFFFF"
          shape="round"
          grid={3}
          cellSize={6}
          gap={3}
          fontSize={14}
          showTimer={true}
          status={agentStepIndex < steps.length ? 'working' : 'done'}
        />

        {/* Minimal progress checklist (no sparkle stars) */}
        <View style={styles.stepsList}>
          {steps.slice(0, Math.min(agentStepIndex + 1, steps.length)).map((step, idx) => {
            const isDone = idx < agentStepIndex;
            const isActive = idx === agentStepIndex;
            return (
              <View key={step} style={styles.stepRow}>
                <View style={styles.stepIconSlot}>
                  {isDone ? (
                    <Check size={13} color="rgba(255, 255, 255, 0.55)" strokeWidth={2.5} />
                  ) : (
                    <View style={styles.activeDot} />
                  )}
                </View>
                <Text
                  style={[
                    styles.stepText,
                    isActive && styles.stepTextActive,
                    isDone && styles.stepTextDone,
                  ]}
                >
                  {step}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  agenticLoadingFull: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  agenticCenterContent: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'flex-start',
    gap: 18,
  },
  stepsList: {
    width: '100%',
    paddingLeft: 6,
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepIconSlot: {
    width: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  stepText: {
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  stepTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  stepTextDone: {
    color: 'rgba(255, 255, 255, 0.45)',
  },
});
