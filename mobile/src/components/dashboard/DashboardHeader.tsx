import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { colors, typography, spacing } from '../../theme';

interface DashboardHeaderProps {
  userName?: string;
  streakCount?: number;
  onNavigateStreak?: () => void;
  onNotificationsPress?: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  userName = 'Member',
}) => {
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <Image
          source={require('../../../assets/gymflow-nobg.png')}
          style={styles.headerLogo}
          resizeMode="contain"
        />
        <View style={styles.headerTextCol}>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userName} numberOfLines={1} ellipsizeMode="tail">{userName}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerTextCol: {
    flex: 1,
  },
  headerLogo: {
    width: 42,
    height: 42,
  },
  greeting: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
  },
  userName: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 16,
    color: colors.text,
  },
});
