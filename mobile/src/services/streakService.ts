import { getDatabase } from '../db/connection';
import { useWorkoutHistoryStore } from '../store/workoutHistoryStore';
import { useAuthStore } from '../store/authStore';

export interface WeekDayStreak {
  day: string; // 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'
  full: string; // 'Sunday', etc.
  dateKey: string; // 'YYYY-MM-DD'
  isToday: boolean;
  active: boolean;
}

export interface StreakData {
  streakCount: number;
  maxStreak: number;
  startDateFormatted: string;
  athleteRank: string;
  workedOutToday: boolean;
  headline: string;
  subtitle: string;
  weekDays: WeekDayStreak[];
}

const DAY_DEFS = [
  { day: 'Su', full: 'Sunday' },
  { day: 'Mo', full: 'Monday' },
  { day: 'Tu', full: 'Tuesday' },
  { day: 'We', full: 'Wednesday' },
  { day: 'Th', full: 'Thursday' },
  { day: 'Fr', full: 'Friday' },
  { day: 'Sa', full: 'Saturday' },
];

/**
 * Returns 'YYYY-MM-DD' representing local calendar date for a given Date or ISO string
 */
export function toLocalDateKey(dateOrIso: Date | string): string {
  const d = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  if (isNaN(d.getTime())) {
    return '';
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Computes consecutive days streak and statistics from an array of workout date strings or timestamps.
 */
export function computeStreakFromDates(
  completionTimestamps: string[],
  referenceDate: Date = new Date()
): StreakData {
  const activeDateSet = new Set<string>();

  for (const raw of completionTimestamps) {
    if (!raw) continue;
    const key = toLocalDateKey(raw);
    if (key) {
      activeDateSet.add(key);
    }
  }

  const todayKey = toLocalDateKey(referenceDate);

  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  const workedOutToday = activeDateSet.has(todayKey);
  const workedOutYesterday = activeDateSet.has(yesterdayKey);

  let currentStreak = 0;
  let streakStartDate: Date | null = null;

  if (workedOutToday) {
    currentStreak = 1;
    streakStartDate = new Date(referenceDate);
    const checkDate = new Date(referenceDate);
    while (true) {
      checkDate.setDate(checkDate.getDate() - 1);
      const key = toLocalDateKey(checkDate);
      if (activeDateSet.has(key)) {
        currentStreak++;
        streakStartDate = new Date(checkDate);
      } else {
        break;
      }
    }
  } else if (workedOutYesterday) {
    // Current streak is intact ending yesterday; user has today to keep it going
    currentStreak = 1;
    streakStartDate = new Date(yesterday);
    const checkDate = new Date(yesterday);
    while (true) {
      checkDate.setDate(checkDate.getDate() - 1);
      const key = toLocalDateKey(checkDate);
      if (activeDateSet.has(key)) {
        currentStreak++;
        streakStartDate = new Date(checkDate);
      } else {
        break;
      }
    }
  } else {
    currentStreak = 0;
    streakStartDate = null;
  }

  // Calculate all-time max streak
  const sortedDateKeys = Array.from(activeDateSet).sort();
  let longestRun = 0;
  let currentRun = 0;
  let prevDate: Date | null = null;

  for (const dateKey of sortedDateKeys) {
    const parts = dateKey.split('-').map(Number);
    if (parts.length < 3 || isNaN(parts[0]!) || isNaN(parts[1]!) || isNaN(parts[2]!)) continue;
    const curDate = new Date(parts[0]!, parts[1]! - 1, parts[2]!);

    if (!prevDate) {
      currentRun = 1;
    } else {
      const diffMs = curDate.getTime() - prevDate.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        currentRun++;
      } else if (diffDays > 1) {
        currentRun = 1;
      }
    }
    if (currentRun > longestRun) {
      longestRun = currentRun;
    }
    prevDate = curDate;
  }

  const maxStreak = Math.max(longestRun, currentStreak);

  // Week Days Tracker: Sunday through Saturday of current reference week
  const dayOfWeek = referenceDate.getDay(); // 0 is Sunday, 6 is Saturday
  const sunday = new Date(referenceDate);
  sunday.setDate(referenceDate.getDate() - dayOfWeek);

  const weekDays: WeekDayStreak[] = DAY_DEFS.map((def, idx) => {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + idx);
    const dateKey = toLocalDateKey(d);
    return {
      day: def.day,
      full: def.full,
      dateKey,
      isToday: idx === dayOfWeek,
      active: activeDateSet.has(dateKey),
    };
  });

  // Athlete rank based on achievements
  let athleteRank = 'Bronze';
  if (maxStreak >= 30) athleteRank = 'Top 1%';
  else if (maxStreak >= 14) athleteRank = 'Top 5%';
  else if (maxStreak >= 7) athleteRank = 'Top 10%';
  else if (maxStreak >= 3) athleteRank = 'Top 25%';
  else if (maxStreak >= 1) athleteRank = 'Top 50%';

  // Format streak started date
  let startDateFormatted = 'Not started';
  if (streakStartDate) {
    const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
    startDateFormatted = streakStartDate.toLocaleDateString('en-US', options);
  }

  // Dynamic Headline and Subtitle
  const headline = currentStreak === 1 ? 'Day Streak!' : 'Days Streak!';
  let subtitle = "You're on fire! Keep working out every day to keep your flame burning strong.";
  if (currentStreak === 0) {
    subtitle = 'Complete a workout today to ignite your daily flame!';
  } else if (!workedOutToday) {
    subtitle = `Keep your ${currentStreak}-day flame alive! Complete a session today before midnight.`;
  } else if (currentStreak === 1) {
    subtitle = 'Streak ignited! Keep the momentum going tomorrow.';
  }

  return {
    streakCount: currentStreak,
    maxStreak,
    startDateFormatted,
    athleteRank,
    workedOutToday,
    headline,
    subtitle,
    weekDays,
  };
}

