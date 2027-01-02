import { getDatabase } from '../db';
import { getActiveUserId, ensureUserScopedColumns } from '../db/userScope';
import { getSyncRepository } from '../sync';
import { useCustomWorkoutsStore } from '../store/customWorkoutsStore';
import type { WorkoutHistoryItem } from '../types';

/**
 * Deduplicates workout history entries based on exact ID and fuzzy timestamp/workout_id match.
 * Preserves the richest metadata (exercise counts, titles, categories) and sorts newest first.
 */
export function deduplicateWorkoutHistory(entries: WorkoutHistoryItem[]): WorkoutHistoryItem[] {
  const seenIds = new Set<string>();
  const seenFuzzy = new Map<string, WorkoutHistoryItem>();
  const result: WorkoutHistoryItem[] = [];

  for (const item of entries) {
    if (!item || (!item.id && !item.workout_id)) continue;

    // Build fuzzy minute-precision key to match entries created simultaneously in-memory & SQLite
    let fuzzyKey = '';
    if (item.completed_at) {
      try {
        const time = new Date(item.completed_at).getTime();
        const minuteWindow = Math.floor(time / 60000);
        fuzzyKey = `${item.workout_id || item.workout_title || 'w'}_${minuteWindow}`;
      } catch {
        fuzzyKey = `${item.workout_id || item.workout_title || 'w'}_${item.completed_at}`;
      }
    }

    if (item.id && seenIds.has(item.id)) {
      continue;
    }

    if (fuzzyKey && seenFuzzy.has(fuzzyKey)) {
      const existing = seenFuzzy.get(fuzzyKey)!;
      // Enrich with richer data from duplicate if present
      existing.exercises_completed = Math.max(existing.exercises_completed || 0, item.exercises_completed || 0);
      existing.total_exercises = Math.max(existing.total_exercises || 0, item.total_exercises || 0);
      if ((!existing.category || existing.category === 'Custom') && item.category) {
        existing.category = item.category;
      }
      if ((!existing.workout_title || existing.workout_title === 'Workout' || existing.workout_title === 'Custom Routine') && item.workout_title) {
        existing.workout_title = item.workout_title;
      }
      if (item.duration_seconds > existing.duration_seconds) {
        existing.duration_seconds = item.duration_seconds;
      }
      if (item.calories_burned > existing.calories_burned) {
        existing.calories_burned = item.calories_burned;
      }
      continue;
    }

    if (item.id) {
      seenIds.add(item.id);
    }
    if (fuzzyKey) {
      seenFuzzy.set(fuzzyKey, item);
    }
    result.push({ ...item });
  }

  // Sort descending by completed_at
  return result.sort((a, b) => {
    const timeA = new Date(a.completed_at).getTime() || 0;
    const timeB = new Date(b.completed_at).getTime() || 0;
    return timeB - timeA;
  });
}

/**
 * Persists a workout history entry directly into SQLite ProgressEntry table.
 */
