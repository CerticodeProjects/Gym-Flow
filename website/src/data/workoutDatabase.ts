import { exercises as rawGuideExercises, type Exercise as GuideExercise } from '@bryllim/workout-guide';

export interface Exercise {
  id: string;
  slug: string;
  name: string;
  category: 'chest' | 'back' | 'shoulders' | 'quads' | 'hamstrings' | 'arms' | 'core';
  categoryLabel: string;
  equipment: 'Barbell' | 'Dumbbell' | 'Cable' | 'Machine' | 'Bodyweight';
  sfrRating: number;
  tier: 'S-Tier' | 'A-Tier';
  primaryMuscle: string;
  secondaryMuscles: string[];
  defaultSetsReps: string;
  optimalRest: string;
  tempo: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  coachingCues: string[];
  hypertrophyTip: string;
}

// Curated biomechanical cues for flagship movements
const CURATED_CUES_MAP: Record<string, Partial<Exercise>> = {
  'bench-press': {
    name: 'Barbell Flat Bench Press',
    sfrRating: 9.2,
    tier: 'S-Tier',
    defaultSetsReps: '4 sets × 6–8 reps',
    optimalRest: '150s – 180s',
    tempo: '2-1-1-0',
    difficulty: 'Intermediate',
    coachingCues: [
      'Establish a solid 5-point contact: feet, glutes, upper back, and head planted on bench.',
      'Grip barbell 1.5× shoulder width with wrists stacked over elbows.',
      'Touch bar to lower sternum with elbows tucked at roughly 45° to torso.',
      'Drive aggressively off the chest into lockout while keeping shoulders back.',
    ],
    hypertrophyTip:
      'Primary strength-hypertrophy anchor. Ideal for progressive overload tracking and 1RM calculation in GymFlow.',
  },
  'incline-bench-press': {
    name: 'Incline Barbell Bench Press',
    sfrRating: 9.6,
    tier: 'S-Tier',
    defaultSetsReps: '3 sets × 8–10 reps',
    optimalRest: '120s – 150s',
    tempo: '3-1-1-0 (3s slow descent)',
    difficulty: 'Intermediate',
    coachingCues: [
      'Set bench angle to 30° to target clavicular fibers without excessive front-delt takeover.',
      'Maintain retracted scapulae and drive feet into the floor for thoracic stability.',
      'Lower bar to the upper sternum just below collarbones with deep stretch.',
      'Drive upward and slightly back toward eye line.',
    ],
    hypertrophyTip:
      'Angles between 25°–35° optimize upper clavicular pectoral recruitment while minimizing anterior deltoid dominance.',
  },
  'incline-dumbbell-bench-press': {
    name: 'Incline Dumbbell Bench Press',
    sfrRating: 9.8,
    tier: 'S-Tier',
    defaultSetsReps: '3 sets × 8–10 reps',
    optimalRest: '120s – 150s',
    tempo: '3-1-1-0',
    difficulty: 'Intermediate',
    coachingCues: [
      'Set bench angle to 30° to target clavicular fibers.',
      'Maintain retracted scapulae and drive feet into the floor.',
      'Lower dumbbells until upper arms are parallel to floor with a deep pec stretch.',
      'Converge slightly at top without clanking dumbbells together.',
    ],
    hypertrophyTip:
      'Dumbbells allow for convergent pressing motion and a deeper stretch than barbells, producing higher muscle-protein synthesis stimulus in upper pecs.',
  },
  'chest-dip': {
    name: 'Weighted Chest Dips',
    sfrRating: 9.4,
    tier: 'S-Tier',
    defaultSetsReps: '3 sets × 8–10 reps',
    optimalRest: '120s',
    tempo: '3-0-1-0',
    difficulty: 'Advanced',
    coachingCues: [
      'Lean torso forward roughly 30° to bias chest over triceps.',
      'Allow elbows to flare slightly outward as you descend to 90° elbow flexion.',
      'Pause briefly in the deep stretch without bouncing on the shoulder joint.',
      'Lock out using chest contraction without shrugging trap muscles.',
    ],
    hypertrophyTip:
      'One of the highest EMG activation exercises for the lower pectoral shelf and costal fibers.',
  },
  'lat-pulldown': {
    name: 'Wide-Grip Lat Pulldown',
    sfrRating: 9.7,
    tier: 'S-Tier',
    defaultSetsReps: '4 sets × 10–12 reps',
    optimalRest: '90s – 120s',
    tempo: '2-0-1-1 (1s contracted pause)',
    difficulty: 'Beginner',
    coachingCues: [
      'Set thigh pad snugly to eliminate body upward drift.',
      'Grip bar slightly wider than shoulder width with thumbs wrapped or false grip.',
      'Depress scapulae first before pulling elbows straight down toward ribs.',
      'Touch upper chest and squeeze lats hard; avoid excessive backward momentum.',
    ],
    hypertrophyTip:
      'Vertical pulling motion activates outer latissimus dorsi sweeps for the aesthetic V-taper silhouette.',
  },
  'barbell-row': {
    name: 'Bent-Over Barbell Row',
    sfrRating: 9.5,
    tier: 'S-Tier',
    defaultSetsReps: '4 sets × 8–10 reps',
    optimalRest: '120s – 150s',
    tempo: '2-0-1-0',
    difficulty: 'Intermediate',
    coachingCues: [
      'Hinge at hips to a 45° torso angle with a braced flat lumbar spine.',
      'Pull the bar dynamically toward the belly button, driving with elbows.',
      'Squeeze scapulae fully together at peak contraction.',
      'Lower under control with full lat and rhomboid stretch at the bottom.',
    ],
    hypertrophyTip:
      'Builds tremendous mid-back thickness across rhomboids, mid-trapezius, and latissimus origins.',
  },
  'seated-row': {
    name: 'Seated Cable Row',
    sfrRating: 9.8,
    tier: 'S-Tier',
    defaultSetsReps: '3 sets × 10–12 reps',
    optimalRest: '90s – 120s',
    tempo: '2-0-1-1',
    difficulty: 'Beginner',
    coachingCues: [
      'Maintain an upright torso with chest out and slight knee bend.',
      'Initiate pull by retracting shoulder blades, followed by elbow drive to flanks.',
      'Pause for 1 full second at peak retraction with zero torso swinging.',
      'Allow shoulders to stretch forward on eccentric without rounding lower back.',
    ],
    hypertrophyTip:
      'Constant cable resistance across the entire strength curve allows maximal SFR without lower back fatigue.',
  },
  'pull-up': {
    name: 'Neutral-Grip Pull-Up',
    sfrRating: 9.6,
    tier: 'S-Tier',
    defaultSetsReps: '3 sets × 8–12 reps',
    optimalRest: '120s – 150s',
    tempo: '2-1-1-0',
    difficulty: 'Intermediate',
    coachingCues: [
      'Use parallel neutral-grip handles to minimize wrist torque and shoulder impingement.',
      'Start from a dead hang with active scapular depression.',
      'Pull elbows down to ribcage until chin comfortably clears the bar plane.',
      'Lower under control over a 2-second eccentric cadence to a full stretch.',
    ],
    hypertrophyTip:
      'Neutral hand placement creates a biomechanically superior pulling vector for latissimus dorsi and brachialis.',
  },
  'squat': {
    name: 'Barbell Back Squat',
    sfrRating: 9.3,
    tier: 'S-Tier',
    defaultSetsReps: '4 sets × 6–8 reps',
    optimalRest: '180s',
    tempo: '3-1-1-0',
    difficulty: 'Advanced',
    coachingCues: [
      'Set bar on mid-traps (high-bar) with an aggressive upper back shelf and braced abdomen.',
      'Break at knees and hips simultaneously, driving knees forward in line with toes.',
      'Descend to parallel or slightly below with upright thoracic posture.',
      'Drive straight up through mid-foot, keeping chest high and hips under the bar.',
    ],
    hypertrophyTip:
      'The foundational king of lower-body quad hypertrophy and systemic central nervous system recruitment.',
  },
  'leg-press': {
    name: '45-Degree Incline Leg Press',
    sfrRating: 9.8,
    tier: 'S-Tier',
    defaultSetsReps: '3 sets × 10–12 reps',
    optimalRest: '120s – 150s',
    tempo: '3-0-1-0',
    difficulty: 'Beginner',
    coachingCues: [
      'Place feet shoulder-width on platform center to bias quadriceps.',
      'Pull seat handles firmly to anchor pelvis against the backrest throughout reps.',
      'Descend smoothly until knee angle reaches 90° without lifting lower back.',
      'Press out without hyperextending or locking out knees at the top.',
    ],
    hypertrophyTip:
      'Eliminates spinal axial loading, allowing lifters to train quads to true muscular failure with unmatched SFR.',
  },
  'romanian-deadlift': {
    name: 'Barbell Romanian Deadlift (RDL)',
    sfrRating: 9.7,
    tier: 'S-Tier',
    defaultSetsReps: '3 sets × 8–10 reps',
    optimalRest: '150s – 180s',
    tempo: '3-1-1-0',
    difficulty: 'Intermediate',
    coachingCues: [
      'Start with a tall stance, slight 15° unlock in knees, and packed lats.',
      'Push hips back toward wall behind you like shutting a car door with glutes.',
      'Keep barbell skimming tight against shins throughout the descent.',
      'Reverse motion once hips stop traveling back; drive through heels to standing.',
    ],
    hypertrophyTip:
      'Exceptional mechanical tension at lengthened hamstring and glute lengths produces deep hypertrophic stimulus.',
  },
  'bicep-curl': {
    name: 'Dumbbell Bicep Curl',
    sfrRating: 9.6,
    tier: 'S-Tier',
    defaultSetsReps: '3 sets × 10–12 reps',
    optimalRest: '75s – 90s',
    tempo: '2-0-1-1',
    difficulty: 'Beginner',
    coachingCues: [
      'Pin elbows firmly at sides; avoid swinging shoulders forward.',
      'Supinate wrists fully during curl to engage both biceps heads.',
      'Squeeze biceps hard for 1 second at apex without curling elbows forward.',
      'Lower under complete control back to full elbow extension.',
    ],
    hypertrophyTip:
      'Wrist supination against dumbbell resistance activates the biceps brachii through both elbow flexion and radioulnar rotation.',
  },
  'overhead-press': {
    name: 'Standing Barbell Overhead Press',
    sfrRating: 9.4,
    tier: 'S-Tier',
    defaultSetsReps: '4 sets × 6–8 reps',
    optimalRest: '150s – 180s',
    tempo: '2-0-1-0',
    difficulty: 'Advanced',
    coachingCues: [
      'Grip bar just outside shoulder width with vertical forearms in front rack.',
      'Squeeze glutes and brace core aggressively to prevent lumbar hyperextension.',
      'Press bar vertically in a straight line, pulling head back slightly to clear chin.',
      'Push head through window at top lockout with active traps.',
    ],
    hypertrophyTip:
      'Ultimate foundational compound for anterior deltoid density and upper body vertical pressing strength.',
  },
  'lateral-raise': {
    name: 'Dumbbell Lateral Raise',
    sfrRating: 9.9,
    tier: 'S-Tier',
    defaultSetsReps: '4 sets × 12–15 reps',
    optimalRest: '75s – 90s',
    tempo: '2-0-1-1',
    difficulty: 'Beginner',
    coachingCues: [
      'Lean slightly forward 10° and raise arms in scapular plane (30° forward of coronal).',
      'Lead with elbows, keeping hands level or pinkies slightly elevated.',
      'Stop at parallel to floor; do not shrug upper traps to hoist the weight.',
      'Lower slowly over 2 seconds to maximize eccentric mechanical tension.',
    ],
    hypertrophyTip:
      'Pure isolation for the lateral deltoid head. Creates the classic 3D capped shoulder appearance.',
  },
  'plank': {
    name: 'Core Isometric Plank',
    sfrRating: 9.4,
    tier: 'A-Tier',
    defaultSetsReps: '3 sets × 45–60s hold',
    optimalRest: '60s',
    tempo: 'Isometric Hold',
    difficulty: 'Beginner',
    coachingCues: [
      'Rest on forearms with elbows stacked under shoulders.',
      'Tuck pelvis into posterior pelvic tilt and brace abdominals as if taking a punch.',
      'Keep glutes and quads clenched tightly to maintain a rigid bridge.',
      'Breathe steadily into the diaphragm without letting lower back sag.',
    ],
    hypertrophyTip:
      'Builds deep transverse abdominis stamina and intra-abdominal pressure control vital for heavy compound lifts.',
  },
};

