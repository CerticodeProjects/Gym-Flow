import type { SQLiteDatabase } from 'expo-sqlite';
import { 
  FULL_SCHEMA_DDL, 
  CREATE_WATER_INTAKE_TABLE, 
  CREATE_NUTRITION_TABLE, 
  CREATE_CHAT_MESSAGE_TABLE,
  CREATE_CUSTOM_WORKOUT_TABLE,
} from './schema';

export interface Migration {
  version: number;
  name: string;
  up: (db: SQLiteDatabase) => Promise<void>;
  down?: (db: SQLiteDatabase) => Promise<void>;
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'v1_initial_schema',
    up: async (db: SQLiteDatabase) => {
      await db.execAsync(FULL_SCHEMA_DDL);
    },
  },
  {
    version: 2,
    name: 'v2_add_slug_and_favorites_to_workout',
    up: async (db: SQLiteDatabase) => {
      try {
        await db.execAsync('ALTER TABLE Workout ADD COLUMN slug TEXT;');
      } catch {
        // Column may already exist
      }
      try {
        await db.execAsync('ALTER TABLE Workout ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;');
      } catch {
        // Column may already exist
      }
    },
  },
  {
    version: 3,
    name: 'v3_add_nutrition_water_chat_and_preferences',
    up: async (db: SQLiteDatabase) => {
      await db.execAsync(CREATE_WATER_INTAKE_TABLE);
      await db.execAsync(CREATE_NUTRITION_TABLE);
      await db.execAsync(CREATE_CHAT_MESSAGE_TABLE);
      try {
        await db.execAsync('ALTER TABLE Preferences ADD COLUMN weight_kg REAL;');
      } catch {}
      try {
        await db.execAsync('ALTER TABLE Preferences ADD COLUMN daily_nutrition_target_calories INTEGER;');
      } catch {}
    },
  },
  {
    version: 4,
    name: 'v4_add_fitness_goal_to_preferences',
    up: async (db: SQLiteDatabase) => {
      try {
        await db.execAsync('ALTER TABLE Preferences ADD COLUMN fitness_goal TEXT;');
      } catch {}
    },
  },
  {
    version: 5,
    name: 'v5_add_barcode_to_nutrition_entry',
    up: async (db: SQLiteDatabase) => {
      try {
        await db.execAsync('ALTER TABLE NutritionEntry ADD COLUMN barcode TEXT;');
      } catch {
        // Column may already exist
      }
    },
  },
  {
    version: 6,
    name: 'v6_add_image_url_to_nutrition_entry',
    up: async (db: SQLiteDatabase) => {
      try {
        await db.execAsync('ALTER TABLE NutritionEntry ADD COLUMN image_url TEXT;');
      } catch {
        // Column may already exist
      }
    },
  },
  {
    version: 7,
    name: 'v7_add_user_id_to_chat_message',
    up: async (db: SQLiteDatabase) => {
      try {
        await db.execAsync('ALTER TABLE ChatMessage ADD COLUMN user_id TEXT;');
      } catch {
        // Column may already exist
      }
      try {
        await db.execAsync('CREATE INDEX IF NOT EXISTS idx_chat_message_user_session ON ChatMessage (user_id, session_id);');
      } catch {
        // Index may already exist
      }
    },
  },
  {
    version: 8,
    name: 'v8_add_custom_workout_table',
    up: async (db: SQLiteDatabase) => {
      await db.execAsync(CREATE_CUSTOM_WORKOUT_TABLE);
    },
  },
  {
    version: 9,
    name: 'v9_add_user_id_to_records',
    up: async (db: SQLiteDatabase) => {
      const stmts = [
        'ALTER TABLE ProgressEntry ADD COLUMN user_id TEXT;',
        'ALTER TABLE WaterIntakeEntry ADD COLUMN user_id TEXT;',
        'ALTER TABLE NutritionEntry ADD COLUMN user_id TEXT;',
        'CREATE INDEX IF NOT EXISTS idx_progress_user_completed ON ProgressEntry(user_id, completed_at);',
        'CREATE INDEX IF NOT EXISTS idx_water_user_date ON WaterIntakeEntry(user_id, date_key);',
        'CREATE INDEX IF NOT EXISTS idx_nutrition_user_date ON NutritionEntry(user_id, date_key);',
      ];
      for (const sql of stmts) {
        try {
          await db.execAsync(sql);
        } catch {
          // Column or index may already exist
        }
      }
    },
  },
];

/**
 * Migration runner ensuring idempotent schema setup.
 * Tracks applied migrations in the `__migrations` table.
 */
export async function runMigrations(db: SQLiteDatabase): Promise<number> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS __migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
    );
  `);

  const appliedRows = await db.getAllAsync<{ version: number }>(
    'SELECT version FROM __migrations ORDER BY version ASC'
  );
  const appliedVersions = new Set(appliedRows.map((r) => r.version));

  let appliedCount = 0;

  for (const migration of migrations) {
    if (!appliedVersions.has(migration.version)) {
      await db.withTransactionAsync(async () => {
        await migration.up(db);
        await db.runAsync(
          'INSERT INTO __migrations (version, name) VALUES (?, ?)',
          [migration.version, migration.name]
        );
      });
      appliedCount++;
    }
  }

  return appliedCount;
}
