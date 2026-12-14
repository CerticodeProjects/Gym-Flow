import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { SECURE_STORE_TOKEN_KEY, SECURE_STORE_USER_ID_KEY } from '../store/authStore';

export const SECURE_STORE_LAST_EMAIL_KEY = 'gymflow_last_email';
export const SECURE_STORE_LAST_NAME_KEY = 'gymflow_last_name';

export interface BiometricCapability {
  isAvailable: boolean;
  biometryType: 'Face ID' | 'Touch ID' | 'Biometrics';
  hasSavedCredentials: boolean;
  savedEmail?: string;
  savedName?: string;
}

/**
 * Checks device hardware support, user enrollment, and presence of saved token.
 */
export async function checkBiometricCapability(): Promise<BiometricCapability> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    const token = await SecureStore.getItemAsync(SECURE_STORE_TOKEN_KEY);
    const savedEmail = (await SecureStore.getItemAsync(SECURE_STORE_LAST_EMAIL_KEY)) || undefined;
    const savedName = (await SecureStore.getItemAsync(SECURE_STORE_LAST_NAME_KEY)) || undefined;

    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    let biometryType: 'Face ID' | 'Touch ID' | 'Biometrics' = 'Biometrics';

    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      biometryType = 'Face ID';
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      biometryType = 'Touch ID';
    }

    return {
      isAvailable: hasHardware && isEnrolled,
      biometryType,
      hasSavedCredentials: !!token,
      savedEmail,
      savedName,
    };
  } catch {
    return {
      isAvailable: false,
      biometryType: 'Biometrics',
      hasSavedCredentials: false,
    };
  }
}

/**
 * Prompts user for native biometric authentication (Face ID / Touch ID).
 */
export async function authenticateWithBiometrics(promptMessage: string = 'Unlock GymFlow'): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      fallbackLabel: 'Use Password',
      disableDeviceFallback: false,
      cancelLabel: 'Cancel',
    });
    return result.success;
  } catch {
    return false;
  }
}

/**
 * Saves last logged-in email and name for smooth biometric greeting.
 */
export async function saveLastKnownUser(email: string, name?: string): Promise<void> {
  try {
    if (email) {
      await SecureStore.setItemAsync(SECURE_STORE_LAST_EMAIL_KEY, email);
    }
    if (name) {
      await SecureStore.setItemAsync(SECURE_STORE_LAST_NAME_KEY, name);
    }
  } catch {
    // Ignore in non-supported environments
  }
}
