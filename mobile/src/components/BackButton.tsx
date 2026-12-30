import React from 'react';
import {
  TouchableOpacity,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  type Insets,
} from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { ChevronLeft } from './icons';
import { colors, borderRadius } from '../theme';
import { playClickSound } from '../services/soundService';

const FallbackNavigationContext = React.createContext<any>(null);

export interface BackButtonProps {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  color?: string;
  size?: number;
  strokeWidth?: number;
  hitSlop?: Insets;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Standardized GymFlow Back Button (matching the Workout screen UI).
 * Renders a 38x38 dark surface rounded square with subtle border and orange chevron.
 */
export const BackButton: React.FC<BackButtonProps> = ({
  onPress,
  style,
  color = '#EC6B3D',
  size = 20,
  strokeWidth = 2.4,
  hitSlop = { top: 10, bottom: 10, left: 10, right: 10 },
  accessibilityLabel = 'Go back',
  testID,
}) => {
  const navigation = React.useContext(NavigationContext ?? FallbackNavigationContext) as any;

  const handlePress = () => {
    playClickSound();
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    if (onPress) {
      onPress();
    } else if (navigation?.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  return (
    <TouchableOpacity
      style={[styles.button, style]}
      onPress={handlePress}
      activeOpacity={0.7}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <ChevronLeft size={size} color={color} strokeWidth={strokeWidth} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
