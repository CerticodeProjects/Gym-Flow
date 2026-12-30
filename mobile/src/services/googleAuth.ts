import * as WebBrowser from 'expo-web-browser';
import { apiClient } from '../api/client';
import { toFriendlyError } from '../utils/friendlyError';
import type { User } from '../types';

// Ensure any in-progress auth session is completed
WebBrowser.maybeCompleteAuthSession();

export interface GoogleAuthResponsePayload {
  token: string;
  user: User;
}

export interface GoogleBackendAuthResult {
  success: boolean;
  token?: string;
  user?: User;
  error?: string;
}

/**
 * Decode basic profile claims (email, name, picture, sub) from a Google JWT id_token
 * so slow mobile networks never stall Google Sign-In.
 */
export function decodeGoogleIdTokenProfile(idToken?: string | null): {
  id?: string;
  email?: string;
  name?: string;
  picture?: string;
} | null {
  if (!idToken || typeof idToken !== 'string') return null;
  try {
    const parts = idToken.split('.');
    if (parts.length < 2 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const jsonStr =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf8');
    const data = JSON.parse(jsonStr);
    if (!data || typeof data !== 'object') return null;
    return {
      id: data.sub,
      email: data.email,
      name: data.name || data.given_name,
      picture: data.picture,
    };
  } catch {
    return null;
  }
}

/**
 * Exchange Google credentials / profile with GymFlow backend (fast 5s timeout so slow networks never hang)
 */
export async function authenticateWithGoogleBackend(payload: {
  id_token?: string;
  access_token?: string;
  email?: string;
  name?: string;
  photo_url?: string;
  google_id?: string;
}): Promise<GoogleBackendAuthResult> {
  try {
    const res = await apiClient.post<GoogleAuthResponsePayload>(
      '/api/v1/auth/google',
      payload,
      { timeout: 5000 }
    );

    const { token, user } = res.data;
    return {
      success: true,
      token,
      user,
    };
  } catch (err: any) {
    return {
      success: false,
      error: toFriendlyError(
        err,
        'We had trouble connecting right now. Please try again in a moment.'
      ),
    };
  }
}

/**
 * Fetch profile data directly from Google using an access token (bounded timeout so login never hangs)
 */
export async function fetchGoogleUserProfile(accessToken: string): Promise<{
  id?: string;
  email?: string;
  name?: string;
  picture?: string;
} | null> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => {
    try {
      controller?.abort();
    } catch {}
  }, 5500);

  try {
    const response = await fetch('https://www.googleapis.com/userinfo/v2/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
