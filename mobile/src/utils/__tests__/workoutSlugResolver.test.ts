import { resolveExerciseSlug, EXERCISE_SLUG_ALIASES } from '../workoutSlugResolver';

describe('workoutSlugResolver', () => {
  it('resolves Barbell Back Squats and its variations to squat', () => {
    expect(resolveExerciseSlug('barbell-squat', 'Barbell Back Squats', 'Legs')).toBe('squat');
    expect(resolveExerciseSlug(undefined, 'Barbell Back Squats', 'Legs')).toBe('squat');
    expect(resolveExerciseSlug('barbell-back-squats')).toBe('squat');
    expect(resolveExerciseSlug('back-squat')).toBe('squat');
  });

  it('resolves Barbell Bent-Over Row and its variations to barbell-row', () => {
    expect(resolveExerciseSlug('bent-over-row', 'Barbell Bent-Over Row', 'Back')).toBe('barbell-row');
    expect(resolveExerciseSlug(undefined, 'Barbell Bent-Over Row', 'Back')).toBe('barbell-row');
    expect(resolveExerciseSlug('barbell-bent-over-row')).toBe('barbell-row');
    expect(resolveExerciseSlug('bent-over-rows')).toBe('barbell-row');
  });

  it('resolves Competition Bench Press and Flat Barbell Bench Press to bench-press', () => {
    expect(resolveExerciseSlug('bench-press', 'Competition Bench Press', 'Chest')).toBe('bench-press');
    expect(resolveExerciseSlug(undefined, 'Competition Bench Press', 'Chest')).toBe('bench-press');
    expect(resolveExerciseSlug(undefined, 'Flat Barbell Bench Press', 'Chest')).toBe('bench-press');
  });

  it('resolves Romanian Deadlifts to romanian-deadlift', () => {
    expect(resolveExerciseSlug('deadlift', 'Romanian Deadlifts', 'Hamstrings')).toBe('romanian-deadlift');
    expect(resolveExerciseSlug(undefined, 'Romanian Deadlifts', 'Legs')).toBe('romanian-deadlift');
  });

  it('resolves Standing Overhead Press to overhead-press', () => {
    expect(resolveExerciseSlug('overhead-press', 'Standing Overhead Press', 'Shoulders')).toBe('overhead-press');
    expect(resolveExerciseSlug(undefined, 'Standing Overhead Press', 'Shoulders')).toBe('overhead-press');
  });

  it('resolves missing slugs from aiWorkoutGenerator', () => {
    expect(resolveExerciseSlug('core-plank', 'Plank Variations', 'Core')).toBe('plank');
    expect(resolveExerciseSlug('cable-lat-pulldown', 'Face Pulls', 'Shoulders')).toBe('face-pull');
    expect(resolveExerciseSlug('cable-lat-pulldown', 'Lat Pulldowns', 'Back')).toBe('lat-pulldown');
    expect(resolveExerciseSlug('dumbbell-curl', 'Hammer Curls', 'Arms')).toBe('hammer-curl');
    expect(resolveExerciseSlug('dumbbell-curl', 'Barbell Bicep Curls', 'Arms')).toBe('ez-bar-curl');
  });

  it('resolves unknown or plan slugs via category fallback', () => {
    expect(resolveExerciseSlug('custom-plan-12345', 'Hypertrophy Split', 'Legs')).toBe('squat');
    expect(resolveExerciseSlug('custom-plan-12345', 'Chest Day', 'Chest')).toBe('bench-press');
    expect(resolveExerciseSlug('custom-plan-12345', 'Back Blast', 'Back')).toBe('barbell-row');
    expect(resolveExerciseSlug('custom-plan-12345', 'Arm Focus', 'Arms')).toBe('bicep-curl');
  });

  it('has valid alias entries in EXERCISE_SLUG_ALIASES', () => {
    expect(EXERCISE_SLUG_ALIASES['barbell-squat']).toBe('squat');
    expect(EXERCISE_SLUG_ALIASES['bent-over-row']).toBe('barbell-row');
    expect(EXERCISE_SLUG_ALIASES['core-plank']).toBe('plank');
    expect(EXERCISE_SLUG_ALIASES['cable-lat-pulldown']).toBe('lat-pulldown');
    expect(EXERCISE_SLUG_ALIASES['dumbbell-curl']).toBe('bicep-curl');
  });
});
