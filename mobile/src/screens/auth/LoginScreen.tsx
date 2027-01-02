import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  Modal,
  Dimensions,
  StatusBar,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { Prompt } from 'expo-auth-session';
import {
  AlertCircle,
  CheckCircle2,
  Sparkles,
  X,
  FaceId,
  TouchId,
  Plus,
  ChevronRight,
  Check,
} from '../../components/icons';
import Svg, { Path } from 'react-native-svg';
import * as Google from 'expo-auth-session/providers/google';

WebBrowser.maybeCompleteAuthSession();
import { colors, typography, borderRadius, spacing } from '../../theme';
import { apiClient } from '../../api/client';
import { getDatabase } from '../../db/connection';
import { getPreferencesRowId } from '../../db/userScope';
import { useAuthStore, SECURE_STORE_TOKEN_KEY, SECURE_STORE_USER_ID_KEY } from '../../store/authStore';
import { useCustomWorkoutsStore } from '../../store/customWorkoutsStore';
import { GOOGLE_AUTH_CONFIG, isGoogleAuthLiveConfigured } from '../../config/authConfig';
import {
  authenticateWithGoogleBackend,
  decodeGoogleIdTokenProfile,
  fetchGoogleUserProfile,
} from '../../services/googleAuth';
import { toFriendlyError } from '../../utils/friendlyError';
import { playClickSound } from '../../services/soundService';
import {
  checkBiometricCapability,
  authenticateWithBiometrics,
  saveLastKnownUser,
  BiometricCapability,
} from '../../services/biometricsService';
import type { User } from '../../types';

const WORDMARK_SOURCE = require('../../../assets/gymflow-wordmark-tight.png');

const GoogleIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
    />
    <Path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
    />
    <Path
      fill="#FBBC05"
      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.17 0 9.97 0 12s.45 3.83 1.25 5.42l4.03-3.15z"
    />
    <Path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
    />
  </Svg>
);

// 7 high-contrast, moody gym lifestyle photographic tiles
const COLLAGE_TILES = [
  require('../../../assets/collage/tile-dumbbell.jpg'),
  require('../../../assets/collage/tile-kettlebell.jpg'),
  require('../../../assets/collage/tile-barbell.jpg'),
  require('../../../assets/collage/tile-athlete.jpg'),
  require('../../../assets/collage/tile-interior.jpg'),
  require('../../../assets/collage/tile-gloves.jpg'),
  require('../../../assets/collage/tile-plates.jpg'),
];

interface LoginScreenProps {
  route?: {
    params?: {
      onboardingData?: any;
      generatedPlan?: any;
    };
  };
  navigation: any;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
  const isCompact = SCREEN_HEIGHT < 720;

