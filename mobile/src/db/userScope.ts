import type { SQLiteDatabase } from 'expo-sqlite';
import { useAuthStore } from '../store/authStore';

const ensuredDbs = new WeakSet<object>();

/**
 * Resolves the active authenticated user's string ID for per-account SQLite isolation.
 * Falls back to 'guest' when unauthenticated.
 */
export function getActiveUserId(explicitUserId?: string | number | null): string {
  if (explicitUserId !== undefined && explicitUserId !== null && String(explicitUserId).trim() !== '') {
    return String(explicitUserId);
  }
  const id = useAuthStore.getState().user?.id;
  if (id !== undefined && id !== null && String(id).trim() !== '') {
    return String(id);
  }
  return 'guest';
}

/**
 * Returns the per-user Preferences primary key so switching accounts never leaks
 * calorie targets, weight, or fitness goals across users on the same device.
 */
export function getPreferencesRowId(explicitUserId?: string | number | null): string {
  const uid = getActiveUserId(explicitUserId);
  return uid === 'guest' ? 'default' : `user_${uid}`;
}

/**
 * Idempotently ensures `user_id` columns exist on user-scoped SQLite tables,
 * even on devices upgraded from older builds or test DBs created without v9.
 */
export async function ensureUserScopedColumns(db: SQLiteDatabase): Promise<void> {
  if (ensuredDbs.has(db as unknown as object)) {
    return;
  }

  const alterStatements = [
    'ALTER TABLE NutritionEntry ADD COLUMN user_id TEXT;',
    'ALTER TABLE WaterIntakeEntry ADD COLUMN user_id TEXT;',
    'ALTER TABLE ProgressEntry ADD COLUMN user_id TEXT;',
    'CREATE INDEX IF NOT EXISTS idx_nutrition_user_date ON NutritionEntry(user_id, date_key);',
    'CREATE INDEX IF NOT EXISTS idx_water_user_date ON WaterIntakeEntry(user_id, date_key);',
    'CREATE INDEX IF NOT EXISTS idx_progress_user_completed ON ProgressEntry(user_id, completed_at);',
  ];

  for (const sql of alterStatements) {
    try {
      await db.execAsync(sql);
    } catch {
      // Column/index may already exist or table may not be created yet
    }
  }

  ensuredDbs.add(db as unknown as object);
}
