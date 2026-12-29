import { Platform } from 'react-native';
import { create } from 'zustand';
import { apiClient } from '../api/client';
import { getDatabase } from '../db/connection';
import type { MergedWorkout } from '../types';
import { resolveExerciseSlug } from '../utils/workoutSlugResolver';

export interface CustomExerciseItem {
  id: string;
  title: string;
  slug?: string;
  category: string;
  equipment: string;
  difficulty: string;
  preferredSets: number;
  preferredReps: string;
  restTimeSeconds: number;
  tips: string;
  duration_minutes: number;
  calories: number;
}

export interface CustomRoutineWorkout extends MergedWorkout {
  isCustomRoutine: boolean;
  routineExercises: CustomExerciseItem[];
  created_at?: string;
  is_archived?: boolean;
}

export function sanitizeCustomRoutine(workout: CustomRoutineWorkout): CustomRoutineWorkout {
  return {
    ...workout,
    isCustomRoutine: true,
    routineExercises: (workout.routineExercises || []).map((ex) => ({
      ...ex,
      slug: resolveExerciseSlug(ex.slug, ex.title, ex.category),
    })),
  };
}

const WEB_STORAGE_PREFIX = 'gymflow_custom_workouts_user_';

interface PersistedWebPayload {
  active: CustomRoutineWorkout[];
  archived: CustomRoutineWorkout[];
  pendingIds: string[];
}

function getWebKey(userId: string): string {
  return `${WEB_STORAGE_PREFIX}${userId}`;
}

function readWebPayload(userId: string): PersistedWebPayload {
  if (typeof localStorage === 'undefined') {
    return { active: [], archived: [], pendingIds: [] };
  }
  try {
    const raw = localStorage.getItem(getWebKey(userId));
    if (!raw) return { active: [], archived: [], pendingIds: [] };
    const parsed = JSON.parse(raw);
    return {
      active: Array.isArray(parsed?.active) ? parsed.active.map(sanitizeCustomRoutine) : [],
      archived: Array.isArray(parsed?.archived) ? parsed.archived.map(sanitizeCustomRoutine) : [],
      pendingIds: Array.isArray(parsed?.pendingIds) ? parsed.pendingIds : [],
    };
  } catch {
    return { active: [], archived: [], pendingIds: [] };
  }
}

function writeWebPayload(userId: string, payload: PersistedWebPayload): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getWebKey(userId), JSON.stringify(payload));
  } catch {
    // Ignore quota / private mode errors
  }
}

function rowToRoutine(row: any): CustomRoutineWorkout {
  let exercises: CustomExerciseItem[] = [];
  try {
    exercises = typeof row.routine_exercises === 'string'
      ? JSON.parse(row.routine_exercises)
      : Array.isArray(row.routine_exercises)
      ? row.routine_exercises
      : [];
  } catch {
    exercises = [];
  }

  return sanitizeCustomRoutine({
    id: String(row.id),
    title: String(row.title),
    slug: row.slug || String(row.id),
    category: row.category || 'Custom Routine',
    difficulty: (row.difficulty || 'intermediate') as any,
    source: 'local',
    duration_minutes: Number(row.duration_minutes) || 45,
    calories: Number(row.calories) || 300,
    sets: Number(row.sets) || 0,
    reps: Number(row.reps) || 10,
    sets_reps: row.sets_reps || undefined,
    image_url: '',
    description: row.description || '',
    equipment: row.equipment || undefined,
    primaryMuscle: row.primary_muscle || row.category || 'Custom Routine',
    secondaryMuscles: [],
    exerciseType: row.exercise_type || 'strength',
    completion_percentage: 0,
    is_favorite: false,
    isCustomRoutine: true,
    is_archived: Boolean(row.is_archived),
    routineExercises: exercises,
    created_at: row.created_at || undefined,
  });
}

