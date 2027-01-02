import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as SecureStore from 'expo-secure-store';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Image,
  Switch,
  Modal,
  Platform,
  PanResponder,
  AppState,
  Linking,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  User as UserIcon,
  Mail,
  Phone,
  LogOut,
  Check,
  Sliders,
  Camera,
  Image as ImageIcon,
  RotateCcw,
  Edit2,
  ChevronRight,
  Bell,
  FileText,
  HelpCircle,
  Volume2,
  Volume1,
  VolumeX,
  Minus,
  Plus,
  Trash2,
  X,
} from '../components/icons';
import { BackButton } from '../components/BackButton';
import { colors, typography, borderRadius, spacing } from '../theme';
import { useAuthStore, SECURE_STORE_DEFAULT_PHOTO_KEY } from '../store/authStore';
import { useSyncStore } from '../store/syncStore';
import { getSyncRepository } from '../sync/SyncRepository';
import { GymFlowLogo, GymFlowWordmark } from '../components/GymFlowBrand';
import { SquishSwitch } from '../components/SquishSwitch';
import { SloshGauge } from '../components/SloshGauge';
import { apiClient } from '../api/client';
import {
  enableWorkoutReminders,
  disableWorkoutReminders,
  hasNotificationPermission,
} from '../services/notificationsService';
import {
  playClickSound,
  loadSoundVolume,
  setSoundVolume,
  previewClickSound,
} from '../services/soundService';
import type { Preferences, MemberProfile } from '../types';

function getInitials(name?: string | null): string {
  if (!name || !name.trim()) return 'M';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return 'M';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1];
  return ((first[0] ?? '') + (last?.[0] ?? '')).toUpperCase() || 'M';
}

