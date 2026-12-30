import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { CheckCircle2 } from '../icons';
import { playClickSound } from '../../services/soundService';

const APPLE_FONT_FAMILY =
  Platform.OS === 'web'
    ? '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif'
    : Platform.OS === 'ios'
    ? 'System'
    : 'Roboto';

interface AppleSelectionCardProps {
  isSelected: boolean;
  onPress: () => void;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  title: string;
  subtitle: string;
  tag?: string;
  index: number;
  stepKey: number;
}

export const AppleSelectionCard: React.FC<AppleSelectionCardProps> = ({
  isSelected,
  onPress,
  icon: IconComponent,
  title,
  subtitle,
  tag,
  index,
  stepKey,
}) => {
  const pressScale = useRef(new Animated.Value(1)).current;
  const entranceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    entranceAnim.setValue(0);
    const timer = setTimeout(() => {
      Animated.timing(entranceAnim, {
        toValue: 1,
        duration: 280,
        easing: Easing.bezier(0.32, 0.72, 0, 1),
        useNativeDriver: true,
      }).start();
    }, 50 * (index + 1));
    return () => clearTimeout(timer);
  }, [stepKey, index, entranceAnim]);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.97,
      friction: 8,
      tension: 100,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      friction: 8,
      tension: 100,
      useNativeDriver: true,
    }).start();
  };

  const translateY = entranceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 0],
  });

  return (
    <Animated.View
      style={[
        tag ? styles.cardOuterWithTag : null,
        {
          opacity: entranceAnim,
          transform: [{ translateY }, { scale: pressScale }],
        },
      ]}
    >
      <TouchableOpacity
        style={[styles.optionCard, isSelected && styles.optionCardSelected]}
        onPress={() => {
          playClickSound();
          onPress();
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.9}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        {/* Floating Top-Right Pill Badge */}
        {tag ? (
          <View style={[styles.floatingTagBadge, isSelected && styles.floatingTagBadgeSelected]}>
            <Text style={[styles.floatingTagBadgeText, isSelected && styles.floatingTagBadgeTextSelected]}>
              {tag.toUpperCase()}
            </Text>
          </View>
        ) : null}

        <View style={styles.optionIconBox}>
          <IconComponent size={22} color="#FFFFFF" strokeWidth={2} />
        </View>
        <View style={styles.optionContent}>
          <View style={styles.optionHeaderRow}>
            <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>
              {title}
            </Text>
          </View>
          <Text style={styles.optionSubtitle}>{subtitle}</Text>
        </View>
        <View style={styles.checkCircleWrapper}>
          {isSelected ? (
            <CheckCircle2 size={22} color="#FFFFFF" />
          ) : (
            <View style={styles.unselectedRing} />
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  cardOuterWithTag: {
    marginTop: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(28, 28, 30, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 16,
    position: 'relative',
    overflow: 'visible',
  },
  optionCardSelected: {
    borderColor: 'rgba(255, 255, 255, 0.45)',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  floatingTagBadge: {
    position: 'absolute',
    top: -11,
    right: 14,
    zIndex: 5,
    backgroundColor: '#2C2C32',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  floatingTagBadgeSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  floatingTagBadgeText: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 10,
    fontWeight: '800',
    color: '#E4E4E7',
    letterSpacing: 0.6,
  },
  floatingTagBadgeTextSelected: {
    color: '#000000',
  },
  optionIconBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  optionContent: {
    flex: 1,
  },
  optionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionTitle: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  optionTitleSelected: {
    color: '#FFFFFF',
  },
  optionSubtitle: {
    fontFamily: APPLE_FONT_FAMILY,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 3,
    lineHeight: 18,
  },
  checkCircleWrapper: {
    marginLeft: 12,
  },
  unselectedRing: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
});
