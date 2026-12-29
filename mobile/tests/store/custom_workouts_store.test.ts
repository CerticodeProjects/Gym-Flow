import { getDatabase, resetDatabase, closeDatabase } from '../../src/db/connection';
import { apiClient } from '../../src/api/client';
import { useCustomWorkoutsStore, CustomRoutineWorkout } from '../../src/store/customWorkoutsStore';

const makeRoutine = (id: string, title: string): CustomRoutineWorkout => ({
  id,
  title,
  slug: id,
  category: 'Chest',
  difficulty: 'intermediate',
  source: 'local',
  duration_minutes: 45,
  calories: 320,
  sets: 4,
  reps: 10,
  sets_reps: '1 Exercise',
  image_url: '',
  description: 'Bench press routine',
  equipment: 'Barbell',
  primaryMuscle: 'Chest',
  secondaryMuscles: ['Triceps'],
  exerciseType: 'strength',
  completion_percentage: 0,
  is_favorite: false,
  isCustomRoutine: true,
  routineExercises: [
    {
      id: 'ex-1',
      title: 'Barbell Bench Press',
      slug: 'bench-press',
      category: 'Chest',
      equipment: 'Barbell',
      difficulty: 'Intermediate',
      preferredSets: 4,
      preferredReps: '10 reps',
      restTimeSeconds: 90,
      tips: 'Control the bar.',
      duration_minutes: 15,
      calories: 120,
    },
  ],
});

describe('useCustomWorkoutsStore per-user persistence & sync', () => {
  beforeEach(async () => {
    await resetDatabase('test_custom_workouts.db');
    await getDatabase('test_custom_workouts.db');
    useCustomWorkoutsStore.getState().clearForLogout();
    jest.restoreAllMocks();
  });

  afterEach(async () => {
    await closeDatabase();
  });

  it('isolates created workouts per user account across logout/login in SQLite', async () => {
    // Offline fallback test (simulate API unreachable)
    jest.spyOn(apiClient, 'get').mockRejectedValue(new Error('offline'));
    jest.spyOn(apiClient, 'post').mockRejectedValue(new Error('offline'));
    jest.spyOn(apiClient, 'patch').mockRejectedValue(new Error('offline'));
    jest.spyOn(apiClient, 'delete').mockRejectedValue(new Error('offline'));

    // User 101 creates a custom routine
    await useCustomWorkoutsStore.getState().hydrateForUser(101);
    useCustomWorkoutsStore.getState().addCustomWorkout(makeRoutine('custom-u101', 'Upper Power'));
    await new Promise((r) => setTimeout(r, 50));

    expect(useCustomWorkoutsStore.getState().customWorkouts).toHaveLength(1);

    // User 101 logs out -> memory cleared
    useCustomWorkoutsStore.getState().clearForLogout();
    expect(useCustomWorkoutsStore.getState().customWorkouts).toHaveLength(0);

    // User 202 logs in -> must NOT see User 101's workouts
    await useCustomWorkoutsStore.getState().hydrateForUser(202);
    expect(useCustomWorkoutsStore.getState().customWorkouts).toHaveLength(0);

    // User 202 creates their own workout
    useCustomWorkoutsStore.getState().addCustomWorkout(makeRoutine('custom-u202', 'Leg Hypertrophy'));
    await new Promise((r) => setTimeout(r, 50));
    expect(useCustomWorkoutsStore.getState().customWorkouts).toHaveLength(1);
    expect(useCustomWorkoutsStore.getState().customWorkouts[0]?.title).toBe('Leg Hypertrophy');

    // Switch back to User 101 -> restores User 101's workout from SQLite
    useCustomWorkoutsStore.getState().clearForLogout();
    await useCustomWorkoutsStore.getState().hydrateForUser(101);
    expect(useCustomWorkoutsStore.getState().customWorkouts).toHaveLength(1);
    expect(useCustomWorkoutsStore.getState().customWorkouts[0]?.title).toBe('Upper Power');
  });

  it('persists archive/unarchive/delete state and syncs with backend API', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({ data: { success: true } } as any);
    const patchSpy = jest.spyOn(apiClient, 'patch').mockResolvedValue({ data: { success: true } } as any);
    const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValue({ data: { success: true } } as any);
    jest.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, data: [], archived: [] },
    } as any);

    await useCustomWorkoutsStore.getState().hydrateForUser(55);
    useCustomWorkoutsStore.getState().addCustomWorkout(makeRoutine('custom-sync-1', 'Push Day'));
    await new Promise((r) => setTimeout(r, 50));
    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/member/custom-workouts',
      expect.objectContaining({ client_id: 'custom-sync-1', title: 'Push Day' })
    );

    useCustomWorkoutsStore.getState().archiveCustomWorkout('custom-sync-1');
    await new Promise((r) => setTimeout(r, 50));
    expect(useCustomWorkoutsStore.getState().customWorkouts).toHaveLength(0);
    expect(useCustomWorkoutsStore.getState().archivedWorkouts).toHaveLength(1);
    expect(patchSpy).toHaveBeenCalledWith(
      '/api/v1/member/custom-workouts/custom-sync-1/archive',
      { is_archived: true }
    );

    useCustomWorkoutsStore.getState().removeArchivedWorkout('custom-sync-1');
    await new Promise((r) => setTimeout(r, 50));
    expect(useCustomWorkoutsStore.getState().archivedWorkouts).toHaveLength(0);
    expect(deleteSpy).toHaveBeenCalledWith('/api/v1/member/custom-workouts/custom-sync-1');
  });
});
