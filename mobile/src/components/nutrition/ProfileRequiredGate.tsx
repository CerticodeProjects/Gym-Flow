import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Lock } from '../icons';
import { BackButton } from '../BackButton';
import { colors, typography, borderRadius } from '../../theme';

interface ProfileRequiredGateProps {
  onBack: () => void;
  onNavigateProfileSetup: () => void;
}

const APPLE_FONT_FAMILY = Platform.OS === 'web'
  ? "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"
  : 'Manrope-Regular';

export const ProfileRequiredGate: React.FC<ProfileRequiredGateProps> = ({
  onBack,
  onNavigateProfileSetup,
}) => {
  return (
    <View style={styles.container}>
      {/* Header: Back Button & Title on the Same Row */}
      <View style={styles.headerRow}>
        <BackButton
          style={styles.backButton}
          color="#4ADE80"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <Text style={styles.headerTitle}>Nutrition</Text>
      </View>

      <View style={styles.gateContainer}>
        <View style={styles.gateCard}>
          <View style={styles.gateIconWrapper}>
            <Lock size={32} color="#FF9F0A" />
          </View>
          <Text style={styles.gateTitle}>Profile Setup Required</Text>
          <Text style={styles.gateMessage}>
            Complete your profile to unlock Apple-caliber nutrition tracking, personalized caloric goals, and daily macro targets.
          </Text>

          <TouchableOpacity
            style={styles.gatePrimaryBtn}
            onPress={onNavigateProfileSetup}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Complete Profile Setup"
          >
            <Text style={styles.gatePrimaryBtnText}>Complete Profile Setup</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.gateSecondaryBtn}
            onPress={onBack}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Go Back"
          >
            <Text style={styles.gateSecondaryBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#FFFFFF',
    fontFamily: APPLE_FONT_FAMILY,
  },
  gateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  gateCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    padding: 28,
    alignItems: 'center',
  },
  gateIconWrapper: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 159, 10, 0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 159, 10, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  gateTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 8,
    textAlign: 'center',
  },
  gateMessage: {
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.55)',
    textAlign: 'center',
    marginBottom: 24,
  },
  gatePrimaryBtn: {
    backgroundColor: '#FF9F0A',
    paddingVertical: 14,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  gatePrimaryBtnText: {
    color: '#000000',
    fontSize: 15,
    fontWeight: '700',
  },
  gateSecondaryBtn: {
    paddingVertical: 12,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  gateSecondaryBtnText: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: 14,
    fontWeight: '600',
  },
});