// In-memory daily check-in cache keyed by user_id (survives transient SQLite lock/web)
const memoryCheckInDates = new Map<string, Set<string>>();

/**
 * Records today's daily login / active check-in for the user in SQLite + memory
 * so logging into the app immediately counts toward the daily streak.
 */
export async function recordDailyCheckIn(
  userId?: string | number | null,
  referenceDate: Date = new Date()
): Promise<void> {
  const uid = userId ? String(userId) : 'default';
  const todayKey = toLocalDateKey(referenceDate);
  if (!todayKey) return;

  if (!memoryCheckInDates.has(uid)) {
    memoryCheckInDates.set(uid, new Set());
  }
  memoryCheckInDates.get(uid)!.add(todayKey);

  try {
    const db = await getDatabase();
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS DailyCheckIn (
        user_id TEXT NOT NULL,
        date_key TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
        PRIMARY KEY (user_id, date_key)
      );
    `);
    await db.runAsync(
      `INSERT OR IGNORE INTO DailyCheckIn (user_id, date_key) VALUES (?, ?)`,
      [uid, todayKey]
    );
  } catch {
    // Graceful fallback — in-memory cache still preserves today's check-in
  }
}

/**
 * Fetches all activity dates (daily check-ins, workouts, nutrition logs, water logs)
 * from SQLite + local memory stores, and calculates the full dynamic StreakData.
 */
export async function getStreakData(): Promise<StreakData> {
  const completionTimestamps: string[] = [];
  const authState = useAuthStore.getState();
  const currentUser = authState.user;
  const currentUserId = currentUser?.id ? String(currentUser.id) : null;

  // Record today's active session check-in automatically for logged-in users
  if (authState.isAuthenticated || currentUserId) {
    await recordDailyCheckIn(currentUserId);
  }

  // Include in-memory check-in dates for this user
  const memKey = currentUserId || 'default';
  const memDates = memoryCheckInDates.get(memKey);
  if (memDates) {
    for (const dateKey of memDates) {
      completionTimestamps.push(`${dateKey}T12:00:00`);
    }
  }

  // 1. Fetch from SQLite (DailyCheckIn, ProgressEntry, NutritionEntry, WaterIntakeEntry)
  try {
    const db = await getDatabase();
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS DailyCheckIn (
        user_id TEXT NOT NULL,
        date_key TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
        PRIMARY KEY (user_id, date_key)
      );
    `);

    try {
      const checkInRows = await db.getAllAsync<{ date_key: string }>(
        `SELECT date_key FROM DailyCheckIn WHERE user_id = ?`,
        [memKey]
      );
      for (const row of checkInRows || []) {
        if (row.date_key) {
          completionTimestamps.push(`${row.date_key}T12:00:00`);
        }
      }
    } catch {}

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

    // Ensure user_id column exists
    try {
      await db.execAsync('ALTER TABLE ProgressEntry ADD COLUMN user_id TEXT;');
    } catch {}

    // Clean up test seed fixtures ('p1' through 'p14' or 'seed-%')
    try {
      await db.runAsync(
        `DELETE FROM ProgressEntry WHERE id IN ('p1','p2','p3','p4','p5','p6','p7','p8','p9','p10','p11','p12','p13','p14') OR id LIKE 'seed-%'`
      );
    } catch {}

    // Fetch workout entries, filtering out mock seed data and ensuring current user scoping
    let rows: { completed_at: string }[] = [];
    if (currentUserId) {
      rows = await db.getAllAsync<{ completed_at: string }>(
        `SELECT completed_at FROM ProgressEntry 
         WHERE completed_at IS NOT NULL 
           AND id NOT IN ('p1','p2','p3','p4','p5','p6','p7','p8','p9','p10','p11','p12','p13','p14')
           AND id NOT LIKE 'seed-%'
           AND (user_id = ? OR user_id IS NULL)`,
        [currentUserId]
      );
    } else {
      rows = await db.getAllAsync<{ completed_at: string }>(
        `SELECT completed_at FROM ProgressEntry 
         WHERE completed_at IS NOT NULL
           AND id NOT IN ('p1','p2','p3','p4','p5','p6','p7','p8','p9','p10','p11','p12','p13','p14')
           AND id NOT LIKE 'seed-%'`
      );
    }

    if (rows && rows.length > 0) {
      for (const row of rows) {
        if (row.completed_at) {
          completionTimestamps.push(row.completed_at);
        }
      }
    }

    // Also include days where the user logged nutrition or water intake
    try {
      const nutritionDates = await db.getAllAsync<{ date_key: string }>(
        `SELECT DISTINCT date_key FROM NutritionEntry WHERE date_key IS NOT NULL`
      );
      for (const row of nutritionDates || []) {
        if (row.date_key) {
          completionTimestamps.push(`${row.date_key}T12:00:00`);
        }
      }
    } catch {}

    try {
      const waterDates = await db.getAllAsync<{ date_key: string }>(
        `SELECT DISTINCT date_key FROM WaterIntakeEntry WHERE date_key IS NOT NULL`
      );
      for (const row of waterDates || []) {
        if (row.date_key) {
          completionTimestamps.push(`${row.date_key}T12:00:00`);
        }
      }
    } catch {}
  } catch {
    // If DB is unavailable or in memory, proceed with store
  }

  // 2. Fetch from workoutHistoryStore
  try {
    const memoryHistory = useWorkoutHistoryStore.getState().history;
    if (memoryHistory && memoryHistory.length > 0) {
      for (const item of memoryHistory) {
        // Exclude mock seed items ('p1' - 'p14')
        if (item.id && ((item.id.startsWith('p') && !item.id.includes('-') && item.id.length <= 4) || item.id.startsWith('seed-'))) {
          continue;
        }
        if (item.completed_at) {
          completionTimestamps.push(item.completed_at);
        }
      }
    }
  } catch {
    // Ignore store error
  }

  return computeStreakFromDates(completionTimestamps, new Date());
}