export async function persistWorkoutHistoryEntry(entry: WorkoutHistoryItem): Promise<void> {
  try {
    const db = await getDatabase();
    const uid = getActiveUserId();
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS ProgressEntry (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT,
        workout_id TEXT NOT NULL,
        workout_title TEXT,
        started_at TEXT,
        completed_at TEXT NOT NULL,
        duration_seconds INTEGER NOT NULL,
        calories_burned INTEGER NOT NULL,
        heart_rate INTEGER,
        idempotency_key TEXT UNIQUE,
        sync_status TEXT NOT NULL DEFAULT 'synced',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
      );
    `);
    await ensureUserScopedColumns(db);

    await db.runAsync(
      `INSERT OR REPLACE INTO ProgressEntry
       (id, user_id, workout_id, workout_title, completed_at, duration_seconds, calories_burned, sync_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'synced')`,
      [
        entry.id,
        uid,
        entry.workout_id,
        entry.workout_title || null,
        entry.completed_at,
        entry.duration_seconds,
        entry.calories_burned,
      ]
    );
  } catch {
    // Graceful silent fallback
  }
}

/**
 * Fetches workout history aggregated from:
 * 1. Local SQLite ProgressEntry table
 * 2. Uncommitted mutations in WriteQueue (offline submissions)
 * 3. Remote sync repository (pulling server progress history)
 * 4. Custom routine store metadata enrichment
 */
export async function fetchWorkoutHistoryFromStorage(forceRefresh: boolean = false): Promise<WorkoutHistoryItem[]> {
  const accumulated: WorkoutHistoryItem[] = [];

  // 1. Fetch from local SQLite ProgressEntry (strictly scoped to active user)
  const uid = getActiveUserId();
  try {
    const db = await getDatabase();

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS ProgressEntry (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT,
        workout_id TEXT NOT NULL,
        workout_title TEXT,
        started_at TEXT,
        completed_at TEXT NOT NULL,
        duration_seconds INTEGER NOT NULL,
        calories_burned INTEGER NOT NULL,
        heart_rate INTEGER,
        idempotency_key TEXT UNIQUE,
        sync_status TEXT NOT NULL DEFAULT 'synced',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
      );
    `);
    await ensureUserScopedColumns(db);

    const rows = await db.getAllAsync<{
      id: string;
      workout_id: string;
      workout_title: string | null;
      completed_at: string;
      duration_seconds: number;
      calories_burned: number;
      workout_category?: string | null;
      workout_name?: string | null;
      workout_sets?: number | null;
    }>(`
      SELECT 
        p.id,
        p.workout_id,
        p.workout_title,
        p.completed_at,
        p.duration_seconds,
        p.calories_burned,
        w.category AS workout_category,
        w.title AS workout_name,
        w.sets AS workout_sets
      FROM ProgressEntry p
      LEFT JOIN Workout w ON p.workout_id = w.id
      WHERE p.user_id = ?
        AND p.id NOT IN ('p1','p2','p3','p4','p5','p6','p7','p8','p9','p10','p11','p12','p13','p14')
        AND p.id NOT LIKE 'seed-%'
      ORDER BY p.completed_at DESC
    `, [uid]);

    if (rows && rows.length > 0) {
      for (const row of rows) {
        accumulated.push({
          id: String(row.id),
          workout_id: String(row.workout_id),
          workout_title: row.workout_title || row.workout_name || 'Workout Session',
          completed_at: String(row.completed_at),
          duration_seconds: Number(row.duration_seconds) || 0,
          calories_burned: Number(row.calories_burned) || 0,
          exercises_completed: Number(row.workout_sets) || 0,
          total_exercises: Number(row.workout_sets) || 0,
          category: row.workout_category || undefined,
        });
      }
    }
  } catch {
    // SQLite might be in-memory or not initialized
  }

  // 2. Read pending un-synced progress mutations from WriteQueue
  try {
    const db = await getDatabase();
    const queueRows = await db.getAllAsync<{
      id: string;
      payload: string;
      created_at: string;
    }>(`
      SELECT id, payload, created_at 
      FROM WriteQueue 
      WHERE entity_type = 'progress' AND status IN ('pending', 'in_flight', 'paused')
      ORDER BY created_at DESC
    `);

    if (queueRows && queueRows.length > 0) {
      for (const q of queueRows) {
        try {
          const payload = typeof q.payload === 'string' ? JSON.parse(q.payload) : q.payload;
          if (payload && payload.user_id && String(payload.user_id) !== uid) {
            continue;
          }
          if (payload && (payload.workout_id || payload.workout_title)) {
            accumulated.push({
              id: `queue-${q.id}`,
              workout_id: payload.workout_id || `q-${q.id}`,
              workout_title: payload.workout_title || 'Workout Session',
              completed_at: payload.completed_at || q.created_at || new Date().toISOString(),
              duration_seconds: Number(payload.duration_seconds) || 0,
              calories_burned: Number(payload.calories_burned) || 0,
              exercises_completed: 0,
              total_exercises: 0,
            });
          }
        } catch {
          // Skip invalid payload JSON
        }
      }
    }
  } catch {
    // WriteQueue might not exist yet
  }

  // 3. Trigger remote sync from SyncRepository to fetch backend history if online or refreshing
  try {
    const repo = getSyncRepository();
    const remote = await repo.getProgressHistory('all', { forceRefresh });
    if (remote && remote.history && remote.history.length > 0) {
      for (const entry of remote.history) {
        accumulated.push({
          id: String(entry.id),
          workout_id: String(entry.workout_id),
          workout_title: entry.workout_title || 'Workout Session',
          completed_at: String(entry.completed_at),
          duration_seconds: Number(entry.duration_seconds) || 0,
          calories_burned: Number(entry.calories_burned) || 0,
          exercises_completed: 0,
          total_exercises: 0,
        });
      }
    }
  } catch {
    // Offline or network unavailable
  }

  // 4. Enrich entries with custom workouts metadata (e.g. routine title, exercise counts, category)
  try {
    const customWorkouts = useCustomWorkoutsStore.getState().customWorkouts;
    if (customWorkouts && customWorkouts.length > 0) {
      for (const entry of accumulated) {
        const routine = customWorkouts.find((r) => r.id === entry.workout_id);
        if (routine) {
          if (!entry.workout_title || entry.workout_title === 'Workout' || entry.workout_title === 'Workout Session') {
            entry.workout_title = routine.title;
          }
          if (!entry.category || entry.category === 'Custom') {
            entry.category = routine.category || 'Custom';
          }
          const exerciseCount = routine.routineExercises?.length || 0;
          if (exerciseCount > 0 && entry.total_exercises === 0) {
            entry.total_exercises = exerciseCount;
            entry.exercises_completed = exerciseCount;
          }
        }
      }
    }
  } catch {
    // Store access optional
  }

  return deduplicateWorkoutHistory(accumulated);
}