function isRemotePhotoUrl(url?: string | null): boolean {
  return Boolean(url && /^https?:\/\//i.test(url));
}

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user, setAuth, token, logout, deleteAccount } = useAuthStore();
  const repo = getSyncRepository();

  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [memberData, setMemberData] = useState<MemberProfile | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(user?.photo_url || null);
  const [defaultPhotoUrl, setDefaultPhotoUrl] = useState<string | null>(
    isRemotePhotoUrl(user?.photo_url) ? (user?.photo_url ?? null) : null
  );
  const [isPhotoOptionsOpen, setIsPhotoOptionsOpen] = useState(false);
  const [showPhotoSavedCheck, setShowPhotoSavedCheck] = useState(false);
  const photoUriRef = useRef<string | null>(photoUri);
  photoUriRef.current = photoUri;
  const photoRingOpacity = useRef(new Animated.Value(0)).current;
  const photoRingScale = useRef(new Animated.Value(0.72)).current;
  const photoCheckScale = useRef(new Animated.Value(0)).current;

  const triggerPhotoUpdatedAnimation = useCallback(() => {
    setShowPhotoSavedCheck(true);
    photoRingOpacity.setValue(0);
    photoRingScale.setValue(0.72);
    photoCheckScale.setValue(0);

    Animated.sequence([
      Animated.parallel([
        Animated.timing(photoRingOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(photoRingScale, {
          toValue: 1,
          friction: 7,
          tension: 140,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(90),
          Animated.spring(photoCheckScale, {
            toValue: 1,
            friction: 5,
            tension: 190,
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.delay(1460),
      Animated.parallel([
        Animated.timing(photoRingOpacity, {
          toValue: 0,
          duration: 300,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(photoRingScale, {
          toValue: 1.06,
          duration: 300,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      setShowPhotoSavedCheck(false);
    });
  }, [photoRingOpacity, photoRingScale, photoCheckScale]);

  useEffect(() => {
    if (user?.photo_url && !photoUri) {
      setPhotoUri(user.photo_url);
    }
    if (isRemotePhotoUrl(user?.photo_url)) {
      setDefaultPhotoUrl(user?.photo_url ?? null);
    }
  }, [user?.photo_url, photoUri]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    (async () => {
      try {
        const cachedDefault = await SecureStore.getItemAsync(
          `${SECURE_STORE_DEFAULT_PHOTO_KEY}${user.id}`
        );
        if (active && isRemotePhotoUrl(cachedDefault)) {
          setDefaultPhotoUrl(cachedDefault);
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Settings Toggles (Persisted via SecureStore)
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [soundVolume, setSoundVolumeState] = useState(0.7);
  const [draftSoundVolume, setDraftSoundVolume] = useState(0.7);
  const [isSoundOpen, setIsSoundOpen] = useState(false);
  const sliderTrackWidthRef = useRef(260);
  const sliderTrackPageXRef = useRef(0);
  const sliderTrackRef = useRef<View>(null);

  const syncRemindersWithOs = useCallback(async () => {
    const key = `gymflow_reminders_enabled_${user?.id || 'default'}`;
    try {
      const [stored, osGranted] = await Promise.all([
        SecureStore.getItemAsync(key),
        hasNotificationPermission(),
      ]);
      if (!osGranted) {
        setRemindersEnabled(false);
        return;
      }
      if (stored !== null) {
        setRemindersEnabled(stored === 'true');
      } else {
        setRemindersEnabled(true);
      }
    } catch {
      // Fallback
    }
  }, [user?.id]);

  useEffect(() => {
    void syncRemindersWithOs();
    (async () => {
      const vol = await loadSoundVolume();
      setSoundVolumeState(vol);
    })();
  }, [syncRemindersWithOs]);

  // Re-sync toggle immediately when user returns from Phone Settings
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncRemindersWithOs();
      }
    });
    return () => sub.remove();
  }, [syncRemindersWithOs]);

  const applyVolume = useCallback((next: number, playPreview = false) => {
    const clamped = Math.max(0, Math.min(1, Math.round(next * 20) / 20));
    setSoundVolumeState(clamped);
    void setSoundVolume(clamped);
    if (playPreview && clamped > 0) {
      previewClickSound(clamped);
    }
  }, []);

  const updateVolumeFromPageX = useCallback((pageX: number, preview = false) => {
    const width = sliderTrackWidthRef.current;
    if (width <= 0) return;
    const rel = (pageX - sliderTrackPageXRef.current) / width;
    applyVolume(rel, preview);
  }, [applyVolume]);

  const soundSliderPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { pageX } = evt.nativeEvent;
        sliderTrackRef.current?.measureInWindow((x, _y, w) => {
          if (w > 0) {
            sliderTrackPageXRef.current = x;
            sliderTrackWidthRef.current = w;
          }
          updateVolumeFromPageX(pageX, false);
        });
      },
      onPanResponderMove: (evt) => {
        updateVolumeFromPageX(evt.nativeEvent.pageX, false);
      },
      onPanResponderRelease: (evt) => {
        updateVolumeFromPageX(evt.nativeEvent.pageX, true);
        try {
          Haptics.selectionAsync();
        } catch {}
      },
    })
  ).current;

  const handleToggleReminders = async (enabled: boolean) => {
    playClickSound();
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}

    if (enabled) {
      setRemindersEnabled(true);
      const res = await enableWorkoutReminders(18, 0);
      if (!res.granted) {
        setRemindersEnabled(false);
        Alert.alert(
          'Notifications Off',
          res.message || 'Notifications are turned off in your phone Settings. Turn them on to receive daily workout reminders.',
          [
            { text: 'Not Now', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                void Linking.openSettings();
              },
            },
          ]
        );
        try {
          await SecureStore.setItemAsync(`gymflow_reminders_enabled_${user?.id || 'default'}`, 'false');
        } catch {}
        return;
      }
      try {
        await SecureStore.setItemAsync(`gymflow_reminders_enabled_${user?.id || 'default'}`, 'true');
      } catch {}
    } else {
      setRemindersEnabled(false);
      await disableWorkoutReminders();
      try {
        await SecureStore.setItemAsync(`gymflow_reminders_enabled_${user?.id || 'default'}`, 'false');
      } catch {}
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Reminders Turned Off',
          'All GymFlow workout reminders have been stopped. If you also want to turn off notifications in your phone Settings, tap Open Settings.',
          [
            { text: 'Done', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                void Linking.openSettings();
              },
            },
          ]
        );
      }
    }
  };

  // Modals for sub-sections
  const [isWorkoutPrefOpen, setIsWorkoutPrefOpen] = useState(false);
  const [isSavingPref, setIsSavingPref] = useState(false);
  const [prefSaved, setPrefSaved] = useState(false);
  const [isMembershipOpen, setIsMembershipOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [pref, prof] = await Promise.all([
            repo.getPreferences(),
            repo.getProfile(),
          ]);
          if (!active) return;
          setPreferences(pref);
          if (prof) {
            setMemberData(prof);
            const hasLocalCustomPhoto = Boolean(
              photoUriRef.current && !isRemotePhotoUrl(photoUriRef.current)
            );
            if (isRemotePhotoUrl(prof.photo_url) && prof.photo_url) {
              setDefaultPhotoUrl(prof.photo_url);
              if (user?.id) {
                SecureStore.setItemAsync(
                  `${SECURE_STORE_DEFAULT_PHOTO_KEY}${user.id}`,
                  prof.photo_url
                ).catch(() => {});
              }
            }
            if (!hasLocalCustomPhoto) {
              const resolvedPhoto = user?.photo_url || prof.photo_url;
              if (resolvedPhoto) {
                setPhotoUri(resolvedPhoto);
                if (user && user.photo_url !== resolvedPhoto) {
                  useAuthStore.getState().updateUser({ photo_url: resolvedPhoto });
                }
              }
            }
          } else if (user?.photo_url) {
            setPhotoUri(user.photo_url);
          }

          // If default email photo is still missing, fetch live from backend API
          if (!prof?.photo_url && !isRemotePhotoUrl(user?.photo_url)) {
            try {
              const res = await apiClient.get('/api/v1/member/profile');
              if (res.data?.photo_url && active) {
                setMemberData(res.data);
                if (isRemotePhotoUrl(res.data.photo_url)) {
                  setDefaultPhotoUrl(res.data.photo_url);
                  if (user?.id) {
                    SecureStore.setItemAsync(
                      `${SECURE_STORE_DEFAULT_PHOTO_KEY}${user.id}`,
                      res.data.photo_url
                    ).catch(() => {});
                  }
                }
                const hasLocalCustomPhoto = Boolean(
                  photoUriRef.current && !isRemotePhotoUrl(photoUriRef.current)
                );
                if (!hasLocalCustomPhoto) {
                  setPhotoUri(res.data.photo_url);
                  useAuthStore.getState().updateUser({ photo_url: res.data.photo_url });
                }
              }
            } catch {}
          }
        } catch {
          // Offline fallback
          if (user?.photo_url && active) {
            setPhotoUri(user.photo_url);
          }
        }
      })();
      return () => {
        active = false;
      };
    }, [repo, user])
  );

  const handlePickPhoto = async () => {
    setIsPhotoOptionsOpen(false);
    playClickSound();
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Needed', 'Camera roll access is required to update your profile photo.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        const localUri = result.assets[0].uri;
        setPhotoUri(localUri);
        await useAuthStore.getState().updateUser({ photo_url: localUri });
        triggerPhotoUpdatedAnimation();
        try {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
      }
    } catch {
      // Ignore
    }
  };

  const handleRestoreDefaultPhoto = async () => {
    setIsPhotoOptionsOpen(false);
    playClickSound();
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}

    let originalUrl: string | null = null;
    if (isRemotePhotoUrl(defaultPhotoUrl)) {
      originalUrl = defaultPhotoUrl;
    } else if (isRemotePhotoUrl(memberData?.photo_url)) {
      originalUrl = memberData?.photo_url ?? null;
    } else if (user?.id) {
      try {
        const cached = await SecureStore.getItemAsync(
          `${SECURE_STORE_DEFAULT_PHOTO_KEY}${user.id}`
        );
        if (isRemotePhotoUrl(cached)) {
          originalUrl = cached;
        }
      } catch {}
    }

    if (!originalUrl) {
      try {
        const res = await apiClient.get('/api/v1/member/profile');
        if (isRemotePhotoUrl(res.data?.photo_url)) {
          originalUrl = res.data.photo_url;
          setMemberData(res.data);
          setDefaultPhotoUrl(originalUrl);
          if (user?.id && originalUrl) {
            SecureStore.setItemAsync(
              `${SECURE_STORE_DEFAULT_PHOTO_KEY}${user.id}`,
              originalUrl
            ).catch(() => {});
          }
        }
      } catch {}
    }

    setPhotoUri(originalUrl || null);
    await useAuthStore.getState().updateUser({ photo_url: originalUrl || null });
    triggerPhotoUpdatedAnimation();
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
  };

  const handleUpdateGoal = async (newGoal: number) => {
    setIsSavingPref(true);
    setPrefSaved(false);

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore
    }

    try {
      const updated = await repo.updatePreferences({ weekly_workout_goal: newGoal });
      setPreferences(updated);
      setPrefSaved(true);
      setTimeout(() => setPrefSaved(false), 2000);
    } finally {
      setIsSavingPref(false);
    }
  };

  const handleUpdateIntensity = async (intensity: 'light' | 'moderate' | 'high') => {
    setIsSavingPref(true);
    setPrefSaved(false);

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore
    }

    try {
      const updated = await repo.updatePreferences({ intensity });
      setPreferences(updated);
      setPrefSaved(true);
      setTimeout(() => setPrefSaved(false), 2000);
    } finally {
      setIsSavingPref(false);
    }
  };

  const handleUpdateWorkoutType = async (workout_type: string) => {
    setIsSavingPref(true);
    setPrefSaved(false);

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore
    }

    try {
      const updated = await repo.updatePreferences({ workout_type });
      setPreferences(updated);
      setPrefSaved(true);
      setTimeout(() => setPrefSaved(false), 2000);
    } finally {
      setIsSavingPref(false);
    }
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } catch {}
      await logout();
      useSyncStore.getState().reset();
      setIsLogoutOpen(false);
    } catch {
      Alert.alert('Sign Out Error', 'Unable to complete sign out. Please try again.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleSignOut = () => {
    // Open Apple HIG confirmation sheet modal (works consistently across Web, iOS, and Android)
    setIsLogoutOpen(true);
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setIsDeletingAccount(true);
    setDeleteAccountError(null);
    try {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } catch {}
      const result = await deleteAccount();
      if (!result.success) {
        setDeleteAccountError(
          result.error || 'We could not delete your account right now. Please try again.'
        );
        return;
      }
      useSyncStore.getState().reset();
      setIsDeleteAccountOpen(false);
      setDeleteConfirmText('');
    } catch {
      setDeleteAccountError('We could not delete your account right now. Please try again.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const membershipTier = memberData?.membership?.tier
    ? memberData.membership.tier.replace(/_/g, ' ').toUpperCase()
    : 'MEMBER';
  const membershipStatus = memberData?.membership?.status?.toUpperCase() || (user ? 'ACTIVE' : 'FREE');
  const renewalDate = memberData?.membership?.expires_at
    ? new Date(memberData.membership.expires_at).toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : memberData?.membership?.status?.toLowerCase() === 'active'
    ? 'Auto-renews monthly'
    : 'No active renewal';

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Left-aligned Header matching ProgressScreen & StreakScreen */}
      <View style={styles.header}>
        <BackButton
          color="#FFFFFF"
          onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('DashboardTab');
            }
          }}
          accessibilityLabel="Back"
        />

        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Upper Profile Section - Centered Apple ID layout */}
        <View style={styles.profileHeaderSection}>
          <TouchableOpacity
            style={styles.profileAvatarWrapper}
            onPress={() => {
              playClickSound();
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              setIsPhotoOptionsOpen(true);
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Change profile picture"
          >
            {photoUri ? (
              <Image
                source={{ uri: photoUri }}
                style={styles.profileAvatarImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.profileAvatarInitials}>
                <Text style={styles.profileAvatarInitialsText}>
                  {getInitials(user?.name || memberData?.name)}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.profileNameRow}>
            <Text style={styles.profileNameText} numberOfLines={1}>
              {user?.name || memberData?.name || 'Member'}
            </Text>
          </View>

          <Text style={styles.profileEmailText}>
            {user?.email || memberData?.email || 'member@gymflow.com'}
          </Text>
        </View>

        {/* Section 1: Preferences */}
        <Text style={styles.sectionHeader}>Preferences</Text>
        <View style={styles.groupedCard}>
          {/* Workout Reminders */}
          <View style={styles.groupedItem}>
            <Bell size={19} color="rgba(255, 255, 255, 0.48)" strokeWidth={2} style={styles.groupedItemIcon} />
            <View style={styles.groupedItemTextCol}>
              <Text style={styles.groupedItemTitle}>Workout reminders</Text>
              <Text style={styles.groupedItemSubtitle}>Daily streak & session notifications</Text>
            </View>
            <SquishSwitch
              checked={remindersEnabled}
              onChange={handleToggleReminders}
              trackColor="#27272a"
              trackOnColor="#FFFFFF"
              thumbColor="#52525b"
              thumbOnColor="#000000"
              width={44}
              height={26}
              radius={13}
              stretch={36}
              ariaLabel="Workout reminders toggle"
            />
          </View>

          <View style={styles.groupedDivider} />

          {/* Sound Effects Volume */}
          <TouchableOpacity
            style={styles.groupedItem}
            onPress={() => {
              playClickSound();
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              setDraftSoundVolume(soundVolume);
              setIsSoundOpen(true);
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Sound settings"
          >
            {soundVolume <= 0 ? (
              <VolumeX size={19} color="rgba(255, 255, 255, 0.48)" strokeWidth={2} style={styles.groupedItemIcon} />
            ) : soundVolume < 0.5 ? (
              <Volume1 size={19} color="rgba(255, 255, 255, 0.48)" strokeWidth={2} style={styles.groupedItemIcon} />
            ) : (
              <Volume2 size={19} color="rgba(255, 255, 255, 0.48)" strokeWidth={2} style={styles.groupedItemIcon} />
            )}
            <View style={styles.groupedItemTextCol}>
              <Text style={styles.groupedItemTitle}>Sound</Text>
              <Text style={styles.groupedItemSubtitle}>Button sound effects volume</Text>
            </View>
            <Text style={styles.soundValueText}>
              {soundVolume <= 0 ? 'Muted' : `${Math.round(soundVolume * 100)}%`}
            </Text>
            <ChevronRight size={17} color="rgba(255, 255, 255, 0.35)" />
          </TouchableOpacity>
        </View>

        {/* Section 2: App, Legal & Support */}
        <Text style={styles.sectionHeader}>About & Legal</Text>
        <View style={styles.groupedCard}>
          {/* Privacy Policy & Terms */}
          <TouchableOpacity
            style={styles.groupedItem}
            onPress={() => {
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              setIsHelpOpen(true);
            }}
            activeOpacity={0.7}
          >
            <HelpCircle size={19} color="rgba(255, 255, 255, 0.48)" strokeWidth={2} style={styles.groupedItemIcon} />
            <View style={styles.groupedItemTextCol}>
              <Text style={styles.groupedItemTitle}>Privacy Policy & Terms</Text>
              <Text style={styles.groupedItemSubtitle}>Data privacy, security & user guidelines</Text>
            </View>
            <ChevronRight size={17} color="rgba(255, 255, 255, 0.35)" />
          </TouchableOpacity>

          <View style={styles.groupedDivider} />

          {/* Delete Account (Required by Google Play Policy) */}
          <TouchableOpacity
            style={styles.groupedItem}
            onPress={() => {
              playClickSound();
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              setDeleteConfirmText('');
              setDeleteAccountError(null);
              setIsDeleteAccountOpen(true);
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Delete account"
            testID="profile-delete-account-button"
          >
            <Trash2 size={19} color="#FF453A" strokeWidth={2} style={styles.groupedItemIcon} />
            <View style={styles.groupedItemTextCol}>
              <Text style={[styles.groupedItemTitle, { color: '#FF453A' }]}>Delete Account</Text>
              <Text style={styles.groupedItemSubtitle}>Permanently erase your account & data</Text>
            </View>
            <ChevronRight size={17} color="rgba(255, 69, 58, 0.5)" />
          </TouchableOpacity>
        </View>

        {/* Bottom Action: Log Out Solid Button */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={() => {
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            } catch {}
            handleSignOut();
          }}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Log out of GymFlow"
          testID="profile-logout-button"
        >
          <LogOut size={18} color="#FFFFFF" strokeWidth={2.2} style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        {/* Version Footer (Logo and brand text removed per design spec) */}
        <View style={styles.brandFooter}>
          <Text style={styles.brandFooterText}>v0.1.0 • Built for Peak Performance</Text>
        </View>
      </ScrollView>

      {/* ===================== MODALS ===================== */}

      {/* Profile Photo Choice Modal: Upload or Default */}
      <Modal
        visible={isPhotoOptionsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsPhotoOptionsOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsPhotoOptionsOpen(false)}
          />
          <View style={[styles.modalContent, { paddingBottom: Math.max(insets.bottom, 24) + 18 }]}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Profile Photo</Text>
              <TouchableOpacity
                onPress={() => setIsPhotoOptionsOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Close profile photo menu"
              >
                <X size={20} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.photoOptionCard}
              onPress={() => {
                void handlePickPhoto();
              }}
              activeOpacity={0.78}
              accessibilityRole="button"
              accessibilityLabel="Upload profile photo"
            >
              <ImageIcon size={20} color="#FFFFFF" strokeWidth={2} />
              <View style={styles.photoOptionTextCol}>
                <Text style={styles.photoOptionTitle}>Upload</Text>
                <Text style={styles.photoOptionSubtitle}>Choose a photo from your gallery</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.photoOptionCard, { marginBottom: 4 }]}
              onPress={() => {
                void handleRestoreDefaultPhoto();
              }}
              activeOpacity={0.78}
              accessibilityRole="button"
              accessibilityLabel="Restore default email profile photo"
            >
              <RotateCcw size={20} color="#FFFFFF" strokeWidth={2} />
              <View style={styles.photoOptionTextCol}>
                <Text style={styles.photoOptionTitle}>Default</Text>
                <Text style={styles.photoOptionSubtitle}>Restore your original email profile</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Workout Preferences Modal */}
      <Modal
        visible={isWorkoutPrefOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsWorkoutPrefOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsWorkoutPrefOpen(false)}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Workout Preferences</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsWorkoutPrefOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
              >
                <X size={16} color="rgba(255, 255, 255, 0.7)" />
              </TouchableOpacity>
            </View>

            {/* Weekly Goal */}
            <Text style={styles.fieldLabel}>Weekly Workout Goal</Text>
            <View style={styles.goalPillsRow}>
              {[2, 3, 4, 5, 6, 7].map((goal) => {
                const isSelected = (preferences?.weekly_workout_goal ?? 5) === goal;
                return (
                  <TouchableOpacity
                    key={goal}
                    style={[styles.goalPill, isSelected && styles.goalPillActive]}
                    onPress={() => handleUpdateGoal(goal)}
                  >
                    <Text style={[styles.goalPillText, isSelected && styles.goalPillTextActive]}>
                      {goal}x
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Intensity */}
            <Text style={styles.fieldLabel}>Target Intensity</Text>
            <View style={styles.goalPillsRow}>
              {(['light', 'moderate', 'high'] as const).map((lvl) => {
                const isSelected = (preferences?.intensity ?? 'moderate') === lvl;
                return (
                  <TouchableOpacity
                    key={lvl}
                    style={[styles.goalPill, isSelected && styles.goalPillActive]}
                    onPress={() => handleUpdateIntensity(lvl)}
                  >
                    <Text style={[styles.goalPillText, isSelected && styles.goalPillTextActive]}>
                      {lvl.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Preferred Muscle Focus */}
            <Text style={styles.fieldLabel}>Primary Focus</Text>
            <View style={styles.goalPillsRow}>
              {['full-body', 'chest', 'back', 'leg', 'arm'].map((cat) => {
                const isSelected = (preferences?.workout_type ?? 'full-body') === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.goalPill, isSelected && styles.goalPillActive]}
                    onPress={() => handleUpdateWorkoutType(cat)}
                  >
                    <Text style={[styles.goalPillText, isSelected && styles.goalPillTextActive]}>
                      {cat === 'full-body' ? 'ALL' : cat.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Live save feedback */}
            {isSavingPref ? (
              <View style={styles.savedFeedback}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.savedText}>Saving preferences…</Text>
              </View>
            ) : prefSaved ? (
              <View style={styles.savedFeedback}>
                <Check size={14} color={colors.success} />
                <Text style={styles.savedText}>Preferences saved</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.modalPrimaryBtn, { marginTop: 20 }]}
              onPress={() => setIsWorkoutPrefOpen(false)}
            >
              <Text style={styles.modalPrimaryBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Membership Details Modal */}
      <Modal
        visible={isMembershipOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsMembershipOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsMembershipOpen(false)}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Membership Status</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsMembershipOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
              >
                <X size={16} color="rgba(255, 255, 255, 0.7)" />
              </TouchableOpacity>
            </View>

            <View style={styles.membershipDetailsCard}>
              <View style={styles.membershipRow}>
                <Text style={styles.membershipLabel}>PLAN TIER</Text>
                <Text style={styles.membershipValue}>{membershipTier}</Text>
              </View>
              <View style={styles.membershipRow}>
                <Text style={styles.membershipLabel}>STATUS</Text>
                <View style={styles.statusIndicator}>
                  <View style={styles.activeDot} />
                  <Text style={styles.statusText}>{membershipStatus}</Text>
                </View>
              </View>
              <View style={styles.membershipRow}>
                <Text style={styles.membershipLabel}>RENEWAL DATE</Text>
                <Text style={styles.membershipValue}>{renewalDate}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.modalPrimaryBtn, { marginTop: 20 }]}
              onPress={() => setIsMembershipOpen(false)}
            >
              <Text style={styles.modalPrimaryBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Minimal Full-Screen Blurred Sound Volume Overlay */}
      <Modal
        visible={isSoundOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsSoundOpen(false)}
      >
        <View style={styles.sloshBlurBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsSoundOpen(false)}
          />

          {/* Only the main floating liquid volume gauge */}
          <View style={styles.sloshOverlayGaugeWrap}>
            <SloshGauge
              value={Math.round(draftSoundVolume * 100)}
              onChange={(pct) => {
                setDraftSoundVolume(Math.max(0, Math.min(1, pct / 100)));
              }}
              onChangeEnd={(pct) => {
                const next = Math.max(0, Math.min(1, pct / 100));
                setDraftSoundVolume(next);
                if (next > 0) {
                  previewClickSound(next);
                }
              }}
              interactive
              showValue
              liquidColor="#566d89"
              glassColor="#1d1d20"
              width={184}
              height={320}
              radius={36}
              ticks={5}
              viscosity={0.35}
              tilt={0.3}
              splash={0.2}
              unit="%"
              ariaLabel="Button sound effect volume"
            />
          </View>

          {/* Single Apply button cleanly anchored at bottom */}
          <View
            style={[
              styles.sloshApplyFooter,
              { paddingBottom: Math.max(insets.bottom, 24) + 20 },
            ]}
          >
            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={() => {
                setSoundVolumeState(draftSoundVolume);
                void setSoundVolume(draftSoundVolume);
                if (draftSoundVolume > 0) {
                  previewClickSound(draftSoundVolume);
                }
                setIsSoundOpen(false);
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Apply volume"
            >
              <Text style={styles.modalPrimaryBtnText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Comprehensive Privacy Policy & Terms Modal */}
      <Modal
        visible={isHelpOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsHelpOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsHelpOpen(false)}
          />
          <View
            style={[
              styles.modalContent,
              { maxHeight: '84%', paddingBottom: Math.max(insets.bottom, 24) + 26 },
            ]}
          >
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Privacy Policy & Terms</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsHelpOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
              >
                <X size={16} color="rgba(255, 255, 255, 0.7)" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 420 }}
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              <Text style={styles.legalSectionHeading}>1. Information We Collect</Text>
              <Text style={styles.legalBody}>
                GymFlow collects only the information necessary to personalize your athletic experience, including your account name, email address, profile photo (when signing in with Google), body metrics (gender, birthdate, height, weight, and fitness goals), custom workout routines, nutrition and water intake logs, and daily streak activity.
              </Text>

              <Text style={styles.legalSectionHeading}>2. How We Use Your Data</Text>
              <Text style={styles.legalBody}>
                Your biometrics are used solely to calculate basal metabolic rate (BMR), daily calorie and macronutrient targets (Mifflin-St Jeor equation), BMI indicators, hydration goals, and tailored AI Coach guidance. We never sell, rent, or trade your personal or health data to advertisers or data brokers.
              </Text>

              <Text style={styles.legalSectionHeading}>3. Offline-First Storage & Security</Text>
              <Text style={styles.legalBody}>
                GymFlow is engineered as an offline-first companion. Your workouts, meals, streaks, and preferences are stored locally on your device using SQLite, while authentication tokens and profile snapshots are protected using hardware-backed SecureStore encryption. Network synchronization uses scoped bearer tokens over HTTPS.
              </Text>

              <Text style={styles.legalSectionHeading}>4. Camera, Barcode & AI Processing</Text>
              <Text style={styles.legalBody}>
                Camera access is requested strictly when you choose to scan food barcodes or capture meals. Scanned food barcodes are queried against the open-source Open Food Facts database to retrieve nutrition labels. Messages sent to GymFlow AI Coach are processed only to generate your coaching response and are stored privately in your local chat history.
              </Text>

              <Text style={styles.legalSectionHeading}>5. Your Privacy Rights & Data Control</Text>
              <Text style={styles.legalBody}>
                You retain full ownership of your data. You can update your weight, height, and calorie calibration at any time, delete individual AI Coach conversations, archive or remove custom workouts, or sign out to clear active session tokens from your device. You can permanently delete your account and all associated data anytime in Settings → Delete Account, or request deletion online via our website&apos;s Delete Account page (or by emailing support@gymflow.com).
              </Text>

              <Text style={styles.legalSectionHeading}>6. Health & Training Disclaimer</Text>
              <Text style={styles.legalBody}>
                GymFlow provides fitness, exercise, and nutritional estimates for informational and educational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified physician or healthcare provider before starting any intense training program or significant dietary change.
              </Text>

              <Text style={styles.legalSectionHeading}>7. Terms of Use & Updates</Text>
              <Text style={styles.legalBody}>
                By using GymFlow, you agree to use the platform responsibly and acknowledge that you assume all risks associated with physical exercise. We may update this Privacy Policy and Terms periodically to reflect new features or legal requirements. Last updated: December 2026.
              </Text>
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalPrimaryBtn, { marginTop: 18 }]}
              onPress={() => setIsHelpOpen(false)}
            >
              <Text style={styles.modalPrimaryBtnText}>I Understand</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Delete Account Confirmation Modal (Google Play Policy) */}
      <Modal
        visible={isDeleteAccountOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!isDeletingAccount) setIsDeleteAccountOpen(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              if (!isDeletingAccount) setIsDeleteAccountOpen(false);
            }}
          />
          <View style={[styles.modalContent, { paddingBottom: Math.max(insets.bottom, 24) + 20 }]}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Delete Account</Text>
              <TouchableOpacity
                onPress={() => {
                  if (!isDeletingAccount) setIsDeleteAccountOpen(false);
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                activeOpacity={0.7}
                disabled={isDeletingAccount}
                accessibilityRole="button"
                accessibilityLabel="Close delete account modal"
              >
                <X size={20} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            <View style={styles.logoutAlertCard}>
              <View style={styles.logoutAlertTextCol}>
                <Text style={styles.logoutAlertTitle}>This action is permanent</Text>
                <Text style={styles.logoutAlertSubtitle}>
                  Your profile, custom workouts, meal &amp; water logs, streaks, and progress history will be permanently deleted and cannot be recovered.
                </Text>
              </View>
            </View>

            <View style={styles.modalField}>
              <Text style={styles.fieldLabel}>Type DELETE to confirm</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.inputText}
                  value={deleteConfirmText}
                  onChangeText={setDeleteConfirmText}
                  placeholder="DELETE"
                  placeholderTextColor="rgba(255, 255, 255, 0.3)"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  editable={!isDeletingAccount}
                  testID="delete-account-confirm-input"
                />
              </View>
              {deleteAccountError ? (
                <Text style={[styles.errorText, { marginTop: 6, fontSize: 12 }]}>
                  {deleteAccountError}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              style={[
                styles.modalDestructiveBtn,
                (deleteConfirmText.trim().toUpperCase() !== 'DELETE' || isDeletingAccount) && {
                  opacity: 0.45,
                },
              ]}
              onPress={() => {
                void handleConfirmDeleteAccount();
              }}
              disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || isDeletingAccount}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Permanently delete account"
              testID="confirm-delete-account-button"
            >
              {isDeletingAccount ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Trash2 size={16} color="#FFFFFF" strokeWidth={2.2} style={{ marginRight: 8 }} />
                  <Text style={styles.modalDestructiveBtnText}>Delete Permanently</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Sign Out Confirmation Modal */}
      <Modal
        visible={isLogoutOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!isLoggingOut) setIsLogoutOpen(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              if (!isLoggingOut) setIsLogoutOpen(false);
            }}
          />
          <View style={[styles.modalContent, { paddingBottom: Math.max(insets.bottom, 24) + 20 }]}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sign Out</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => {
                  if (!isLoggingOut) setIsLogoutOpen(false);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
                disabled={isLoggingOut}
                accessibilityRole="button"
                accessibilityLabel="Close sign out modal"
              >
                <X size={16} color="rgba(255, 255, 255, 0.7)" />
              </TouchableOpacity>
            </View>

            {/* Logout Alert Card */}
            <View style={styles.logoutAlertCard}>
              <View style={styles.logoutIconBadge}>
                <LogOut size={22} color="#FF453A" strokeWidth={2.2} />
              </View>
              <View style={styles.logoutAlertTextCol}>
                <Text style={styles.logoutAlertTitle}>Sign out of your account?</Text>
                <Text style={styles.logoutAlertSubtitle}>
                  You will need to sign back in with your credentials to access your workouts, streaks, and health logs.
                </Text>
              </View>
            </View>

            {/* Destructive Confirm Button */}
            <TouchableOpacity
              style={[styles.modalDestructiveBtn, isLoggingOut && { opacity: 0.8 }]}
              onPress={handleConfirmLogout}
              disabled={isLoggingOut}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Confirm sign out"
              testID="confirm-logout-button"
            >
              {isLoggingOut ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <LogOut size={16} color="#FFFFFF" strokeWidth={2.2} style={{ marginRight: 8 }} />
                  <Text style={styles.modalDestructiveBtnText}>Sign Out</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Secondary Cancel Button */}
            <TouchableOpacity
              style={styles.modalSecondaryBtn}
              onPress={() => setIsLogoutOpen(false)}
              disabled={isLoggingOut}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Cancel sign out"
              testID="cancel-logout-button"
            >
              <Text style={styles.modalSecondaryBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Full-Screen Blurred Profile Updated Check Animation (Center, Green, ~2s) */}
      <Modal
        visible={showPhotoSavedCheck}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => {}}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.avatarCheckOverlay,
            {
              opacity: photoRingOpacity,
            },
          ]}
        >
          <Animated.View
            style={[
              styles.avatarCheckContent,
              {
                transform: [{ scale: photoRingScale }],
              },
            ]}
          >
            <View style={styles.avatarCheckBorderRing}>
              <Animated.View
                style={{
                  transform: [{ scale: photoCheckScale }],
                }}
              >
                <Check size={48} color="#4ADE80" strokeWidth={3.2} />
              </Animated.View>
            </View>
            <Text style={styles.avatarCheckText}>Successfully changed</Text>
          </Animated.View>
        </Animated.View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    position: 'relative',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 2,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(25px) saturate(180%)',
      WebkitBackdropFilter: 'blur(25px) saturate(180%)',
      transition: 'all 0.2s cubic-bezier(0.25, 1, 0.5, 1)',
    } as any : {}),
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#FFFFFF',
    fontFamily: Platform.OS === 'web'
      ? "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"
      : 'Manrope-Regular',
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 110,
  },

  // Upper Profile Section (Centered Apple ID Layout)
  profileHeaderSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    paddingBottom: 18,
  },
  profileAvatarWrapper: {
    position: 'relative',
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 4,
  },
  profileAvatarImage: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: '#1E293B',
  },
  profileAvatarInitials: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarInitialsText: {
    color: '#FFFFFF',
    fontSize: 30,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
    letterSpacing: 1,
  },
  profileNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  profileNameText: {
    fontFamily: typography.fonts.headingBold,
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.35,
  },
  profileEmailText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.55)',
    marginTop: 3,
    fontWeight: '400',
    letterSpacing: -0.15,
  },

  // Section Headers
  sectionHeader: {
    fontSize: 12,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.45)',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginLeft: 16,
    marginBottom: 8,
    marginTop: 20,
  },

  // Grouped Inset Cards (Apple HIG Material)
  groupedCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 2,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(25px) saturate(180%)',
      WebkitBackdropFilter: 'blur(25px) saturate(180%)',
    } as any : {}),
  },
  groupedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    minHeight: 52,
  },
  groupedItemIcon: {
    marginRight: 14,
  },
  groupedItemTextCol: {
    flex: 1,
  },
  groupedItemTitle: {
    fontSize: 16,
    fontFamily: typography.fonts.headingMedium,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  groupedItemSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.48)',
    marginTop: 2,
    letterSpacing: -0.1,
  },
  groupedDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    marginLeft: 50,
  },

  // Bottom Log Out Button
  logoutButton: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#FF453A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    marginBottom: 10,
    shadowColor: '#FF453A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  logoutText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
  },

  // Brand Footer
  brandFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  brandFooterLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  brandFooterText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.40)',
    letterSpacing: 0.3,
  },

  // Apple Sheet Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(22, 22, 28, 0.88)' : 'rgba(24, 24, 30, 0.96)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    padding: 20,
    maxHeight: '85%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 12,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(30px) saturate(190%)',
      WebkitBackdropFilter: 'blur(30px) saturate(190%)',
    } as any : {}),
  },
  modalDragHandle: {
    width: 36,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: typography.fonts.headingBold,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  heroAvatarWrapper: {
    position: 'relative',
    marginRight: 4,
  },
  heroAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  heroAvatarImage: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  changePhotoText: {
    fontSize: typography.sizes.xs,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  modalField: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.60)',
    marginBottom: 6,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  inputText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
  },
  errorText: {
    color: '#FF453A',
    fontSize: 11,
    marginTop: 3,
  },
  modalPrimaryBtn: {
    backgroundColor: '#FFFFFF',
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  modalPrimaryBtnText: {
    color: '#000000',
    fontSize: 15,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
  },

  // Goal & Intensity Pills
  goalPillsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 6,
  },
  goalPill: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 10,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  goalPillText: {
    fontSize: typography.sizes.xs,
    color: 'rgba(255, 255, 255, 0.65)',
    fontWeight: '500',
  },
  goalPillTextActive: {
    color: '#000000',
    fontWeight: '700',
  },
  savedFeedback: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    gap: 6,
  },
  savedText: {
    color: '#FFFFFF',
    fontSize: 12,
  },

  // Membership modal card
  membershipDetailsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    gap: 12,
  },
  membershipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  membershipLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.45)',
    fontWeight: '600',
  },
  membershipValue: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(48, 209, 88, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(48, 209, 88, 0.3)',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#30D158',
    marginRight: 5,
  },
  statusText: {
    fontSize: 10,
    color: '#30D158',
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  // Legal
  legalSectionHeading: {
    fontSize: 13.5,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 14,
    marginBottom: 4,
    letterSpacing: -0.15,
  },
  legalBody: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.72)',
    lineHeight: 20,
    marginBottom: 6,
  },
  licenseBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  licenseText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.50)',
    lineHeight: 16,
  },

  // Sign Out Modal styles
  logoutAlertCard: {
    backgroundColor: 'rgba(255, 69, 58, 0.08)',
    borderRadius: 16,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 69, 58, 0.22)',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    marginBottom: 20,
  },
  logoutIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 69, 58, 0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 69, 58, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  logoutAlertTextCol: {
    flex: 1,
  },
  logoutAlertTitle: {
    fontSize: 15,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  logoutAlertSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.65)',
    lineHeight: 18,
    letterSpacing: -0.1,
  },
  modalDestructiveBtn: {
    backgroundColor: '#FF453A',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF453A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
    marginBottom: 10,
    ...(Platform.OS === 'web' ? {
      cursor: 'pointer',
    } as any : {}),
  },
  modalDestructiveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
  },
  modalSecondaryBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    ...(Platform.OS === 'web' ? {
      cursor: 'pointer',
    } as any : {}),
  },
  modalSecondaryBtnText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 15,
    fontFamily: typography.fonts.headingMedium,
    fontWeight: '600',
  },
  // Sound Settings styles
  soundValueText: {
    fontSize: 14,
    fontFamily: typography.fonts.headingMedium,
    color: 'rgba(255, 255, 255, 0.5)',
    marginRight: 8,
  },
  sloshBlurBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(28px)',
          WebkitBackdropFilter: 'blur(28px)',
        } as any)
      : {}),
  },
  sloshOverlayGaugeWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sloshApplyFooter: {
    width: '100%',
    maxWidth: 360,
  },
  // Profile picture updated animation overlay (full-screen light blur + centered green border-only circle + popping check)
  avatarCheckOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
        } as any)
      : {}),
  },
  avatarCheckContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCheckBorderRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3.5,
    borderColor: '#4ADE80',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCheckText: {
    marginTop: 14,
    fontSize: 16,
    fontFamily: typography.fonts.headingBold,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  photoOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  photoOptionTextCol: {
    flex: 1,
  },
  photoOptionTitle: {
    fontSize: 16,
    fontFamily: typography.fonts.headingBold,
    color: '#FFFFFF',
    letterSpacing: -0.25,
  },
  photoOptionSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.55)',
    marginTop: 2,
  },
  soundPercentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
  },
  soundIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundModalSubtitle: {
    fontSize: 14,
    fontFamily: typography.fonts.headingBold,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  soundModalHint: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    lineHeight: 16,
  },
  soundBigPercent: {
    fontSize: 18,
    fontFamily: typography.fonts.headingBold,
    color: '#FFFFFF',
    minWidth: 48,
    textAlign: 'right',
  },
  soundSliderControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  soundStepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundSliderHitArea: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
    position: 'relative',
  },
  soundSliderTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    overflow: 'hidden',
  },
  soundSliderFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  soundSliderThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    marginLeft: -11,
    top: 7,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
  },
});
