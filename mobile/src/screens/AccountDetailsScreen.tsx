import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  User as UserIcon,
  Mail,
  Phone,
  Camera,
  Lock,
} from '../components/icons';
import { BackButton } from '../components/BackButton';
import { colors, typography, borderRadius, spacing } from '../theme';
import { useAuthStore } from '../store/authStore';
import { getSyncRepository } from '../sync/SyncRepository';
import type { MemberProfile } from '../types';

const APPLE_FONT_FAMILY = Platform.select({
  ios: '-apple-system',
  macos: '-apple-system',
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  default: 'System',
});

function getInitials(name?: string | null): string {
  if (!name || !name.trim()) return 'M';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return 'M';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1];
  return ((first[0] ?? '') + (last?.[0] ?? '')).toUpperCase() || 'M';
}

const accountDetailsSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  phone: z
    .string()
    .optional()
    .refine((val) => !val || val.trim().length === 0 || val.trim().length >= 7, {
      message: 'Please enter a valid phone number (at least 7 digits)',
    }),
});

type AccountFormData = z.infer<typeof accountDetailsSchema>;

export const AccountDetailsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { user, token, setAuth, updateUser } = useAuthStore();
  const repo = useMemo(() => getSyncRepository(), []);

  const [memberData, setMemberData] = useState<MemberProfile | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(user?.photo_url || null);
  const [isSaving, setIsSaving] = useState(false);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<AccountFormData>({
    resolver: zodResolver(accountDetailsSchema),
    defaultValues: {
      name: user?.name || '',
      phone: user?.phone || '',
    },
  });

  // Load existing profile details on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const prof = await repo.getProfile();
        if (!active || !prof) return;
        setMemberData(prof);
        reset({
          name: prof.name || user?.name || '',
          phone: prof.phone || user?.phone || '',
        });
        const resolvedPhoto = prof.photo_url || user?.photo_url;
        if (resolvedPhoto) {
          setPhotoUri(resolvedPhoto);
        }
      } catch {
        // Fallback to auth store
      }
    })();
    return () => {
      active = false;
    };
  }, [repo, user?.id]);

  const handlePickPhoto = async () => {
    if (isPickingPhoto) return;
    try {
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}

      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Needed',
          'Camera roll access is required to update your profile photo.'
        );
        return;
      }

      setIsPickingPhoto(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        const localUri = result.assets[0].uri;
        setPhotoUri(localUri);
        try {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
        await repo.updateProfile({ photo_url: localUri });
        await updateUser({ photo_url: localUri });
      }
    } catch {
      // Photo picker error or dismiss
    } finally {
      setIsPickingPhoto(false);
    }
  };

  const onSave = async (data: AccountFormData) => {
    setIsSaving(true);
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    try {
      const trimmedName = data.name.trim();
      const trimmedPhone = data.phone?.trim() ? data.phone.trim() : undefined;

      const updated = await repo.updateProfile({
        name: trimmedName,
        phone: trimmedPhone,
        photo_url: photoUri || undefined,
      });

      setMemberData((prev) => (prev ? { ...prev, ...updated } : updated));

      if (token && user) {
        await setAuth(token, {
          ...user,
          name: updated.name || trimmedName,
          phone: updated.phone || trimmedPhone || user.phone,
          photo_url: updated.photo_url || photoUri || user.photo_url,
        });
      }

      Alert.alert(
        'Account Updated',
        'Your profile details have been updated successfully.',
        [
          {
            text: 'OK',
            onPress: () => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              }
            },
          },
        ]
      );
    } catch {
      Alert.alert('Error', 'Unable to save profile details. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const emailValue = user?.email || memberData?.email || 'member@gymflow.com';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header: Back Button & Title on the Same Row */}
      <View style={styles.headerRow}>
        <BackButton
          style={styles.backButton}
          color="#FFFFFF"
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back to Profile"
          testID="account-details-back-button"
        />
        <Text style={styles.headerTitle}>Account Details</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar & Photo Section */}
          <View style={styles.avatarSection}>
            <TouchableOpacity
              style={styles.avatarWrapper}
              onPress={handlePickPhoto}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Change profile picture"
              testID="account-details-avatar"
            >
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarInitials}>
                  <Text style={styles.avatarInitialsText}>
                    {getInitials(user?.name || memberData?.name)}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.changePhotoBtn}
              onPress={handlePickPhoto}
              activeOpacity={0.7}
              disabled={isPickingPhoto}
              testID="account-details-change-photo-btn"
            >
              <Camera size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.changePhotoText}>
                {isPickingPhoto ? 'Selecting...' : 'Change Photo'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form Fields Card */}
          <View style={styles.formCard}>
            {/* Full Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Full Name</Text>
              <View
                style={[
                  styles.inputBox,
                  errors.name ? styles.inputBoxError : null,
                ]}
              >
                <UserIcon
                  size={17}
                  color="rgba(255, 255, 255, 0.45)"
                  style={styles.inputIcon}
                />
                <Controller
                  control={control}
                  name="name"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={styles.inputText}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="Enter your full name"
                      placeholderTextColor="rgba(255, 255, 255, 0.3)"
                      autoCapitalize="words"
                      autoCorrect={false}
                      returnKeyType="next"
                      testID="account-details-name-input"
                    />
                  )}
                />
              </View>
              {errors.name ? (
                <Text style={styles.errorText}>{errors.name.message}</Text>
              ) : null}
            </View>

            {/* Email Address - Strictly Not Changeable */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelWithLockRow}>
                <Text style={styles.fieldLabel}>Email Address</Text>
                <View style={styles.lockedBadge}>
                  <Lock size={11} color="rgba(255, 255, 255, 0.45)" />
                  <Text style={styles.lockedBadgeText}>Read-Only</Text>
                </View>
              </View>

              <View style={[styles.inputBox, styles.inputBoxDisabled]}>
                <Mail
                  size={17}
                  color="rgba(255, 255, 255, 0.3)"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.inputText, styles.inputTextDisabled]}
                  value={emailValue}
                  editable={false}
                  selectTextOnFocus={false}
                  testID="account-details-email-input"
                />
                <Lock
                  size={15}
                  color="rgba(255, 255, 255, 0.35)"
                  style={styles.lockedRightIcon}
                />
              </View>

              {/* Immutable Explanation Note */}
              <View style={styles.helperRow}>
                <Lock
                  size={12}
                  color="rgba(255, 255, 255, 0.38)"
                  style={{ marginRight: 5, marginTop: 1 }}
                />
                <Text style={styles.helperText}>
                  Email address is permanently linked to your GymFlow account and cannot be modified.
                </Text>
              </View>
            </View>

            {/* Phone Number */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Phone Number</Text>
              <View
                style={[
                  styles.inputBox,
                  errors.phone ? styles.inputBoxError : null,
                ]}
              >
                <Phone
                  size={17}
                  color="rgba(255, 255, 255, 0.45)"
                  style={styles.inputIcon}
                />
                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={styles.inputText}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="Enter phone number"
                      placeholderTextColor="rgba(255, 255, 255, 0.3)"
                      keyboardType="phone-pad"
                      returnKeyType="done"
                      testID="account-details-phone-input"
                    />
                  )}
                />
              </View>
              {errors.phone ? (
                <Text style={styles.errorText}>{errors.phone.message}</Text>
              ) : null}
            </View>
          </View>

          {/* Action: Save Changes Button */}
          <TouchableOpacity
            style={[
              styles.saveButton,
              isSaving && styles.saveButtonDisabled,
            ]}
            onPress={handleSubmit(onSave)}
            disabled={isSaving}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Save Changes"
            testID="account-details-save-button"
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#000000" />
            ) : (
              <Text style={styles.saveButtonText}>Save Changes</Text>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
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
    letterSpacing: -0.3,
    color: '#FFFFFF',
    fontFamily: APPLE_FONT_FAMILY,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },

  // Avatar Section
  avatarSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  avatarWrapper: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    marginBottom: 12,
    overflow: 'hidden',
  },
  avatarImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  avatarInitials: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  avatarInitialsText: {
    color: '#000000',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: APPLE_FONT_FAMILY,
  },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  changePhotoText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '600',
    letterSpacing: -0.1,
    fontFamily: APPLE_FONT_FAMILY,
  },

  // Form Card
  formCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 16,
    marginBottom: 24,
  },
  fieldGroup: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.65)',
    marginBottom: 7,
    fontWeight: '600',
    letterSpacing: -0.1,
    fontFamily: APPLE_FONT_FAMILY,
  },
  labelWithLockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  lockedBadgeText: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.55)',
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  inputBoxDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  inputBoxError: {
    borderColor: '#FF453A',
  },
  inputIcon: {
    marginRight: 10,
  },
  lockedRightIcon: {
    marginLeft: 10,
  },
  inputText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: APPLE_FONT_FAMILY,
  },
  inputTextDisabled: {
    color: 'rgba(255, 255, 255, 0.55)',
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 2,
  },
  helperText: {
    flex: 1,
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: -0.1,
    fontFamily: APPLE_FONT_FAMILY,
  },
  errorText: {
    color: '#FF453A',
    fontSize: 12,
    marginTop: 5,
    paddingHorizontal: 2,
    fontFamily: APPLE_FONT_FAMILY,
  },

  // Save Button
  saveButton: {
    backgroundColor: '#FFFFFF',
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    fontFamily: APPLE_FONT_FAMILY,
  },
});
