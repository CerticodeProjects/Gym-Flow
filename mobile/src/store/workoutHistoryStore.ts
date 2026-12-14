import { create } from 'zustand';
import type { WorkoutHistoryItem } from '../types';
import {
  fetchWorkoutHistoryFromStorage,
  persistWorkoutHistoryEntry,
  deduplicateWorkoutHistory,
} from '../services/workoutHistoryService';

export type { WorkoutHistoryItem };

interface WorkoutHistoryState {
  history: WorkoutHistoryItem[];
  isLoading: boolean;
  addHistoryEntry: (entry: WorkoutHistoryItem) => void;
  setHistory: (history: WorkoutHistoryItem[]) => void;
  loadHistory: (forceRefresh?: boolean) => Promise<WorkoutHistoryItem[]>;
  clearHistory: () => void;
}

export const useWorkoutHistoryStore = create<WorkoutHistoryState>((set, get) => ({
  history: [],
  isLoading: false,

  addHistoryEntry: (entry) => {
    set((state) => ({
      history: deduplicateWorkoutHistory([entry, ...state.history]),
    }));
    // Persist to SQLite ProgressEntry so it survives app restarts
    persistWorkoutHistoryEntry(entry).catch(() => {});
  },

  setHistory: (history) => {
    set({
      history: deduplicateWorkoutHistory(history),
    });
  },

  loadHistory: async (forceRefresh = false) => {
    // Only show loading indicator if current list is empty to prevent UI flickers
    if (get().history.length === 0) {
      set({ isLoading: true });
    }

    try {
      const stored = await fetchWorkoutHistoryFromStorage(forceRefresh);
      const merged = deduplicateWorkoutHistory([...get().history, ...stored]);
      set({ history: merged, isLoading: false });
      return merged;
    } catch {
      set({ isLoading: false });
      return get().history;
    }
  },

  clearHistory: () => set({ history: [] }),
}));