  const onboardingData = route?.params?.onboardingData;
  const generatedPlan = route?.params?.generatedPlan;
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingProvider, setSubmittingProvider] = useState<'google' | null>(null);
  const [biometrics, setBiometrics] = useState<BiometricCapability>({
    isAvailable: false,
    biometryType: 'Biometrics',
    hasSavedCredentials: false,
  });
  const setAuth = useAuthStore((state) => state.setAuth);

  useEffect(() => {
    checkBiometricCapability().then(setBiometrics).catch(() => {});
  }, []);

  // Google OAuth Hook & State
  const isGoogleConfigured = isGoogleAuthLiveConfigured();
  const [googleRequest, googleResponse, promptGoogleAsync] = Google.useAuthRequest(
    isGoogleConfigured
      ? {
          webClientId: GOOGLE_AUTH_CONFIG.webClientId,
          iosClientId: GOOGLE_AUTH_CONFIG.iosClientId || GOOGLE_AUTH_CONFIG.webClientId,
          androidClientId: GOOGLE_AUTH_CONFIG.androidClientId || GOOGLE_AUTH_CONFIG.webClientId,
          clientId: GOOGLE_AUTH_CONFIG.webClientId,
          scopes: ['profile', 'email', 'openid'],
          selectAccount: true,
          prompt: Prompt.SelectAccount,
        }
      : {}
  );

  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [useCustomAccount, setUseCustomAccount] = useState(false);
  const [testGoogleEmail, setTestGoogleEmail] = useState(
    onboardingData?.firstName
      ? `${onboardingData.firstName.toLowerCase()}.${(onboardingData.lastName || 'doe').toLowerCase()}@gmail.com`
      : 'jane.google@gymflow.test'
  );
  const [testGoogleName, setTestGoogleName] = useState(
    onboardingData?.fullName || 'Jane Doe'
  );

  const syncOnboardingProfileRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (googleResponse?.type === 'success') {
      const processGoogleOAuth = async () => {
        setIsSubmitting(true);
        setSubmittingProvider('google');
        setErrorMessage(null);

        let profileInfo: any = null;
        try {
          const { authentication, params } = googleResponse;
          const accessToken = authentication?.accessToken || (params as any)?.access_token;
          const idToken = authentication?.idToken || (params as any)?.id_token;

          // Instant zero-latency profile from id_token if present
          const decodedFromJwt = decodeGoogleIdTokenProfile(idToken);
          if (decodedFromJwt?.email) {
            profileInfo = decodedFromJwt;
          }

          // Enrich from Google userinfo if accessToken is available (bounded 5.5s timeout)
          if (accessToken && (!profileInfo?.email || !profileInfo?.picture)) {
            const fetched = await fetchGoogleUserProfile(accessToken);
            if (fetched?.email) {
              profileInfo = { ...(profileInfo || {}), ...fetched };
            }
          }

          const result = await authenticateWithGoogleBackend({
            id_token: idToken,
            access_token: accessToken,
            email: profileInfo?.email,
            name: profileInfo?.name || onboardingData?.fullName,
            photo_url: profileInfo?.picture,
            google_id: profileInfo?.id,
          });

          if (result.success && result.token && result.user) {
            const resolvedUser = {
              ...result.user,
              ...(onboardingData?.fitnessGoal ? { fitness_goal: onboardingData.fitnessGoal } : {}),
            };
            if (resolvedUser.email) {
              await saveLastKnownUser(resolvedUser.email, resolvedUser.name);
            }
            void syncOnboardingProfileRef.current();

            // If the user already completed onboarding, log in directly to dashboard
            const hasOnboarded = Boolean(
              result.user.is_profile_completed ||
              result.user.fitness_goal ||
              result.user.body_type
            );
            if (hasOnboarded) {
              await useAuthStore.getState().setAuth(result.token, resolvedUser, false);
            } else {
              // Brand new user: proceed to onboarding
              navigation.navigate('Onboarding', {
                googleUser: resolvedUser,
                googleToken: result.token,
              });
            }
          } else if (profileInfo?.email) {
            // Seamless local continuation when backend is slow or unreachable
            const fallbackUser = {
              id: 1,
              name: profileInfo?.name || onboardingData?.fullName || 'Google Member',
              email: profileInfo.email,
              role: 'member' as const,
              photo_url: profileInfo?.picture,
              google_id: profileInfo?.id,
              must_change_password: false,
              ...(onboardingData?.fitnessGoal ? { fitness_goal: onboardingData.fitnessGoal } : {}),
            };
            await saveLastKnownUser(fallbackUser.email, fallbackUser.name);
            navigation.navigate('Onboarding', {
              googleUser: fallbackUser,
              googleToken: 'google-session-' + Date.now(),
            });
          } else {
            setErrorMessage(
              toFriendlyError(
                result.error,
                'Sign-in took a bit too long. Please check your connection and tap Continue with Google again.'
              )
            );
          }
        } catch (err: any) {
          if (profileInfo?.email) {
            const fallbackUser = {
              id: 1,
              name: profileInfo?.name || onboardingData?.fullName || 'Google Member',
              email: profileInfo.email,
              role: 'member' as const,
              photo_url: profileInfo?.picture,
              google_id: profileInfo?.id,
              must_change_password: false,
              ...(onboardingData?.fitnessGoal ? { fitness_goal: onboardingData.fitnessGoal } : {}),
            };
            navigation.navigate('Onboarding', {
              googleUser: fallbackUser,
              googleToken: 'google-session-' + Date.now(),
            });
          } else {
            setErrorMessage(
              toFriendlyError(
                err,
                'We could not finish signing you in right now. Please try again.'
              )
            );
          }
        } finally {
          setIsSubmitting(false);
          setSubmittingProvider(null);
        }
      };

      processGoogleOAuth();
    } else if (googleResponse?.type === 'error') {
      setErrorMessage(
        googleResponse.error?.message || 'Google sign-in encountered an error.'
      );
    }
  }, [googleResponse]);

  const syncOnboardingProfile = async () => {
    if (onboardingData?.fullName) {
      try {
        await apiClient.patch('/api/v1/member/profile', {
          name: onboardingData.fullName,
          phone: onboardingData.phone || '',
        });
      } catch {
        // Optional sync in mock/offline
      }
    }

    if (onboardingData?.fitnessGoal) {
      try {
        const db = await getDatabase();
        const prefId = getPreferencesRowId();
        await db.runAsync(
          `INSERT OR IGNORE INTO Preferences (id, workout_type, intensity, weekly_workout_goal)
           VALUES (?, 'full-body', 'moderate', 5)`,
          [prefId]
        );
        await db.runAsync(
          `UPDATE Preferences SET fitness_goal = ? WHERE id = ?`,
          [onboardingData.fitnessGoal, prefId]
        );
      } catch {
        // Optional sync in mock/offline
      }
    }

    if (generatedPlan?.title) {
      try {
        const customWorkout = {
          id: `plan-${Date.now()}`,
          title: generatedPlan.title,
          description: `Custom ${generatedPlan.daysPerWeek} split synthesized for ${onboardingData?.fullName || 'you'} targeting ${generatedPlan.goal || 'Hypertrophy'}.`,
          category: 'Custom Routine',
          difficulty: generatedPlan.difficulty || 'Intermediate',
          duration_minutes: 50,
          calories: generatedPlan.calories || 440,
          image_url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=800&auto=format&fit=crop',
          created_at: new Date().toISOString(),
          isCustomRoutine: true,
          routineExercises: [
            {
              id: 'ex-1',
              title: 'Barbell Back Squats',
              slug: 'squat',
              category: 'Legs',
              equipment: 'Barbell & Squat Rack',
              difficulty: 'Intermediate',
              preferredSets: 4,
              preferredReps: '8 - 10 reps',
              restTimeSeconds: 90,
              tips: 'Brace your core and descend smoothly to parallel.',
              duration_minutes: 15,
              calories: 120,
            },
            {
              id: 'ex-2',
              title: 'Flat Barbell Bench Press',
              slug: 'bench-press',
              category: 'Chest',
              equipment: 'Barbell & Bench',
              difficulty: 'Intermediate',
              preferredSets: 4,
              preferredReps: '8 - 10 reps',
              restTimeSeconds: 90,
              tips: 'Retract shoulder blades and press with controlled tempo.',
              duration_minutes: 15,
              calories: 110,
            },
            {
              id: 'ex-3',
              title: 'Barbell Bent-Over Row',
              slug: 'barbell-row',
              category: 'Back',
              equipment: 'Barbell',
              difficulty: 'Intermediate',
              preferredSets: 3,
              preferredReps: '10 - 12 reps',
              restTimeSeconds: 60,
              tips: 'Hinge at the hips and pull towards the belly button.',
              duration_minutes: 12,
              calories: 95,
            },
          ],
        };
        useCustomWorkoutsStore.getState().addCustomWorkout(customWorkout as any);
        useCustomWorkoutsStore.getState().setPendingGeneratedWorkout(customWorkout as any);
      } catch {
        // Ignore
      }
    }
  };

  useEffect(() => {
    syncOnboardingProfileRef.current = syncOnboardingProfile;
  });

  const handleBiometricLogin = async () => {
    setErrorMessage(null);
    try {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}

      const success = await authenticateWithBiometrics(
        `Sign in as ${biometrics.savedName || 'Member'}`
      );

      if (success) {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}

        setIsSubmitting(true);
        const token = await SecureStore.getItemAsync(SECURE_STORE_TOKEN_KEY);
        const userId = await SecureStore.getItemAsync(SECURE_STORE_USER_ID_KEY);

        if (token) {
          const resolvedUser: User = {
            id: userId ? Number(userId) : 1,
            name: biometrics.savedName || onboardingData?.fullName || 'Member',
            email: biometrics.savedEmail || 'member@gymflow.com',
            role: 'member',
            must_change_password: false,
            ...(onboardingData?.fitnessGoal ? { fitness_goal: onboardingData.fitnessGoal } : {}),
          };
          await syncOnboardingProfile();
          await setAuth(token, resolvedUser, false);
        } else {
          setErrorMessage('Saved session expired. Please sign in with Google.');
        }
      }
    } catch {
      setErrorMessage('Biometric authentication could not be completed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    playClickSound();
    setErrorMessage(null);

    const hasNativeClientId =
      Platform.OS === 'web' ||
      (Platform.OS === 'android' && Boolean(GOOGLE_AUTH_CONFIG.androidClientId)) ||
      (Platform.OS === 'ios' && Boolean(GOOGLE_AUTH_CONFIG.iosClientId));

    // If live Google OAuth is configured for this platform, open Google OAuth with Account Chooser
    if (isGoogleConfigured && hasNativeClientId && googleRequest) {
      try {
        const result = await promptGoogleAsync({
          windowFeatures: { width: 515, height: 680 },
        });
        if (result?.type === 'cancel' || result?.type === 'dismiss') {
          return;
        }
        if (result?.type === 'error') {
          if (__DEV__) {
            setShowGoogleModal(true);
          } else {
            setErrorMessage("We couldn't connect to Google right now. Please try again in a moment.");
          }
        }
        return;
      } catch {
        if (__DEV__) {
          setShowGoogleModal(true);
        } else {
          setErrorMessage('Google Sign-In is temporarily unavailable. Please try again shortly.');
        }
        return;
      }
    }

    // Native OAuth Client ID not yet provisioned or offline: open in-app Account Chooser in dev only
    if (__DEV__) {
      setShowGoogleModal(true);
    } else {
      setErrorMessage('Google Sign-In is temporarily unavailable on this device. Please try again later.');
    }
  };

  const handleTestGoogleSignIn = async (customEmail?: string, customName?: string) => {
    setIsSubmitting(true);
    setSubmittingProvider('google');
    setErrorMessage(null);
    setShowGoogleModal(false);

    const email = (customEmail || testGoogleEmail).trim().toLowerCase();
    const name = (customName || testGoogleName).trim();

    try {
      const result = await authenticateWithGoogleBackend({
        email,
        name: name || 'Google Member',
        google_id: `goog_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
      });

      if (result.success && result.token && result.user) {
        const resolvedUser = {
          ...result.user,
          ...(onboardingData?.fitnessGoal ? { fitness_goal: onboardingData.fitnessGoal } : {}),
        };
        if (resolvedUser.email) {
          await saveLastKnownUser(resolvedUser.email, resolvedUser.name);
        }
        await syncOnboardingProfile();

        const hasOnboarded = Boolean(
          result.user.is_profile_completed ||
          result.user.fitness_goal ||
          result.user.body_type
        );
        if (hasOnboarded) {
          await useAuthStore.getState().setAuth(result.token, resolvedUser, false);
        } else {
          navigation.navigate('Onboarding', {
            googleUser: resolvedUser,
            googleToken: result.token,
          });
        }
      } else {
        setErrorMessage(result.error || 'Google login failed.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to connect to backend server.');
    } finally {
      setIsSubmitting(false);
      setSubmittingProvider(null);
    }
  };

  const renderGoogleModal = () => {
    const selectableAccounts = [
      ...(biometrics.savedEmail
        ? [
            {
              name: biometrics.savedName || 'Saved Account',
              email: biometrics.savedEmail,
              color: '#34A853',
              badge: 'Recent',
            },
          ]
        : []),
      {
        name: 'Christian',
        email: 'christian@gymflow.test',
        color: '#4285F4',
        badge: 'Member',
      },
      {
        name: 'Jane Doe',
        email: 'jane.google@gymflow.test',
        color: '#EA4335',
        badge: 'Member',
      },
      {
        name: 'John Smith',
        email: 'john.smith@gymflow.test',
        color: '#FBBC05',
        badge: 'Member',
      },
    ];

    return (
      <Modal
        visible={showGoogleModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGoogleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.googleModalCard}>
            {/* Header */}
            <View style={styles.googleModalHeader}>
              <View style={styles.googleBadgeIcon}>
                <GoogleIcon size={26} />
              </View>
              <TouchableOpacity
                onPress={() => setShowGoogleModal(false)}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <X size={20} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <Text style={styles.googleModalTitle}>Choose an account</Text>
            <Text style={styles.googleModalSubtitle}>
              to continue to GymFlow
            </Text>

            {/* List of Google Accounts */}
            <View style={styles.googleAccountsList}>
              {selectableAccounts.map((acc, index) => (
                <TouchableOpacity
                  key={`${acc.email}-${index}`}
                  style={styles.googleAccountItem}
                  onPress={() => handleTestGoogleSignIn(acc.email, acc.name)}
                  disabled={isSubmitting}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${acc.name} (${acc.email})`}
                >
                  <View style={[styles.googleAvatarBadge, { backgroundColor: acc.color }]}>
                    <Text style={styles.googleAvatarText}>
                      {acc.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.googleAccountName}>{acc.name}</Text>
                    <Text style={styles.googleAccountEmail} numberOfLines={1}>{acc.email}</Text>
                  </View>
                  <View style={styles.googleVerifiedPill}>
                    <Text style={styles.googleVerifiedText}>{acc.badge}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            {/* Toggle Use Another Account */}
            {!useCustomAccount ? (
              <TouchableOpacity
                style={styles.googleAddAccountBtn}
                onPress={() => setUseCustomAccount(true)}
                activeOpacity={0.7}
              >
                <View style={styles.googleAddAccountIcon}>
                  <Plus size={16} color="#FFFFFF" />
                </View>
                <Text style={styles.googleAddAccountText}>Use another account</Text>
                <ChevronRight size={16} color="#8E8E93" />
              </TouchableOpacity>
            ) : (
              <View style={styles.googleCustomAccountSection}>
                <View style={{ marginBottom: 12 }}>
                  <Text style={styles.googleFieldLabel}>Full Name</Text>
                  <TextInput
                    style={styles.googleInput}
                    value={testGoogleName}
                    onChangeText={setTestGoogleName}
                    placeholder="Your Full Name"
                    placeholderTextColor="#666666"
                  />
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={styles.googleFieldLabel}>Google Account Email</Text>
                  <TextInput
                    style={styles.googleInput}
                    value={testGoogleEmail}
                    onChangeText={setTestGoogleEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="name@gmail.com"
                    placeholderTextColor="#666666"
                  />
                </View>

                <TouchableOpacity
                  style={styles.googleModalSubmitBtn}
                  onPress={() => handleTestGoogleSignIn(testGoogleEmail, testGoogleName)}
                  disabled={isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#000000" />
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <GoogleIcon size={20} />
                      <Text style={styles.googleModalSubmitText}>
                        Continue with Google
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    );
  };

  // Proportional scaling for diagonal collage tiles & wrapper
  const collageHeight = Math.round(SCREEN_HEIGHT * (isCompact ? 0.52 : 0.57));
  const tileSize = Math.round(SCREEN_WIDTH * (isCompact ? 0.35 : 0.38));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" translucent />

      {/* 1. Image Collage (Top ~55-60% of screen) */}
      <View style={[styles.collageWrapper, { height: collageHeight }]}>
        <View
          style={[
            styles.rotatedGridContainer,
            {
              width: SCREEN_WIDTH * 1.65,
              transform: [{ rotate: '-30deg' }],
            },
          ]}
        >
          {/* Column 1 (Slight downward offset) */}
          <View style={[styles.tileColumn, { marginTop: isCompact ? 18 : 28 }]}>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[0]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[1]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[2]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
          </View>

          {/* Column 2 (Upward staggered offset) */}
          <View style={[styles.tileColumn, { marginTop: isCompact ? -40 : -52 }]}>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[3]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[4]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[5]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
          </View>

          {/* Column 3 (Balanced offset) */}
          <View style={[styles.tileColumn, { marginTop: isCompact ? 10 : 16 }]}>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[6]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[0]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
            <View style={[styles.tile, { width: tileSize, height: tileSize }]}>
              <Image source={COLLAGE_TILES[2]} style={styles.tileImage} resizeMode="cover" />
              <View style={styles.tileOverlay} />
            </View>
          </View>
        </View>

        {/* Seamless bottom gradient fade blending collage into deep black */}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0.82)', '#000000']}
          locations={[0, 0.40, 0.78, 1.0]}
          style={styles.collageGradient}
          pointerEvents="none"
        />
      </View>

      {/* 2. Text Block & 3. Primary Button (Bottom ~40-45%) */}
      <View
        style={[
          styles.bottomZone,
          {
            paddingBottom: insets.bottom > 0 ? insets.bottom + 12 : 24,
          },
        ]}
      >
        {/* Centered Text Block */}
        <View style={styles.textBlock}>
          <Image
            source={WORDMARK_SOURCE}
            style={[styles.wordmark, isCompact && styles.wordmarkCompact]}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel="GymFlow"
          />

          <Text style={[styles.subtitle, isCompact && styles.subtitleCompact]}>
            Track your workouts, master your nutrition, and achieve your peak fitness.
          </Text>
        </View>

        {/* Action Controls & Google Sign-In */}
        <View style={styles.actionArea}>
          {/* If coming from Onboarding with generated plan, show prominent unlock card */}
          {generatedPlan ? (
            <View style={styles.onboardingWelcomeCard}>
              <View style={styles.onboardingCheckIcon}>
                <Sparkles size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.onboardingWelcomeTitle}>
                  {generatedPlan.title}
                </Text>
                <Text style={styles.onboardingWelcomeSub}>
                  {onboardingData?.firstName ? `Welcome, ${onboardingData.firstName}! ` : ''}Sign in to unlock your custom workout plan.
                </Text>
              </View>
            </View>
          ) : onboardingData?.firstName ? (
            <View style={styles.onboardingWelcomeCard}>
              <View style={styles.onboardingCheckIcon}>
                <CheckCircle2 size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.onboardingWelcomeTitle}>
                  Welcome, {onboardingData.firstName}!
                </Text>
                <Text style={styles.onboardingWelcomeSub}>
                  Sign in to access your workout plan
                </Text>
              </View>
            </View>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={18} color={colors.error} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Native Biometric Unlock Button (Face ID / Touch ID) */}
          {biometrics.isAvailable && biometrics.hasSavedCredentials ? (
            <TouchableOpacity
              style={styles.biometricButton}
              onPress={handleBiometricLogin}
              disabled={isSubmitting}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`Sign in with ${biometrics.biometryType}`}
            >
              <View style={styles.biometricButtonContent}>
                {biometrics.biometryType === 'Face ID' ? (
                  <FaceId size={22} color="#007AFF" />
                ) : (
                  <TouchId size={22} color="#007AFF" />
                )}
                <Text style={styles.biometricButtonText}>
                  Sign in with {biometrics.biometryType}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {/* Full-width Pill Google Sign-In Button */}
          <TouchableOpacity
            style={styles.googleButton}
            onPress={handleGoogleLogin}
            disabled={isSubmitting}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Sign in with Google"
          >
            {isSubmitting && submittingProvider === 'google' ? (
              <ActivityIndicator size="small" color="#1F1F1F" />
            ) : (
              <View style={styles.googleButtonContent}>
                <GoogleIcon size={22} />
                <Text style={styles.googleButtonText}>
                  Sign in with Google
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {renderGoogleModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  // 1. Collage Styles
  collageWrapper: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rotatedGridContainer: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
  },
  tileColumn: {
    flexDirection: 'column',
    gap: 14,
  },
  tile: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 4,
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  tileOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
  },
  collageGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 170,
  },

  // 2. Bottom Zone (Text + Button)
  bottomZone: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
  textBlock: {
    alignItems: 'center',
    width: '100%',
    paddingTop: spacing.xs,
  },
  wordmark: {
    width: 220,
    height: 36,
    marginBottom: spacing.xs,
  },
  wordmarkCompact: {
    width: 180,
    height: 29,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    fontFamily: typography.fonts.body,
    lineHeight: 20,
    color: '#A1A1AA',
    textAlign: 'center',
    maxWidth: 320,
  },
  subtitleCompact: {
    fontSize: typography.sizes.xs,
    lineHeight: 18,
    maxWidth: 290,
  },

  // 3. Actions / Buttons Area
  actionArea: {
    width: '100%',
    alignItems: 'center',
    paddingTop: spacing.xs,
  },
  googleButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: borderRadius.full,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  googleButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButtonText: {
    color: '#1F1F1F',
    fontSize: 16,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
    marginLeft: spacing.sm,
    letterSpacing: 0.2,
  },
  biometricButton: {
    backgroundColor: 'rgba(0, 122, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 122, 255, 0.35)',
    borderRadius: borderRadius.full,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    width: '100%',
  },
  biometricButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  biometricButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontFamily: typography.fonts.headingBold,
    letterSpacing: 0.2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 59, 48, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 59, 48, 0.35)',
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
    gap: spacing.sm,
    width: '100%',
  },
  errorText: {
    color: colors.error,
    fontSize: typography.sizes.sm,
    flex: 1,
  },
  onboardingWelcomeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
    width: '100%',
  },
  onboardingCheckIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardingWelcomeTitle: {
    color: '#FFFFFF',
    fontSize: typography.sizes.sm,
    fontFamily: typography.fonts.headingBold,
  },
  onboardingWelcomeSub: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: typography.sizes.xs,
    marginTop: 2,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  googleModalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#161618',
    borderRadius: 24,
    padding: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  googleModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  googleBadgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleModalTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontFamily: typography.fonts.headingBold,
    marginBottom: 4,
  },
  googleModalSubtitle: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: typography.sizes.sm,
    marginBottom: 18,
    lineHeight: 19,
  },
  googleAccountsList: {
    gap: 8,
    marginBottom: 10,
  },
  googleAccountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  googleAvatarBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#4285F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleAvatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  googleAccountName: {
    color: '#FFFFFF',
    fontSize: typography.sizes.sm,
    fontFamily: typography.fonts.headingSemiBold,
  },
  googleAccountEmail: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: typography.sizes.xs,
    marginTop: 2,
  },
  googleVerifiedPill: {
    backgroundColor: 'rgba(52, 168, 83, 0.15)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(52, 168, 83, 0.3)',
  },
  googleVerifiedText: {
    color: '#34A853',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  googleAddAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginTop: 2,
    marginBottom: 6,
  },
  googleAddAccountIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  googleAddAccountText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: typography.sizes.sm,
    fontWeight: '500',
  },
  googleCustomAccountSection: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  googleFieldLabel: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: typography.sizes.xs,
    fontWeight: '600',
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  googleInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: typography.sizes.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  googleModalSubmitBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 10,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  googleModalSubmitText: {
    color: '#000000',
    fontSize: 15,
    fontFamily: typography.fonts.headingBold,
    marginLeft: 8,
  },
});
