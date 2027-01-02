/**
 * Auth Store for GymFlow Mobile.
 * Manages token persistence via expo-secure-store and active session state.
 */

import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { setAuthToken } from '../api/client';
import { useWorkoutHistoryStore } from './workoutHistoryStore';
import { useCustomWorkoutsStore } from './customWorkoutsStore';
import { useRecentWorkoutsStore } from './recentWorkoutsStore';
import { getDatabase } from '../db/connection';
import type { User } from '../types';

export const SECURE_STORE_TOKEN_KEY = 'gymflow_auth_token';
export const SECURE_STORE_USER_ID_KEY = 'gymflow_user_id';
export const SECURE_STORE_PROFILE_COMPLETED_KEY = 'gymflow_profile_completed_';
export const SECURE_STORE_FITNESS_GOAL_KEY = 'gymflow_fitness_goal_';
export const SECURE_STORE_USER_PHOTO_KEY = 'gymflow_user_photo_';
export const SECURE_STORE_DEFAULT_PHOTO_KEY = 'gymflow_default_photo_';
export const SECURE_STORE_USER_NAME_KEY = 'gymflow_user_name_';
export const SECURE_STORE_USER_EMAIL_KEY = 'gymflow_user_email_';
export const SECURE_STORE_USER_PROFILE_KEY = 'gymflow_user_profile_';

