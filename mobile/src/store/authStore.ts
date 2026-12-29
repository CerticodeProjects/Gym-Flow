/**
 * Auth Store for GymFlow Mobile.
 * Manages token persistence via expo-secure-store and active session state.
 */

import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { setAuthToken } from '../api/client';
import { useWorkoutHistoryStore } from './workoutHistoryStore';
import { useCustomWorkoutsStore } from './customWorkoutsStore';
import { getDatabase } from '../db/connection';
import type { User } from '../types';

export const SECURE_STORE_TOKEN_KEY = 'gymflow_auth_token';
export const SECURE_STORE_USER_ID_KEY = 'gymflow_user_id';
export const SECURE_STORE_PROFILE_COMPLETED_KEY = 'gymflow_profile_completed_';
export const SECURE_STORE_FITNESS_GOAL_KEY = 'gymflow_fitness_goal_';
export const SECURE_STORE_USER_PHOTO_KEY = 'gymflow_user_photo_';
export const SECURE_STORE_USER_NAME_KEY = 'gymflow_user_name_';
export const SECURE_STORE_USER_EMAIL_KEY = 'gymflow_user_email_';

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

    let isCompleted = user.is_profile_completed;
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

    let fitnessGoal = user.fitness_goal;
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
      ...user,
      ...(isCompleted !== undefined ? { is_profile_completed: isCompleted } : {}),
      ...(fitnessGoal !== undefined ? { fitness_goal: fitnessGoal } : {}),
    };

    const prevUserId = get().user?.id;
    if (prevUserId && prevUserId !== user.id) {
      try {
        useWorkoutHistoryStore.getState().clearHistory();
      } catch {}
      try {
        useCustomWorkoutsStore.getState().clearForLogout();
      } catch {}
    }

    if (!resolvedUser.is_profile_completed || (prevUserId && prevUserId !== user.id)) {
      try {
        const db = await getDatabase();
        await db.runAsync(
          `UPDATE Preferences SET daily_nutrition_target_calories = NULL, weight_kg = NULL WHERE id = 'default'`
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
    if (partialUser.photo_url) {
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
      const db = await getDatabase();
      await db.runAsync(
        `UPDATE Preferences SET daily_nutrition_target_calories = NULL, weight_kg = NULL WHERE id = 'default'`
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

        const currentUser = get().user;
        const initialUser: User = currentUser || (userId ? {
          id: Number(userId),
          name: storedName || 'Member',
          email: storedEmail || undefined,
          role: 'member',
          photo_url: storedPhoto || undefined,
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
        }

        // Background sync to fetch fresh profile & Google photo from backend
        try {
          const { apiClient } = await import('../api/client');
          apiClient.get('/api/v1/member/profile').then((res) => {
            if (res.data) {
              get().updateUser({
                name: res.data.name,
                email: res.data.email,
                photo_url: res.data.photo_url,
                gender: res.data.gender,
                birthdate: res.data.birthdate,
                weight_kg: res.data.weight_kg,
                height_cm: res.data.height_cm,
                is_profile_completed: res.data.is_profile_completed,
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