async function loadLocalForUser(userId: string): Promise<PersistedWebPayload> {
  if (Platform.OS === 'web') {
    return readWebPayload(userId);
  }
  try {
    const db = await getDatabase();
    const rows = await db.getAllAsync<any>(
      'SELECT * FROM CustomWorkout WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );
    const active: CustomRoutineWorkout[] = [];
    const archived: CustomRoutineWorkout[] = [];
    const pendingIds: string[] = [];

    for (const row of rows) {
      const routine = rowToRoutine(row);
      if (row.pending_sync) pendingIds.push(routine.id);
      if (row.is_archived) {
        archived.push(routine);
      } else {
        active.push(routine);
      }
    }
    return { active, archived, pendingIds };
  } catch {
    return readWebPayload(userId);
  }
}

async function saveLocalForUser(
  userId: string,
  routine: CustomRoutineWorkout,
  isArchived: boolean,
  pendingSync: boolean
): Promise<void> {
  const sanitized = sanitizeCustomRoutine(routine);
  const createdAt = sanitized.created_at || new Date().toISOString();
  const updatedAt = new Date().toISOString();

  if (Platform.OS === 'web') {
    const current = readWebPayload(userId);
    const nextActive = current.active.filter((w) => w.id !== sanitized.id);
    const nextArchived = current.archived.filter((w) => w.id !== sanitized.id);
    if (isArchived) {
      nextArchived.unshift({ ...sanitized, created_at: createdAt, is_archived: true });
    } else {
      nextActive.unshift({ ...sanitized, created_at: createdAt, is_archived: false });
    }
    const pendingSet = new Set(current.pendingIds);
    if (pendingSync) pendingSet.add(sanitized.id);
    else pendingSet.delete(sanitized.id);
    writeWebPayload(userId, {
      active: nextActive,
      archived: nextArchived,
      pendingIds: Array.from(pendingSet),
    });
    return;
  }

  try {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT OR REPLACE INTO CustomWorkout (
        id, user_id, title, slug, category, difficulty, duration_minutes, calories,
        sets, reps, sets_reps, description, equipment, primary_muscle, exercise_type,
        routine_exercises, is_archived, created_at, updated_at, pending_sync
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sanitized.id,
        userId,
        sanitized.title,
        sanitized.slug || sanitized.id,
        sanitized.category || 'Custom Routine',
        sanitized.difficulty || 'intermediate',
        sanitized.duration_minutes || 45,
        sanitized.calories || 300,
        sanitized.sets || 0,
        sanitized.reps || 10,
        sanitized.sets_reps || null,
        sanitized.description || '',
        sanitized.equipment || null,
        sanitized.primaryMuscle || sanitized.category || 'Custom Routine',
        sanitized.exerciseType || 'strength',
        JSON.stringify(sanitized.routineExercises || []),
        isArchived ? 1 : 0,
        createdAt,
        updatedAt,
        pendingSync ? 1 : 0,
      ]
    );
  } catch {
    // Fallback gracefully in test/non-SQLite contexts
  }
}

async function replaceAllLocalForUser(
  userId: string,
  active: CustomRoutineWorkout[],
  archived: CustomRoutineWorkout[],
  pendingIds: string[] = []
): Promise<void> {
  if (Platform.OS === 'web') {
    writeWebPayload(userId, { active, archived, pendingIds });
    return;
  }
  try {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM CustomWorkout WHERE user_id = ?', [userId]);
    for (const item of active) {
      await saveLocalForUser(userId, item, false, pendingIds.includes(item.id));
    }
    for (const item of archived) {
      await saveLocalForUser(userId, item, true, pendingIds.includes(item.id));
    }
  } catch {
    // Ignore if SQLite unavailable
  }
}

async function deleteLocalForUser(userId: string, routineId: string): Promise<void> {
  if (Platform.OS === 'web') {
    const current = readWebPayload(userId);
    writeWebPayload(userId, {
      active: current.active.filter((w) => w.id !== routineId),
      archived: current.archived.filter((w) => w.id !== routineId),
      pendingIds: current.pendingIds.filter((id) => id !== routineId),
    });
    return;
  }
  try {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM CustomWorkout WHERE user_id = ? AND id = ?', [userId, routineId]);
  } catch {
    // Ignore
  }
}

async function pushRoutineToBackend(
  userId: string,
  routine: CustomRoutineWorkout,
  isArchived: boolean
): Promise<void> {
  try {
    await apiClient.post('/api/v1/member/custom-workouts', {
      client_id: routine.id,
      title: routine.title,
      slug: routine.slug || routine.id,
      category: routine.category || 'Custom Routine',
      difficulty: routine.difficulty || 'intermediate',
      duration_minutes: routine.duration_minutes || 45,
      calories: routine.calories || 300,
      sets: routine.sets || 0,
      reps: routine.reps || 10,
      sets_reps: routine.sets_reps || null,
      description: routine.description || '',
      equipment: routine.equipment || null,
      primary_muscle: routine.primaryMuscle || routine.category || 'Custom Routine',
      exercise_type: routine.exerciseType || 'strength',
      routine_exercises: routine.routineExercises || [],
      is_archived: isArchived,
      created_at: routine.created_at || new Date().toISOString(),
    });
    await saveLocalForUser(userId, routine, isArchived, false);
  } catch {
    // Offline: remains marked pending_sync locally and will sync next hydration
  }
}

async function patchArchiveOnBackend(
  userId: string,
  routineId: string,
  isArchived: boolean,
  routine?: CustomRoutineWorkout
): Promise<void> {
  try {
    await apiClient.patch(`/api/v1/member/custom-workouts/${encodeURIComponent(routineId)}/archive`, {
      is_archived: isArchived,
    });
    if (routine) {
      await saveLocalForUser(userId, routine, isArchived, false);
    }
  } catch {
    // If backend didn't have the row yet, try upserting it cleanly
    if (routine) {
      await pushRoutineToBackend(userId, routine, isArchived);
    }
  }
}

