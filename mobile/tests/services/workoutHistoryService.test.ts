import {
  deduplicateWorkoutHistory,
  fetchWorkoutHistoryFromStorage,
  persistWorkoutHistoryEntry,
} from '../../src/services/workoutHistoryService';
import { useWorkoutHistoryStore } from '../../src/store/workoutHistoryStore';
import type { WorkoutHistoryItem } from '../../src/types';

describe('workoutHistoryService & store', () => {
  beforeEach(() => {
    useWorkoutHistoryStore.getState().clearHistory();
  });

  describe('deduplicateWorkoutHistory', () => {
    it('returns empty array when given empty list', () => {
      expect(deduplicateWorkoutHistory([])).toEqual([]);
    });

    it('deduplicates exact id matches', () => {
      const items: WorkoutHistoryItem[] = [
        {
          id: 'item-1',
          workout_id: 'w-1',
          workout_title: 'Morning Upper Body',
          completed_at: '2026-10-09T08:00:00Z',
          duration_seconds: 1800,
          calories_burned: 250,
          exercises_completed: 4,
          total_exercises: 4,
          category: 'Strength',
        },
        {
          id: 'item-1',
          workout_id: 'w-1',
          workout_title: 'Morning Upper Body',
          completed_at: '2026-10-09T08:00:00Z',
          duration_seconds: 1800,
          calories_burned: 250,
          exercises_completed: 4,
          total_exercises: 4,
          category: 'Strength',
        },
      ];

      const result = deduplicateWorkoutHistory(items);
      expect(result).toHaveLength(1);
      expect(result[0]?.id).toBe('item-1');
    });

    it('fuzzy merges duplicate submissions generated within the same minute', () => {
      const memoryEntry: WorkoutHistoryItem = {
        id: 'hist-123',
        workout_id: 'custom-routine-1',
        workout_title: 'Full Body Blast',
        completed_at: '2026-10-09T10:00:05.123Z',
        duration_seconds: 2400,
        calories_burned: 340,
        exercises_completed: 5,
        total_exercises: 5,
        category: 'Custom',
      };

      const sqliteEntry: WorkoutHistoryItem = {
        id: 'write-queue-999',
        workout_id: 'custom-routine-1',
        workout_title: 'Workout', // un-enriched title from raw db
        completed_at: '2026-10-09T10:00:08.456Z',
        duration_seconds: 2400,
        calories_burned: 340,
        exercises_completed: 0,
        total_exercises: 0,
      };

      const result = deduplicateWorkoutHistory([memoryEntry, sqliteEntry]);
      expect(result).toHaveLength(1);
      // Keeps the richer metadata from memoryEntry
      expect(result[0]?.workout_title).toBe('Full Body Blast');
      expect(result[0]?.exercises_completed).toBe(5);
      expect(result[0]?.total_exercises).toBe(5);
    });

    it('sorts multiple workout entries descending by completed_at', () => {
      const items: WorkoutHistoryItem[] = [
        {
          id: 'old',
          workout_id: 'w-old',
          workout_title: 'Leg Day',
          completed_at: '2026-10-05T08:00:00Z',
          duration_seconds: 2000,
          calories_burned: 280,
          exercises_completed: 4,
          total_exercises: 4,
        },
        {
          id: 'newest',
          workout_id: 'w-new',
          workout_title: 'HIIT Cardio',
          completed_at: '2026-10-09T12:00:00Z',
          duration_seconds: 1200,
          calories_burned: 200,
          exercises_completed: 3,
          total_exercises: 3,
        },
        {
          id: 'middle',
          workout_id: 'w-mid',
          workout_title: 'Arm Sculpt',
          completed_at: '2026-10-07T09:00:00Z',
          duration_seconds: 1500,
          calories_burned: 190,
          exercises_completed: 4,
          total_exercises: 4,
        },
      ];

      const sorted = deduplicateWorkoutHistory(items);
      expect(sorted[0]?.id).toBe('newest');
      expect(sorted[1]?.id).toBe('middle');
      expect(sorted[2]?.id).toBe('old');
    });
  });

  describe('useWorkoutHistoryStore', () => {
    it('initializes with empty history and isLoading = false', () => {
      const state = useWorkoutHistoryStore.getState();
      expect(state.history).toEqual([]);
      expect(state.isLoading).toBe(false);
    });

    it('adds entry and deduplicates in state', () => {
      const store = useWorkoutHistoryStore.getState();
      const entry: WorkoutHistoryItem = {
        id: 'test-1',
        workout_id: 'w-1',
        workout_title: 'Core Strength',
        completed_at: '2026-10-09T14:00:00Z',
        duration_seconds: 900,
        calories_burned: 120,
        exercises_completed: 3,
        total_exercises: 3,
      };

      store.addHistoryEntry(entry);
      expect(useWorkoutHistoryStore.getState().history).toHaveLength(1);
      expect(useWorkoutHistoryStore.getState().history[0]?.id).toBe('test-1');

      // Adding the same entry again does not create a duplicate
      store.addHistoryEntry(entry);
      expect(useWorkoutHistoryStore.getState().history).toHaveLength(1);
    });

    it('setHistory sets deduplicated array', () => {
      const store = useWorkoutHistoryStore.getState();
      const entries: WorkoutHistoryItem[] = [
        {
          id: 'a',
          workout_id: 'wa',
          workout_title: 'A',
          completed_at: '2026-10-09T08:00:00Z',
          duration_seconds: 600,
          calories_burned: 80,
          exercises_completed: 2,
          total_exercises: 2,
        },
        {
          id: 'a',
          workout_id: 'wa',
          workout_title: 'A',
          completed_at: '2026-10-09T08:00:00Z',
          duration_seconds: 600,
          calories_burned: 80,
          exercises_completed: 2,
          total_exercises: 2,
        },
      ];

      store.setHistory(entries);
      expect(useWorkoutHistoryStore.getState().history).toHaveLength(1);
    });

    it('clears history correctly', () => {
      const store = useWorkoutHistoryStore.getState();
      store.addHistoryEntry({
        id: 'to-clear',
        workout_id: 'w',
        workout_title: 'Workout',
        completed_at: '2026-10-09T08:00:00Z',
        duration_seconds: 600,
        calories_burned: 80,
        exercises_completed: 1,
        total_exercises: 1,
      });
      expect(useWorkoutHistoryStore.getState().history).toHaveLength(1);

      store.clearHistory();
      expect(useWorkoutHistoryStore.getState().history).toHaveLength(0);
    });
  });

  describe('persistWorkoutHistoryEntry & fetchWorkoutHistoryFromStorage', () => {
    it('persists and fetches workout entries safely', async () => {
      const entry: WorkoutHistoryItem = {
        id: `persist-test-${Date.now()}`,
        workout_id: 'persisted-workout',
        workout_title: 'Chest & Back Power',
        completed_at: '2026-10-09T11:00:00Z',
        duration_seconds: 2700,
        calories_burned: 420,
        exercises_completed: 6,
        total_exercises: 6,
        category: 'Strength',
      };

      await persistWorkoutHistoryEntry(entry);
      const fetched = await fetchWorkoutHistoryFromStorage();
      expect(Array.isArray(fetched)).toBe(true);
    });
  });
});
