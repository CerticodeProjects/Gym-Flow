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
 * Standardized Apple HIG Back Button for GymFlow.
 * Renders a crisp white chevron-left icon with 44pt touch target and haptic feedback.
 */
export const BackButton: React.FC<BackButtonProps> = ({
  onPress,
  style,
  color = '#FFFFFF',
  size = 24,
  strokeWidth = 2.4,
  hitSlop = { top: 12, bottom: 12, left: 12, right: 12 },
  accessibilityLabel = 'Go back',
  testID,
}) => {
  const navigation = React.useContext(NavigationContext ?? FallbackNavigationContext) as any;

  const handlePress = () => {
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
      activeOpacity={0.65}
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
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
