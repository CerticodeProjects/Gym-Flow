import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { useDevMockStore } from '../store/devMockStore';

const AUTH_TOKEN_KEY = 'gymflow_auth_token';
const CUSTOM_API_URL_KEY = 'gymflow_api_base_url';

/**
 * Resolves the API base URL safely across:
 * - Web localhost (`http://127.0.0.1:8000`)
 * - Android Studio Emulator (`http://10.0.2.2:8000`)
 * - Physical Android / iOS APK (`EXPO_PUBLIC_API_URL` or `app.json` `extra.apiBaseUrl`)
 */
const resolveDefaultBaseUrl = (): string => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://127.0.0.1:8000';
    }
    return `${window.location.protocol}//${hostname}:8000`;
  }

  const envApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envApiUrl) {
    return envApiUrl.replace(/\/+$/, '');
  }

  const configured = (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined)?.trim();

  // Android Emulator maps host loopback to 10.0.2.2 when running against a local dev server
  if (Platform.OS === 'android' && Constants.isDevice === false) {
    return 'http://10.0.2.2:8000';
  }

  return (
    (configured ? configured.replace(/\/+$/, '') : '') ||
    (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000')
  );
};

let activeBaseUrl: string = resolveDefaultBaseUrl();

export function getApiBaseUrl(): string {
  return activeBaseUrl;
}

export async function setApiBaseUrl(url: string | null): Promise<string> {
  const normalized = url?.trim().replace(/\/+$/, '') || '';
  if (normalized) {
    activeBaseUrl = normalized;
    apiClient.defaults.baseURL = normalized;
    try {
      if (Platform.OS !== 'web') {
        await SecureStore.setItemAsync(CUSTOM_API_URL_KEY, normalized);
      } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CUSTOM_API_URL_KEY, normalized);
      }
    } catch {}
  } else {
    activeBaseUrl = resolveDefaultBaseUrl();
    apiClient.defaults.baseURL = activeBaseUrl;
    try {
      if (Platform.OS !== 'web') {
        await SecureStore.deleteItemAsync(CUSTOM_API_URL_KEY);
      } else if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(CUSTOM_API_URL_KEY);
      }
    } catch {}
  }
  return activeBaseUrl;
}

export async function hydrateApiBaseUrl(): Promise<string> {
  try {
    let saved: string | null = null;
    if (Platform.OS !== 'web') {
      saved = await SecureStore.getItemAsync(CUSTOM_API_URL_KEY);
    } else if (typeof localStorage !== 'undefined') {
      saved = localStorage.getItem(CUSTOM_API_URL_KEY);
    }
    if (saved && /^https?:\/\//i.test(saved)) {
      activeBaseUrl = saved.replace(/\/+$/, '');
      apiClient.defaults.baseURL = activeBaseUrl;
    }
  } catch {}
  return activeBaseUrl;
}

/**
 * Centrally configured Axios client pinned to standard Fetch API adapter (Requirement R7).
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: activeBaseUrl,
  adapter: 'fetch',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
  if (token) {
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common['Authorization'];
  }
}

// Request Interceptor
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    try {
      let secureToken: string | null = null;
      try {
        if (Platform.OS !== 'web') {
          secureToken = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
        } else if (typeof localStorage !== 'undefined') {
          secureToken = localStorage.getItem(AUTH_TOKEN_KEY);
        }
      } catch {
        // Safe ignore
      }
      const token = inMemoryToken ?? secureToken;
      if (token) {
        if (typeof (config.headers as any).set === 'function') {
          (config.headers as any).set('Authorization', `Bearer ${token}`);
        } else {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }
    } catch (e) {
      if (__DEV__) {
        console.warn('[ApiClient] token lookup failed:', e);
      }
    }

    // Check DevMockStore for error simulation and latency overrides
    try {
      const devState = useDevMockStore.getState();
      if (devState.forcedError && devState.forcedError !== 'none') {
        config.headers['x-simulate-error'] = devState.forcedError;
        config.headers['x-mock-status'] = devState.forcedError;
      }
      if (devState.latencyMode === 'instant') {
        config.headers['x-mock-delay'] = '0';
      }
    } catch {
      // DevStore not initialized or unavailable
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Response Interceptor
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      console.warn(`[ApiClient 401] ${error.config?.method?.toUpperCase()} ${error.config?.url}`);
    }
    return Promise.reject(error);
  },
);