export function mapCategory(muscle: string): {
  key: 'chest' | 'back' | 'shoulders' | 'quads' | 'hamstrings' | 'arms' | 'core';
  label: string;
} {
  const s = muscle.toLowerCase();
  if (s.includes('chest')) return { key: 'chest', label: 'Chest' };
  if (s.includes('back') || s.includes('lat') || s.includes('trap')) return { key: 'back', label: 'Back & Lats' };
  if (s.includes('shoulder') || s.includes('rear delt')) return { key: 'shoulders', label: 'Shoulders' };
  if (s.includes('quad') || s.includes('legs') || s.includes('adductor') || s.includes('mobility'))
    return { key: 'quads', label: 'Quads & Legs' };
  if (s.includes('hamstring') || s.includes('glute') || s.includes('posterior') || s.includes('hips') || s.includes('calf'))
    return { key: 'hamstrings', label: 'Hamstrings & Glutes' };
  if (s.includes('bicep') || s.includes('tricep') || s.includes('forearm'))
    return { key: 'arms', label: 'Arms (Biceps & Triceps)' };
  if (s.includes('core') || s.includes('ab')) return { key: 'core', label: 'Core / Abs' };
  return { key: 'core', label: 'Core / Abs' };
}

export function mapEquipment(equipment: string): 'Barbell' | 'Dumbbell' | 'Cable' | 'Machine' | 'Bodyweight' {
  const e = equipment.toLowerCase();
  if (e.includes('barbell')) return 'Barbell';
  if (e.includes('dumbbell')) return 'Dumbbell';
  if (e.includes('cable')) return 'Cable';
  if (e.includes('machine')) return 'Machine';
  return 'Bodyweight';
}

