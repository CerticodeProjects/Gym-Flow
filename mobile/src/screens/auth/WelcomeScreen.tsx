import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  StatusBar,
  Animated,
  Easing,
  Platform,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../../store/authStore';
import { apiClient } from '../../api/client';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { playClickSound } from '../../services/soundService';

interface WelcomeScreenProps {
  route?: {
    params?: {
      googleUser?: any;
      googleToken?: string;
      generatedWorkout?: any;
    };
  };
  navigation: any;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 6 local gym & fitness lifestyle photographic assets
const TILE_IMAGES = [
  require('../../../assets/welcome/smartwatch.jpg'),
  require('../../../assets/welcome/dumbbells.jpg'),
  require('../../../assets/welcome/running.jpg'),
  require('../../../assets/welcome/kettlebell.jpg'),
  require('../../../assets/welcome/headphones.jpg'),
  require('../../../assets/welcome/barbell.jpg'),
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  const [isNavigating, setIsNavigating] = useState(false);
  const googleUser = route?.params?.googleUser;
  const googleToken = route?.params?.googleToken;
  const generatedWorkout = route?.params?.generatedWorkout;

  // Entrance animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(24)).current;
  const collageScaleAnim = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(collageScaleAnim, {
        toValue: 1,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [fadeAnim, slideAnim, collageScaleAnim]);

  const handleEnterGymFlow = async () => {
    if (isNavigating) return;
    playClickSound();
    setIsNavigating(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Ignore
    }

    const token = googleToken || 'gymflow-token';
    const user = {
      ...(googleUser || {}),
      id: googleUser?.id || 1,
      name: googleUser?.name || 'GymFlow Member',
      email: googleUser?.email || 'member@gymflow.com',
      role: (googleUser?.role || 'member') as 'member' | 'coach' | 'admin',
      must_change_password: false,
      is_profile_completed: true,
    };

    // Persist auth immediately so "Get Started" responds without blocking on network timeouts
    await useAuthStore.getState().setAuth(token, user, false);

    if (token && token !== 'gymflow-token') {
      void apiClient
        .patch(
          '/api/v1/member/profile',
          {
            name: user.name,
            fitness_goal: user.fitness_goal,
            body_type: user.body_type,
            fitness_level: user.fitness_level,
            days_per_week: user.days_per_week,
            training_type: user.training_type,
            is_profile_completed: true,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 5000,
          }
        )
        .catch(() => {
          // Offline or unreachable backend — local profile is already saved
        });
    }

    setIsNavigating(false);
  };

  // Dimensions for the tilted collage
  const collageHeight = Math.round(SCREEN_HEIGHT * 0.56);
  const tileSize = Math.round(SCREEN_WIDTH * 0.38);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" translucent />

      {/* Top Overlaid Navigation Header (Brand Wordmark) */}
      <Animated.View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top > 0 ? insets.top + 8 : 20,
            opacity: fadeAnim,
          },
        ]}
      >
        <View style={styles.brandRow}>
          <Image
            source={require('../../../assets/gymflow-wordmark.png')}
            style={styles.wordmark}
            tintColor="#FFFFFF"
            resizeMode="contain"
          />
        </View>
      </Animated.View>

      {/* Top Zone (~60%): Diagonal Rotated Collage */}
      <View style={[styles.collageWrapper, { height: collageHeight }]}>
        <Animated.View
          style={[
            styles.rotatedGridContainer,
            {
              transform: [
                { rotate: '-26deg' },
                { scale: collageScaleAnim },
              ],
            },
          ]}
        >
          {/* Column 1 */}
          <View style={[styles.tileColumn, { marginTop: 24 }]}>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[0]} style={styles.tileImage} resizeMode="cover" />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[1]} style={styles.tileImage} resizeMode="cover" />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[2]} style={styles.tileImage} resizeMode="cover" />
            </View>
          </View>

          {/* Column 2 (Staggered offset) */}
          <View style={[styles.tileColumn, { marginTop: -46 }]}>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[3]} style={styles.tileImage} resizeMode="cover" />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[4]} style={styles.tileImage} resizeMode="cover" />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[5]} style={styles.tileImage} resizeMode="cover" />
            </View>
          </View>

          {/* Column 3 */}
          <View style={[styles.tileColumn, { marginTop: 12 }]}>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[1]} style={styles.tileImage} resizeMode="cover" />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[0]} style={styles.tileImage} resizeMode="cover" />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={TILE_IMAGES[2]} style={styles.tileImage} resizeMode="cover" />
            </View>
          </View>
        </Animated.View>

        {/* Soft bottom gradient fade seamlessly blending collage into dark background */}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.82)', '#000000']}
          locations={[0, 0.42, 0.76, 1.0]}
          style={styles.collageGradient}
          pointerEvents="none"
        />
      </View>

      {/* Bottom Zone (~40%): Centered Text & Action Area */}
      <Animated.View
        style={[
          styles.bottomZone,
          {
            paddingBottom: insets.bottom > 0 ? insets.bottom + 12 : 24,
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {/* Centered Headlines */}
        <View style={styles.textContent}>
          <Text style={styles.heading}>
            {googleUser?.name
              ? `Welcome,\n${googleUser.name.split(' ')[0]}!`
              : `Transform your body.\nElevate your mind.`}
          </Text>

          <Text style={styles.subheading}>
            {generatedWorkout
              ? `Your personalized training routine is ready. Step forward, put in the work, and unleash your ultimate potential.`
              : `Consistency is where champions are forged. Step forward, put in the work, and unleash your ultimate potential.`}
          </Text>
        </View>

        {/* Action Controls */}
        <View style={styles.actionArea}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleEnterGymFlow}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Get Started with GymFlow"
          >
            <Text style={styles.primaryButtonText}>Get Started</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    height: 32,
    width: 148,
  },
  collageWrapper: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rotatedGridContainer: {
    position: 'absolute',
    width: SCREEN_WIDTH * 1.6,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  tileColumn: {
    flexDirection: 'column',
    gap: 12,
  },
  tile: {
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  collageGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 160,
  },
  bottomZone: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
  textContent: {
    alignItems: 'center',
    width: '100%',
    paddingTop: spacing.xs,
  },
  heading: {
    fontSize: 30,
    lineHeight: 36,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.6,
    marginBottom: spacing.sm,
  },
  subheading: {
    fontSize: typography.sizes.sm,
    fontFamily: typography.fonts.body,
    lineHeight: 20,
    color: '#A1A1AA',
    textAlign: 'center',
    maxWidth: 320,
  },
  actionArea: {
    width: '100%',
    alignItems: 'center',
    paddingTop: spacing.xs,
  },
  primaryButton: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    height: 56,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  primaryButtonText: {
    color: '#000000',
    fontSize: 16,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