async function deleteOnBackend(routineId: string): Promise<void> {
  try {
    await apiClient.delete(`/api/v1/member/custom-workouts/${encodeURIComponent(routineId)}`);
  } catch {
    // Ignore offline / already removed errors
  }
}

const INITIAL_CUSTOM_ROUTINES: CustomRoutineWorkout[] = [];

interface CustomWorkoutsState {
  activeUserId: string | null;
  customWorkouts: CustomRoutineWorkout[];
  archivedWorkouts: CustomRoutineWorkout[];
  pendingGeneratedWorkout: CustomRoutineWorkout | null;
  selectedRoutineExerciseIds: string[];
  hydrateForUser: (userId?: string | number | null) => Promise<void>;
  clearForLogout: () => void;
  addCustomWorkout: (workout: CustomRoutineWorkout) => void;
  removeCustomWorkout: (id: string) => void;
  archiveCustomWorkout: (id: string) => CustomRoutineWorkout | undefined;
  unarchiveCustomWorkout: (id: string) => CustomRoutineWorkout | undefined;
  removeArchivedWorkout: (id: string) => void;
  restoreCustomWorkout: (workout: CustomRoutineWorkout, atIndex?: number) => void;
  getCustomWorkoutById: (id: string) => CustomRoutineWorkout | undefined;
  setPendingGeneratedWorkout: (workout: CustomRoutineWorkout | null) => void;
  setSelectedRoutineExerciseIds: (ids: string[]) => void;
  toggleRoutineExerciseId: (id: string) => void;
  clearSelectedRoutineExerciseIds: () => void;
}

