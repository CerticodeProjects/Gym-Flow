// =============================================================
// userAuth.ts — Website Public User Authentication Service
// Real Google OAuth 2.0 & Google Identity Services (GIS)
// Zero mock data: Authenticates directly with real Google accounts.
// =============================================================

import { apiUrl } from './apiConfig';

export interface GoogleUser {
  id: string;
  name: string;
  email: string;
  handle: string;
  avatarText: string;
  avatarBg: string;
  avatarUrl?: string;
  role?: string;
  accessToken?: string;
}

const STORAGE_KEY = 'gymflow_web_google_user';

export const GOOGLE_CLIENT_ID =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID) ||
  '169743966623-vgg6dq8bv0on98odos7f48f287heehq8.apps.googleusercontent.com';

declare global {
  interface Window {
    google?: any;
    gapi?: any;
  }
}

// Ensure Google Identity Services script is loaded in browser
export const loadGoogleIdentityScript = (): Promise<void> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve();
    if (window.google?.accounts?.oauth2 || window.google?.accounts?.id) {
      return resolve();
    }
    const existingScript = document.getElementById('google-gsi-client');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve());
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
};

class UserAuthService {
  private isInitialized = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.init();
    }
  }

  public init() {
    if (typeof window === 'undefined' || this.isInitialized) return;
    this.isInitialized = true;

    // 1. Purge any legacy mock user data from previous tests
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.id === 'usr-g-demo' || parsed?.email === 'christian.vance@gmail.com') {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch {}

    // 2. Check if page loaded with OAuth access_token in the URL hash (from popup or redirect flow)
    this.handleOAuthRedirectCallback();
  }

  private async handleOAuthRedirectCallback() {
    if (typeof window === 'undefined') return;
    try {
      const hash = window.location.hash;
      if (!hash || (!hash.includes('access_token=') && !hash.includes('id_token='))) {
        return;
      }

      const params = new URLSearchParams(hash.replace(/^#/, ''));
      const accessToken = params.get('access_token');

      if (accessToken) {
        const userInfo = await this.fetchGoogleUserInfo(accessToken);
        if (userInfo && userInfo.email) {
          this.saveGoogleProfile(userInfo, accessToken);

          // Clean URL hash so the token is not exposed in browser address bar
          const cleanUrl = window.location.pathname + window.location.search;
          window.history.replaceState(null, '', cleanUrl);
        }
      }
    } catch (e) {
      console.error('Failed to parse OAuth redirect hash:', e);
    }
  }

  public getUser(): GoogleUser | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.email && parsed.id !== 'usr-g-demo') {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to parse user session', e);
    }
    return null;
  }

  public isAuthenticated(): boolean {
    return this.getUser() !== null;
  }

  public async fetchGoogleUserInfo(accessToken: string): Promise<any> {
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      console.error('Failed to fetch userinfo from Google API:', err);
    }
    return null;
  }

  public saveGoogleProfile(googleData: any, accessToken?: string): GoogleUser {
    const name = googleData.name || googleData.email.split('@')[0];
    const email = googleData.email;
    const givenName = googleData.given_name || name.split(' ')[0];
    const cleanHandle = `@${givenName.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`;

    const initials = name
      .split(' ')
      .map((n: string) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'GF';

    const user: GoogleUser = {
      id: googleData.sub || `usr-g-${Date.now()}`,
      name,
      email,
      handle: cleanHandle,
      avatarText: initials,
      avatarBg: 'linear-gradient(135deg, #4285F4, #34A853)',
      avatarUrl: googleData.picture,
      role: 'Verified Athlete',
      accessToken,
    };

    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      window.dispatchEvent(new CustomEvent('gymflow:user-auth-updated', { detail: { user } }));
    }

    // Optional: Synchronize with GymFlow backend if running
    this.syncWithBackend(user, accessToken);

    return user;
  }

  private async syncWithBackend(user: GoogleUser, accessToken?: string) {
    try {
      const res = await fetch(apiUrl('/auth/google'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          google_id: user.id,
          email: user.email,
          name: user.name,
          photo_url: user.avatarUrl,
          access_token: accessToken,
        }),
      });
      if (!res.ok) {
        console.warn(`[GymFlow] Google backend sync returned HTTP ${res.status}.`);
      }
    } catch (err) {
      // Backend sync is non-blocking for frontend session
      console.warn('[GymFlow] Failed to sync Google account with backend:', err);
    }
  }

  /**
   * Primary entry point: Proceeds directly to real Google Account Login.
   * Uses Google Identity Services (GSI) Token Client popup with standard OAuth fallback.
   */
  public async signInWithGoogle(): Promise<GoogleUser> {
    if (typeof window === 'undefined') {
      throw new Error('Google Sign-In is only available in browser');
    }

    await loadGoogleIdentityScript();

    return new Promise((resolve, reject) => {
      let settled = false;
      const doneResolve = (user: GoogleUser) => {
        if (settled) return;
        settled = true;
        resolve(user);
      };
      const doneReject = (err: Error) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      const startPopupOAuthFallback = () => {
        try {
          const redirectUri = window.location.origin;
          const oauthUrl =
            `https://accounts.google.com/o/oauth2/v2/auth?` +
            `client_id=${encodeURIComponent(GOOGLE_CLIENT_ID)}&` +
            `redirect_uri=${encodeURIComponent(redirectUri)}&` +
            `response_type=token&` +
            `scope=openid%20email%20profile&` +
            `prompt=select_account`;

          const width = 500;
          const height = 620;
          const left = window.screenX + (window.outerWidth - width) / 2;
          const top = window.screenY + (window.outerHeight - height) / 2;

          const popup = window.open(
            oauthUrl,
            'GymFlowGoogleLogin',
            `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no`
          );

          if (!popup || popup.closed) {
            return doneReject(
              new Error('Google Sign-In popup was blocked. Please allow popups for this site and try again.')
            );
          }

          // Poll popup for completion
          const timer = setInterval(async () => {
            try {
              if (!popup || popup.closed) {
                clearInterval(timer);
                clearTimeout(timeoutId);
                return doneReject(new Error('Google Sign-In popup was closed before completing.'));
              }

              if (popup.location.href.startsWith(redirectUri)) {
                const hash = popup.location.hash;
                const search = popup.location.search;
                popup.close();
                clearInterval(timer);
                clearTimeout(timeoutId);

                if (hash && hash.includes('access_token=')) {
                  const params = new URLSearchParams(hash.replace(/^#/, ''));
                  const token = params.get('access_token');
                  if (token) {
                    const profile = await this.fetchGoogleUserInfo(token);
                    if (profile && profile.email) {
                      const loggedUser = this.saveGoogleProfile(profile, token);
                      return doneResolve(loggedUser);
                    }
                  }
                }

                const errorParams = new URLSearchParams((hash || search).replace(/^[#?]/, ''));
                const oauthError = errorParams.get('error_description') || errorParams.get('error');
                return doneReject(new Error(oauthError || 'No access token returned from Google.'));
              }
            } catch {
              // Cross-origin restriction while popup is on accounts.google.com (expected)
            }
          }, 400);

          // Timeout after 3 minutes
          const timeoutId = setTimeout(() => {
            clearInterval(timer);
            try {
              if (popup && !popup.closed) popup.close();
            } catch {
              // ignore
            }
            doneReject(new Error('Google Sign-In timed out. Please try again.'));
          }, 180000);
        } catch (err: any) {
          doneReject(new Error(err?.message || 'Unable to open Google Sign-In popup.'));
        }
      };

      // Method A: Google Identity Services (GIS) Token Client (Fastest, official popup)
      if (window.google?.accounts?.oauth2) {
        try {
          const client = window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: 'email profile openid',
            callback: async (tokenResponse: any) => {
              if (tokenResponse?.error) {
                console.error('Google Sign-In token error:', tokenResponse);
                return doneReject(
                  new Error(tokenResponse.error_description || tokenResponse.error || 'Google Sign-In failed.')
                );
              }

              if (tokenResponse?.access_token) {
                try {
                  const profile = await this.fetchGoogleUserInfo(tokenResponse.access_token);
                  if (profile && profile.email) {
                    const loggedUser = this.saveGoogleProfile(profile, tokenResponse.access_token);
                    return doneResolve(loggedUser);
                  }
                  return doneReject(new Error('Failed to retrieve Google profile information.'));
                } catch (err: any) {
                  return doneReject(new Error(err?.message || 'Failed to retrieve Google profile information.'));
                }
              }

              return doneReject(new Error('Google Sign-In did not return an access token.'));
            },
            error_callback: (err: any) => {
              console.warn('Google GSI error callback:', err);
              if (err?.type === 'popup_failed_to_open') {
                startPopupOAuthFallback();
                return;
              }
              if (err?.type === 'popup_closed') {
                return doneReject(
                  new Error(
                    `Google Sign-In window closed. If you saw "Error 400: origin_mismatch", register ${window.location.origin} in Google Cloud Console or set VITE_GOOGLE_CLIENT_ID.`
                  )
                );
              }
              return doneReject(
                new Error(
                  err?.message ||
                    `Google Sign-In failed (${err?.type || 'oauth_error'}). Ensure ${window.location.origin} is an Authorized JavaScript origin.`
                )
              );
            },
          });

          client.requestAccessToken({ prompt: 'select_account' });
          return;
        } catch (e) {
          console.warn('Google GIS initTokenClient failed, using OAuth popup fallback', e);
        }
      }

      // Method B: Direct Google OAuth 2.0 Popup
      startPopupOAuthFallback();
    });
  }

  /**
   * Direct browser redirection to Google Login if popups are completely disallowed
   */
  public launchOAuthDirectRedirect() {
    if (typeof window === 'undefined') return;
    const redirectUri = window.location.origin;
    const oauthUrl =
      `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(GOOGLE_CLIENT_ID)}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=token&` +
      `scope=openid%20email%20profile&` +
      `prompt=select_account`;
    window.location.href = oauthUrl;
  }

  public logout(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('gymflow:user-auth-updated', { detail: { user: null } }));
    }
  }
}

export const userAuth = new UserAuthService();
export default userAuth;