function isRemotePhotoUrl(url?: string | null): boolean {
  return Boolean(url && /^https?:\/\//i.test(url));
}

async function persistUserProfileSnapshot(user: User): Promise<void> {
  if (!user?.id) return;
  try {
    const snapshot = {
      name: user.name,
      email: user.email,
      photo_url: user.photo_url,
      gender: user.gender,
      birthdate: user.birthdate,
      height_cm: user.height_cm,
      weight_kg: user.weight_kg,
      body_type: user.body_type,
      fitness_level: user.fitness_level,
      fitness_goal: user.fitness_goal,
      training_type: user.training_type,
      days_per_week: user.days_per_week,
      daily_calorie_target: user.daily_calorie_target,
      is_profile_completed: user.is_profile_completed,
    };
    await SecureStore.setItemAsync(
      `${SECURE_STORE_USER_PROFILE_KEY}${user.id}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage error in unsupported environments
  }
}

async function readUserProfileSnapshot(userId: string | number): Promise<Partial<User> | null> {
  try {
    const raw = await SecureStore.getItemAsync(`${SECURE_STORE_USER_PROFILE_KEY}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<User>) : null;
  } catch {
    return null;
  }
}

interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  mustChangePassword: boolean;
  isLoading: boolean;

  setAuth: (token: string, user: User, mustChangePassword?: boolean) => Promise<void>;
  updateUser: (partialUser: Partial<User>) => Promise<void>;
  setMustChangePassword: (mustChange: boolean) => void;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<{ success: boolean; error?: string }>;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  isAuthenticated: false,
  mustChangePassword: false,
  isLoading: true,

  setAuth: async (token: string, user: User, mustChangePassword: boolean = false) => {
    try {
      await SecureStore.setItemAsync(SECURE_STORE_TOKEN_KEY, token);
      await SecureStore.setItemAsync(SECURE_STORE_USER_ID_KEY, String(user.id));
      if (user.photo_url) {
        await SecureStore.setItemAsync(`${SECURE_STORE_USER_PHOTO_KEY}${user.id}`, user.photo_url);
        if (isRemotePhotoUrl(user.photo_url)) {
          await SecureStore.setItemAsync(`${SECURE_STORE_DEFAULT_PHOTO_KEY}${user.id}`, user.photo_url);
        }
      }
      if (user.name) {
        await SecureStore.setItemAsync(`${SECURE_STORE_USER_NAME_KEY}${user.id}`, user.name);
      }
      if (user.email) {
        await SecureStore.setItemAsync(`${SECURE_STORE_USER_EMAIL_KEY}${user.id}`, user.email);
      }
    } catch {
      // In non-supported environments, ignore
    }

    const storedSnapshot = await readUserProfileSnapshot(user.id);

    let isCompleted = user.is_profile_completed ?? storedSnapshot?.is_profile_completed;
    if (isCompleted === undefined) {
      try {
        const stored = await SecureStore.getItemAsync(`${SECURE_STORE_PROFILE_COMPLETED_KEY}${user.id}`);
        if (stored === 'true') {
          isCompleted = true;
        }
      } catch {
        // Ignore
      }
    } else if (isCompleted) {
      try {
        await SecureStore.setItemAsync(`${SECURE_STORE_PROFILE_COMPLETED_KEY}${user.id}`, 'true');
      } catch {
        // Ignore
      }
    }

    let fitnessGoal = user.fitness_goal || storedSnapshot?.fitness_goal;
    if (!fitnessGoal) {
      try {
        const storedGoal = await SecureStore.getItemAsync(`${SECURE_STORE_FITNESS_GOAL_KEY}${user.id}`);
        if (storedGoal) {
          fitnessGoal = storedGoal;
        }
      } catch {
        // Ignore
      }
    } else {
      try {
        await SecureStore.setItemAsync(`${SECURE_STORE_FITNESS_GOAL_KEY}${user.id}`, fitnessGoal);
      } catch {
        // Ignore
      }
    }

    const resolvedUser: User = {
      ...(storedSnapshot || {}),
      ...user,
      gender: user.gender ?? storedSnapshot?.gender,
      birthdate: user.birthdate ?? storedSnapshot?.birthdate,
      height_cm: user.height_cm ?? storedSnapshot?.height_cm,
      weight_kg: user.weight_kg ?? storedSnapshot?.weight_kg,
      body_type: user.body_type ?? storedSnapshot?.body_type,
      fitness_level: user.fitness_level ?? storedSnapshot?.fitness_level,
      training_type: user.training_type ?? storedSnapshot?.training_type,
      days_per_week: user.days_per_week ?? storedSnapshot?.days_per_week,
      daily_calorie_target: user.daily_calorie_target ?? storedSnapshot?.daily_calorie_target,
      ...(isCompleted !== undefined ? { is_profile_completed: isCompleted } : {}),
      ...(fitnessGoal !== undefined ? { fitness_goal: fitnessGoal } : {}),
    };

    await persistUserProfileSnapshot(resolvedUser);

    const prevUserId = get().user?.id;
    if (prevUserId && prevUserId !== user.id) {
      try {
        useWorkoutHistoryStore.getState().clearHistory();
      } catch {}
      try {
        useCustomWorkoutsStore.getState().clearForLogout();
      } catch {}
      try {
        useRecentWorkoutsStore.getState().clearRecent();
      } catch {}
    }

    if (!resolvedUser.is_profile_completed || (prevUserId && prevUserId !== user.id)) {
      try {
        const db = await getDatabase();
        await db.runAsync(
          `UPDATE Preferences SET daily_nutrition_target_calories = NULL, weight_kg = NULL, fitness_goal = NULL WHERE id = 'default'`
        );
      } catch {}
    }

    setAuthToken(token);
    set({
      token,
      user: resolvedUser,
      isAuthenticated: true,
      mustChangePassword,
      isLoading: false,
    });

    await useCustomWorkoutsStore.getState().hydrateForUser(resolvedUser.id);
    void import('../services/streakService')
      .then((m) => m.recordDailyCheckIn(resolvedUser.id))
      .catch(() => {});
  },

  updateUser: async (partialUser: Partial<User>) => {
    const currentUser = get().user;
    if (!currentUser) return;
    const updatedUser: User = { ...currentUser, ...partialUser };
    if (partialUser.is_profile_completed !== undefined) {
      try {
        await SecureStore.setItemAsync(
          `${SECURE_STORE_PROFILE_COMPLETED_KEY}${currentUser.id}`,
          String(partialUser.is_profile_completed)
        );
      } catch {
        // Ignore
      }
    }
    if (partialUser.fitness_goal) {
      try {
        await SecureStore.setItemAsync(
          `${SECURE_STORE_FITNESS_GOAL_KEY}${currentUser.id}`,
          partialUser.fitness_goal
        );
      } catch {
        // Ignore
      }
    }
    if (partialUser.photo_url === null) {
      try {
        await SecureStore.deleteItemAsync(`${SECURE_STORE_USER_PHOTO_KEY}${currentUser.id}`);
      } catch {
        // Ignore
      }
    } else if (partialUser.photo_url) {
      try {
        await SecureStore.setItemAsync(
          `${SECURE_STORE_USER_PHOTO_KEY}${currentUser.id}`,
          partialUser.photo_url
        );
      } catch {
        // Ignore
      }
    }
    if (partialUser.name) {
      try {
        await SecureStore.setItemAsync(
          `${SECURE_STORE_USER_NAME_KEY}${currentUser.id}`,
          partialUser.name
        );
      } catch {
        // Ignore
      }
    }
    await persistUserProfileSnapshot(updatedUser);
    set({ user: updatedUser });
  },

  setMustChangePassword: (mustChange: boolean) => {
    set({ mustChangePassword: mustChange });
  },

  logout: async () => {
    const currentId = get().user?.id;
    try {
      await SecureStore.deleteItemAsync(SECURE_STORE_TOKEN_KEY);
      await SecureStore.deleteItemAsync(SECURE_STORE_USER_ID_KEY);
      if (currentId) {
        await SecureStore.deleteItemAsync(`${SECURE_STORE_USER_PHOTO_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_DEFAULT_PHOTO_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_USER_NAME_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_USER_EMAIL_KEY}${currentId}`);
      }
    } catch {
      // Ignore
    }
    try {
      useWorkoutHistoryStore.getState().clearHistory();
    } catch {}
    try {
      useCustomWorkoutsStore.getState().clearForLogout();
    } catch {}
    try {
      useRecentWorkoutsStore.getState().clearRecent();
    } catch {}
    try {
      const db = await getDatabase();
      await db.runAsync(
        `UPDATE Preferences SET daily_nutrition_target_calories = NULL, weight_kg = NULL, fitness_goal = NULL WHERE id = 'default'`
      );
    } catch {}
    setAuthToken(null);
    set({
      token: null,
      user: null,
      isAuthenticated: false,
      mustChangePassword: false,
      isLoading: false,
    });
  },

  deleteAccount: async () => {
    const currentId = get().user?.id;
    const currentToken = get().token;

    // Delete server-side account first (skip only for purely local offline fallback sessions)
    if (currentToken && !currentToken.startsWith('google-session-')) {
      try {
        const { apiClient } = await import('../api/client');
        await apiClient.delete('/api/v1/member/profile', { timeout: 10000 });
      } catch (err: any) {
        const status = err?.response?.status;
        // Treat 401/404 as already removed on server; otherwise surface friendly error
        if (status !== 401 && status !== 404) {
          return {
            success: false,
            error:
              'We could not delete your account right now. Please check your internet connection and try again.',
          };
        }
      }
    }

    // Cancel any scheduled local notifications
    try {
      const notif = await import('../services/notificationsService');
      await notif.disableWorkoutReminders();
    } catch {}

    // Wipe all SecureStore keys for this user
    try {
      await SecureStore.deleteItemAsync(SECURE_STORE_TOKEN_KEY);
      await SecureStore.deleteItemAsync(SECURE_STORE_USER_ID_KEY);
      if (currentId !== undefined && currentId !== null) {
        await SecureStore.deleteItemAsync(`${SECURE_STORE_USER_PHOTO_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_DEFAULT_PHOTO_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_USER_NAME_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_USER_EMAIL_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_USER_PROFILE_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_PROFILE_COMPLETED_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`${SECURE_STORE_FITNESS_GOAL_KEY}${currentId}`);
        await SecureStore.deleteItemAsync(`gymflow_reminders_enabled_${currentId}`);
      }
    } catch {}

    // Clear in-memory stores
    try {
      useWorkoutHistoryStore.getState().clearHistory();
    } catch {}
    try {
      useCustomWorkoutsStore.getState().clearForLogout();
    } catch {}
    try {
      useRecentWorkoutsStore.getState().clearRecent();
    } catch {}

    // Wipe local SQLite data strictly for this deleted user (preserves other local accounts)
    try {
      const db = await getDatabase();
      if (currentId !== undefined && currentId !== null) {
        const uid = String(currentId);
        const prefId = `user_${uid}`;
        await db.runAsync('DELETE FROM NutritionEntry WHERE user_id = ?', [uid]).catch(() => {});
        await db.runAsync('DELETE FROM WaterIntakeEntry WHERE user_id = ?', [uid]).catch(() => {});
        await db.runAsync('DELETE FROM ProgressEntry WHERE user_id = ?', [uid]).catch(() => {});
        await db.runAsync('DELETE FROM DailyCheckIn WHERE user_id = ?', [uid]).catch(() => {});
        await db.runAsync('DELETE FROM ChatMessage WHERE user_id = ?', [uid]).catch(() => {});
        await db.runAsync('DELETE FROM CustomWorkout WHERE user_id = ?', [uid]).catch(() => {});
        await db.runAsync('DELETE FROM Preferences WHERE id = ?', [prefId]).catch(() => {});
      }
      await db.runAsync(
        `UPDATE Preferences SET daily_nutrition_target_calories = NULL, weight_kg = NULL, fitness_goal = NULL WHERE id = 'default'`
      );
    } catch {}

    setAuthToken(null);
    set({
      token: null,
      user: null,
      isAuthenticated: false,
      mustChangePassword: false,
      isLoading: false,
    });

    return { success: true };
  },

  checkAuth: async () => {
    try {
      const token = await SecureStore.getItemAsync(SECURE_STORE_TOKEN_KEY);
      const userId = await SecureStore.getItemAsync(SECURE_STORE_USER_ID_KEY);
      if (token) {
        setAuthToken(token);
        let isCompleted = false;
        let fitnessGoal: string | undefined = undefined;
        let storedPhoto: string | null = null;
        let storedName: string | null = null;
        let storedEmail: string | null = null;

        if (userId) {
          try {
            const stored = await SecureStore.getItemAsync(`${SECURE_STORE_PROFILE_COMPLETED_KEY}${userId}`);
            isCompleted = stored === 'true';
          } catch {
            // Ignore
          }
          try {
            const storedGoal = await SecureStore.getItemAsync(`${SECURE_STORE_FITNESS_GOAL_KEY}${userId}`);
            if (storedGoal) fitnessGoal = storedGoal;
          } catch {
            // Ignore
          }
          try {
            storedPhoto = await SecureStore.getItemAsync(`${SECURE_STORE_USER_PHOTO_KEY}${userId}`);
            storedName = await SecureStore.getItemAsync(`${SECURE_STORE_USER_NAME_KEY}${userId}`);
            storedEmail = await SecureStore.getItemAsync(`${SECURE_STORE_USER_EMAIL_KEY}${userId}`);
          } catch {
            // Ignore
          }
        }

        const storedSnapshot = userId ? await readUserProfileSnapshot(userId) : null;
        if (storedSnapshot?.is_profile_completed) {
          isCompleted = true;
        }
        if (!fitnessGoal && storedSnapshot?.fitness_goal) {
          fitnessGoal = storedSnapshot.fitness_goal;
        }

        const currentUser = get().user;
        const initialUser: User = currentUser || (userId ? {
          ...(storedSnapshot || {}),
          id: Number(userId),
          name: storedName || storedSnapshot?.name || 'Member',
          email: storedEmail || storedSnapshot?.email || undefined,
          role: 'member',
          photo_url: storedPhoto || storedSnapshot?.photo_url || undefined,
          is_profile_completed: isCompleted,
          ...(fitnessGoal ? { fitness_goal: fitnessGoal } : {}),
        } : null as any);

        set({
          token,
          user: initialUser,
          isAuthenticated: true,
          isLoading: false,
        });

        if (userId) {
          void useCustomWorkoutsStore.getState().hydrateForUser(userId);
          void import('../services/streakService')
            .then((m) => m.recordDailyCheckIn(userId))
            .catch(() => {});
        }

        // Background sync to fetch fresh profile & Google photo from backend
        // Never overwrite locally saved biometrics or completed state with empty remote values
        try {
          const { apiClient } = await import('../api/client');
          apiClient.get('/api/v1/member/profile', { timeout: 5000 }).then(async (res) => {
            if (res.data) {
              const latest = get().user;
              const remotePhoto = isRemotePhotoUrl(res.data.photo_url) ? res.data.photo_url : null;
              if (remotePhoto && latest?.id) {
                try {
                  await SecureStore.setItemAsync(
                    `${SECURE_STORE_DEFAULT_PHOTO_KEY}${latest.id}`,
                    remotePhoto
                  );
                } catch {}
              }
              // Keep user's locally uploaded custom photo if one is active
              const hasLocalCustomPhoto = Boolean(latest?.photo_url && !isRemotePhotoUrl(latest.photo_url));
              get().updateUser({
                name: res.data.name || latest?.name,
                email: res.data.email || latest?.email,
                photo_url: hasLocalCustomPhoto ? latest?.photo_url : (res.data.photo_url || latest?.photo_url),
                gender: res.data.gender || latest?.gender,
                birthdate: res.data.birthdate || latest?.birthdate,
                weight_kg: res.data.weight_kg ?? latest?.weight_kg,
                height_cm: res.data.height_cm ?? latest?.height_cm,
                is_profile_completed: Boolean(res.data.is_profile_completed || latest?.is_profile_completed),
              });
            }
          }).catch(() => {});
        } catch {}
        return;
      }
    } catch {
      // Ignore
    }
    set({
      token: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },
}));