export const useCustomWorkoutsStore = create<CustomWorkoutsState>((set, get) => ({
  activeUserId: null,
  customWorkouts: INITIAL_CUSTOM_ROUTINES,
  archivedWorkouts: [],
  pendingGeneratedWorkout: null,
  selectedRoutineExerciseIds: [],

  hydrateForUser: async (rawUserId) => {
    const userId = rawUserId !== undefined && rawUserId !== null ? String(rawUserId) : null;
    if (!userId) {
      set({
        activeUserId: null,
        customWorkouts: [],
        archivedWorkouts: [],
        selectedRoutineExerciseIds: [],
      });
      return;
    }

    // Adopt any pre-auth onboarding workouts created right before login finished
    const prevUserId = get().activeUserId;
    const preAuthActive = !prevUserId ? get().customWorkouts.map(sanitizeCustomRoutine) : [];
    const preAuthArchived = !prevUserId ? get().archivedWorkouts.map(sanitizeCustomRoutine) : [];

    // 1. Load cached per-user routines immediately (SQLite on mobile / localStorage on web)
    const local = await loadLocalForUser(userId);
    const localIds = new Set([...local.active, ...local.archived].map((w) => w.id));

    const mergedLocalActive = [
      ...preAuthActive.filter((w) => !localIds.has(w.id)),
      ...local.active,
    ];
    const mergedLocalArchived = [
      ...preAuthArchived.filter((w) => !localIds.has(w.id)),
      ...local.archived,
    ];

    set({
      activeUserId: userId,
      customWorkouts: mergedLocalActive,
      archivedWorkouts: mergedLocalArchived,
    });

    // Save newly adopted onboarding workouts locally under this user
    for (const item of preAuthActive) {
      if (!localIds.has(item.id)) {
        await saveLocalForUser(userId, item, false, true);
      }
    }

    // 2. Sync with Laravel backend database for this authenticated user
    try {
      // Push any pending offline creations first
      const pendingSet = new Set([
        ...local.pendingIds,
        ...preAuthActive.map((w) => w.id),
      ]);
      for (const item of mergedLocalActive) {
        if (pendingSet.has(item.id)) {
          await pushRoutineToBackend(userId, item, false);
        }
      }
      for (const item of mergedLocalArchived) {
        if (pendingSet.has(item.id)) {
          await pushRoutineToBackend(userId, item, true);
        }
      }

      const res = await apiClient.get<{
        success?: boolean;
        data?: CustomRoutineWorkout[];
        archived?: CustomRoutineWorkout[];
      }>('/api/v1/member/custom-workouts');

      if (get().activeUserId !== userId) return; // User switched mid-request

      if (res.data && Array.isArray(res.data.data)) {
        const remoteActive = res.data.data.map(sanitizeCustomRoutine);
        const remoteArchived = Array.isArray(res.data.archived)
          ? res.data.archived.map(sanitizeCustomRoutine)
          : [];

        set({
          activeUserId: userId,
          customWorkouts: remoteActive,
          archivedWorkouts: remoteArchived,
        });
        await replaceAllLocalForUser(userId, remoteActive, remoteArchived, []);
      }
    } catch {
      // Offline or unmocked environment: keep local SQLite / localStorage data intact
    }
  },

  clearForLogout: () => {
    set({
      activeUserId: null,
      customWorkouts: [],
      archivedWorkouts: [],
      pendingGeneratedWorkout: null,
      selectedRoutineExerciseIds: [],
    });
  },

  addCustomWorkout: (workout) => {
    const sanitized = sanitizeCustomRoutine({
      ...workout,
      created_at: workout.created_at || new Date().toISOString(),
    });
    set((state) => ({
      customWorkouts: [
        sanitized,
        ...state.customWorkouts.map(sanitizeCustomRoutine).filter((w) => w.id !== sanitized.id),
      ],
    }));

    const userId = get().activeUserId;
    if (userId) {
      void saveLocalForUser(userId, sanitized, false, true).then(() =>
        pushRoutineToBackend(userId, sanitized, false)
      );
    }
  },

  removeCustomWorkout: (id) => {
    set((state) => ({
      customWorkouts: state.customWorkouts.filter((w) => w.id !== id),
    }));

    const userId = get().activeUserId;
    if (userId) {
      void deleteLocalForUser(userId, id);
      void deleteOnBackend(id);
    }
  },

  archiveCustomWorkout: (id) => {
    const item = get().customWorkouts.find((w) => w.id === id);
    if (!item) return undefined;
    const archivedItem = { ...item, is_archived: true };
    set((state) => ({
      customWorkouts: state.customWorkouts.filter((w) => w.id !== id),
      archivedWorkouts: [archivedItem, ...state.archivedWorkouts.filter((w) => w.id !== id)],
    }));

    const userId = get().activeUserId;
    if (userId) {
      void saveLocalForUser(userId, archivedItem, true, true).then(() =>
        patchArchiveOnBackend(userId, id, true, archivedItem)
      );
    }
    return archivedItem;
  },

  unarchiveCustomWorkout: (id) => {
    const item = get().archivedWorkouts.find((w) => w.id === id);
    if (!item) return undefined;
    const activeItem = { ...item, is_archived: false };
    set((state) => ({
      archivedWorkouts: state.archivedWorkouts.filter((w) => w.id !== id),
      customWorkouts: [activeItem, ...state.customWorkouts.filter((w) => w.id !== id)],
    }));

    const userId = get().activeUserId;
    if (userId) {
      void saveLocalForUser(userId, activeItem, false, true).then(() =>
        patchArchiveOnBackend(userId, id, false, activeItem)
      );
    }
    return activeItem;
  },

  removeArchivedWorkout: (id) => {
    set((state) => ({
      archivedWorkouts: state.archivedWorkouts.filter((w) => w.id !== id),
    }));

    const userId = get().activeUserId;
    if (userId) {
      void deleteLocalForUser(userId, id);
      void deleteOnBackend(id);
    }
  },

  restoreCustomWorkout: (workout, atIndex) => {
    const sanitized = sanitizeCustomRoutine({ ...workout, is_archived: false });
    set((state) => {
      const remaining = state.customWorkouts.filter((w) => w.id !== sanitized.id);
      if (atIndex !== undefined && atIndex >= 0 && atIndex <= remaining.length) {
        const next = [...remaining];
        next.splice(atIndex, 0, sanitized);
        return {
          customWorkouts: next,
          archivedWorkouts: state.archivedWorkouts.filter((w) => w.id !== sanitized.id),
        };
      }
      return {
        customWorkouts: [sanitized, ...remaining],
        archivedWorkouts: state.archivedWorkouts.filter((w) => w.id !== sanitized.id),
      };
    });

    const userId = get().activeUserId;
    if (userId) {
      void saveLocalForUser(userId, sanitized, false, true).then(() =>
        pushRoutineToBackend(userId, sanitized, false)
      );
    }
  },

  getCustomWorkoutById: (id: string) => {
    const found =
      get().customWorkouts.find((w) => w.id === id) ||
      get().archivedWorkouts.find((w) => w.id === id);
    return found ? sanitizeCustomRoutine(found) : undefined;
  },
  setPendingGeneratedWorkout: (workout) =>
    set({ pendingGeneratedWorkout: workout ? sanitizeCustomRoutine(workout) : null }),
  setSelectedRoutineExerciseIds: (ids) => set({ selectedRoutineExerciseIds: ids }),
  toggleRoutineExerciseId: (id) =>
    set((state) => ({
      selectedRoutineExerciseIds: state.selectedRoutineExerciseIds.includes(id)
        ? state.selectedRoutineExerciseIds.filter((item) => item !== id)
        : [...state.selectedRoutineExerciseIds, id],
    })),
  clearSelectedRoutineExerciseIds: () => set({ selectedRoutineExerciseIds: [] }),
}));