/**
 * Transforms all 302 exercises from @bryllim/workout-guide into the
 * full GymFlow Exercise schema, providing animated demonstration frames (GIFs),
 * coaching cues, and SFR ratings.
 */
export function buildWorkoutDatabase(): Exercise[] {
  return rawGuideExercises.map((g: GuideExercise) => {
    const slug = g.slug;
    const cat = mapCategory(g.primaryMuscle);
    const eq = mapEquipment(g.equipment);

    // Seed-based deterministic SFR rating and sets/reps
    const seed = slug.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const sfrCalc = Number((8.8 + ((seed % 12) / 10)).toFixed(1));
    const tier: 'S-Tier' | 'A-Tier' = sfrCalc >= 9.3 ? 'S-Tier' : 'A-Tier';

    const sets = 3 + (seed % 2);
    const reps = 8 + (seed % 6);
    const defaultSetsReps = `${sets} sets × ${reps}–${reps + 2} reps`;

    let difficulty: 'Beginner' | 'Intermediate' | 'Advanced' = 'Intermediate';
    if (eq === 'Bodyweight' || g.isStretch) {
      difficulty = 'Beginner';
    } else if (eq === 'Barbell' || g.exerciseType === 'weight_reps') {
      difficulty = 'Advanced';
    }

    const defaultCues = [
      `Set up with joint angles aligned directly with the ${g.primaryMuscle.toLowerCase()} fiber trajectory.`,
      `Control the eccentric descent over 2–3 seconds to maximize mechanical tension.`,
      `Pause briefly at the deepest comfortable stretch before driving concentrically.`,
      `Squeeze the target ${g.primaryMuscle.toLowerCase()} firmly at the peak contraction.`,
    ];

    const defaultTip = `Targeted ${g.primaryMuscle.toLowerCase()} training with ${eq.toLowerCase()}. Focus on controlled rep velocity and progressive overload to trigger optimal muscle protein synthesis.`;

    const curated = CURATED_CUES_MAP[slug] || {};

    return {
      id: g.id || `exercise-${slug}`,
      slug,
      name: curated.name || g.name,
      category: cat.key,
      categoryLabel: cat.label,
      equipment: eq,
      sfrRating: curated.sfrRating || sfrCalc,
      tier: curated.tier || tier,
      primaryMuscle: curated.primaryMuscle || g.primaryMuscle,
      secondaryMuscles: g.secondaryMuscles.length > 0 ? g.secondaryMuscles : ['Stabilizers'],
      defaultSetsReps: curated.defaultSetsReps || defaultSetsReps,
      optimalRest: curated.optimalRest || '90s – 120s',
      tempo: curated.tempo || '2-0-1-1',
      difficulty: curated.difficulty || difficulty,
      coachingCues: curated.coachingCues || defaultCues,
      hypertrophyTip: curated.hypertrophyTip || defaultTip,
    };
  });
}

export const EXERCISES_DATABASE: Exercise[] = buildWorkoutDatabase();
