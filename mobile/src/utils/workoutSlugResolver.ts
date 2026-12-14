/**
 * Workout and Exercise Slug Resolver
 * Maps exercise titles, slugs, and categories to offline @bryllim/workout-guide asset frames.
 * Ensures an illustration is always resolved and never falls back to an empty placeholder.
 */

export const EXERCISE_SLUG_ALIASES: Record<string, string> = {
  // Squat variations
  'barbell-squat': 'squat',
  'barbell-squats': 'squat',
  'barbell-back-squat': 'squat',
  'barbell-back-squats': 'squat',
  'back-squat': 'squat',
  'back-squats': 'squat',
  'free-squats': 'squat',
  'back-squat-barbell': 'squat',

  // Row variations
  'bent-over-row': 'barbell-row',
  'bent-over-rows': 'barbell-row',
  'barbell-bent-over-row': 'barbell-row',
  'barbell-bent-over-rows': 'barbell-row',
  'dumbbell-row': 'one-arm-dumbbell-row',
  'dumbbell-rows': 'one-arm-dumbbell-row',
  'dumbbell-single-arm-rows': 'one-arm-dumbbell-row',
  'single-arm-dumbbell-rows': 'one-arm-dumbbell-row',
  'single-arm-dumbbell-row': 'one-arm-dumbbell-row',
  'seated-cable-rows': 'seated-row',
  'seated-cable-row': 'seated-row',
  'cable-row': 'seated-row',
  'cable-rows': 'seated-row',

  // Bench / Chest variations
  'competition-bench-press': 'bench-press',
  'flat-barbell-bench-press': 'bench-press',
  'flat-bench-press': 'bench-press',
  'barbell-bench-press': 'bench-press',

  // Overhead / Shoulder press
  'standing-overhead-press': 'overhead-press',
  'standing-barbell-press': 'overhead-press',
  'military-press': 'overhead-press',
  'shoulder-press': 'overhead-press',
  'barbell-overhead-press': 'overhead-press',

  // Deadlift variations
  'romanian-deadlifts': 'romanian-deadlift',
  'barbell-romanian-deadlift': 'romanian-deadlift',
  'rdl': 'romanian-deadlift',
  'deadlifts': 'deadlift',

  // Arm / Bicep / Tricep variations
  'dumbbell-curl': 'bicep-curl',
  'dumbbell-curls': 'bicep-curl',
  'bicep-curls': 'bicep-curl',
  'barbell-bicep-curls': 'ez-bar-curl',
  'barbell-bicep-curl': 'ez-bar-curl',
  'barbell-curl': 'ez-bar-curl',
  'barbell-curls': 'ez-bar-curl',
  'incline-dumbbell-curls': 'incline-dumbbell-curl',
  'hammer-curls': 'hammer-curl',
  'tricep-rope-pushdowns': 'rope-tricep-pushdown',
  'tricep-rope-pushdown': 'rope-tricep-pushdown',
  'rope-pushdown': 'rope-tricep-pushdown',
  'tricep-pushdowns': 'tricep-pushdown',
  'cable-pushdown': 'tricep-pushdown',
  'tricep-pushdown': 'tricep-pushdown',

  // Pulldown / Lat variations
  'cable-lat-pulldown': 'lat-pulldown',
  'lat-pulldowns': 'lat-pulldown',
  'pulldown': 'lat-pulldown',
  'pulldowns': 'lat-pulldown',

  // Core / Plank
  'core-plank': 'plank',
  'plank-variations': 'plank',
  'planks': 'plank',
  'hanging-leg-raises': 'hanging-leg-raise',
  'cable-woodchops': 'cable-woodchop',
  'cable-woodchop': 'cable-woodchop',

  // Delts / Raises
  'lateral-raises': 'lateral-raise',
  'dumbbell-front-raise': 'front-raise',
  'front-raises': 'front-raise',
  'face-pulls': 'face-pull',

  // Calves
  'calf-raises': 'standing-calf-raise',
  'standing-calf-raises': 'standing-calf-raise',
  'standing-calf-raise': 'standing-calf-raise',

  // Lunges
  'lunge': 'walking-lunge',
  'lunges': 'walking-lunge',
  'walking-lunges': 'walking-lunge',

  // Pull-up
  'pull-ups': 'pull-up',
  'weighted-pull-ups': 'weighted-pull-up',
  'chin-ups': 'chin-up',

  // Cardio / Recovery
  'battle-ropes-or-rowing': 'battle-ropes',
  'battle-rope': 'battle-ropes',
  'foam-rolling': 'worlds-greatest-stretch',
  'dynamic-stretching': 'worlds-greatest-stretch',
  'light-walking-or-yoga': 'walking',
};

/**
 * Category-based defaults guaranteed to have clean illustrations.
 */
export const CATEGORY_FALLBACK_SLUGS: Record<string, string> = {
  legs: 'squat',
  leg: 'squat',
  quads: 'squat',
  quad: 'squat',
  hamstrings: 'romanian-deadlift',
  hamstring: 'romanian-deadlift',
  calves: 'standing-calf-raise',
  calf: 'standing-calf-raise',
  glutes: 'hip-thrust',
  glute: 'hip-thrust',
  chest: 'bench-press',
  back: 'barbell-row',
  lats: 'lat-pulldown',
  shoulders: 'overhead-press',
  shoulder: 'overhead-press',
  delts: 'overhead-press',
  arms: 'bicep-curl',
  arm: 'bicep-curl',
  biceps: 'bicep-curl',
  bicep: 'bicep-curl',
  triceps: 'tricep-pushdown',
  tricep: 'tricep-pushdown',
  core: 'plank',
  abs: 'plank',
  cardio: 'cycling',
  recovery: 'worlds-greatest-stretch',
  stretch: 'worlds-greatest-stretch',
  flexibility: 'worlds-greatest-stretch',
  mobility: 'worlds-greatest-stretch',
};

/**
 * Intelligently resolves any raw exercise slug, title, or category to a valid workout asset slug.
 */
export function resolveExerciseSlug(
  slug?: string | null,
  title?: string | null,
  category?: string | null
): string {
  // 1. Title Matching (High Precision)
  const t = (title || '').toLowerCase().trim();
  if (t) {
    // Specific compound checks first
    if (t.includes('incline bench') || t.includes('incline dumbbell bench')) return 'incline-bench-press';
    if (t.includes('decline bench')) return 'decline-bench-press';
    if (t.includes('close grip bench')) return 'close-grip-bench-press';
    if (t.includes('dumbbell bench')) return 'dumbbell-bench-press';
    if (t.includes('bench press') || t.includes('flat barbell bench')) return 'bench-press';

    if (t.includes('romanian deadlift') || t.includes('rdl')) return 'romanian-deadlift';
    if (t.includes('sumo deadlift')) return 'sumo-deadlift';
    if (t.includes('trap bar deadlift')) return 'trap-bar-deadlift';
    if (t.includes('single leg romanian deadlift')) return 'single-leg-romanian-deadlift';
    if (t.includes('deadlift')) return 'deadlift';

    if (t.includes('bulgarian split squat')) return 'bulgarian-split-squat';
    if (t.includes('front squat')) return 'front-squat';
    if (t.includes('hack squat')) return 'hack-squat';
    if (t.includes('goblet squat')) return 'goblet-squat';
    if (t.includes('pistol squat')) return 'pistol-squat';
    if (t.includes('sumo squat')) return 'dumbbell-sumo-squat';
    if (t.includes('squat')) return 'squat';

    if (t.includes('bent-over row') || t.includes('bent over row') || t.includes('barbell row') || t.includes('barbell bent')) return 'barbell-row';
    if (t.includes('single-arm row') || t.includes('single arm row') || t.includes('one arm dumbbell row') || t.includes('dumbbell row') || t.includes('dumbbell single-arm')) return 'one-arm-dumbbell-row';
    if (t.includes('chest supported row') || t.includes('chest-supported row')) return 'chest-supported-row';
    if (t.includes('seated cable row') || t.includes('seated row') || t.includes('cable row')) return 'seated-row';
    if (t.includes('t-bar row') || t.includes('t bar row')) return 't-bar-row';
    if (t.includes('pendlay row')) return 'pendlay-row';
    if (t.includes('upright row')) return 'upright-row';
    if (t.includes('inverted row')) return 'inverted-row';
    if (t.includes('rowing') || t === 'row') return 'rowing';
    if (t.includes('row')) return 'barbell-row';

    if (t.includes('arnold press')) return 'arnold-press';
    if (t.includes('military press') || t.includes('overhead press') || t.includes('shoulder press')) return 'overhead-press';
    if (t.includes('push press')) return 'push-press';
    if (t.includes('landmine press')) return 'landmine-press';

    if (t.includes('hammer curl')) return 'hammer-curl';
    if (t.includes('incline curl') || t.includes('incline dumbbell curl')) return 'incline-dumbbell-curl';
    if (t.includes('preacher curl')) return 'preacher-curl';
    if (t.includes('concentration curl')) return 'concentration-curl';
    if (t.includes('barbell bicep curl') || t.includes('barbell curl') || t.includes('ez bar curl') || t.includes('ez-bar curl')) return 'ez-bar-curl';
    if (t.includes('cable curl')) return 'cable-curl';
    if (t.includes('bicep curl') || t.includes('dumbbell curl') || t.includes('curl')) {
      if (t.includes('leg curl') || t.includes('hamstring curl')) return 'lying-leg-curl';
      if (t.includes('wrist curl')) return 'wrist-curl';
      return 'bicep-curl';
    }

    if (t.includes('rope pushdown') || t.includes('rope tricep pushdown') || t.includes('tricep rope pushdown')) return 'rope-tricep-pushdown';
    if (t.includes('tricep pushdown') || t.includes('pushdown')) return 'tricep-pushdown';
    if (t.includes('skull crusher') || t.includes('skullcrusher')) return 'skull-crusher';
    if (t.includes('overhead tricep') || t.includes('tricep extension')) return 'overhead-tricep-extension';
    if (t.includes('tricep kickback')) return 'tricep-kickback';
    if (t.includes('tricep') || t.includes('triceps')) return 'tricep-pushdown';

    if (t.includes('lat pulldown') || t.includes('lat pull-down') || t.includes('pulldown')) {
      if (t.includes('wide')) return 'wide-grip-lat-pulldown';
      if (t.includes('close')) return 'close-grip-lat-pulldown';
      if (t.includes('straight arm') || t.includes('straight-arm')) return 'straight-arm-pulldown';
      return 'lat-pulldown';
    }

    if (t.includes('face pull')) return 'face-pull';
    if (t.includes('lateral raise') || t.includes('side lateral')) return 'lateral-raise';
    if (t.includes('front raise')) return 'front-raise';
    if (t.includes('rear delt fly') || t.includes('rear delt')) return 'rear-delt-fly';

    if (t.includes('calf raise') || t.includes('standing calf')) return 'standing-calf-raise';
    if (t.includes('seated calf')) return 'seated-calf-raise';

    if (t.includes('leg press')) return 'leg-press';
    if (t.includes('leg extension')) return 'leg-extension';

    if (t.includes('walking lunge') || t.includes('walking lunges')) return 'walking-lunge';
    if (t.includes('reverse lunge')) return 'reverse-lunge';
    if (t.includes('curtsy lunge')) return 'curtsy-lunge';
    if (t.includes('lunge')) return 'walking-lunge';

    if (t.includes('hip thrust')) return 'hip-thrust';
    if (t.includes('glute bridge')) return 'glute-bridge';

    if (t.includes('weighted pull') || t.includes('weighted pull-up')) return 'weighted-pull-up';
    if (t.includes('weighted chin') || t.includes('weighted chin-up')) return 'weighted-chin-up';
    if (t.includes('chin-up') || t.includes('chin up')) return 'chin-up';
    if (t.includes('pull-up') || t.includes('pull up')) return 'pull-up';

    if (t.includes('weighted dip')) return 'weighted-dip';
    if (t.includes('bench dip')) return 'bench-dip';
    if (t.includes('dip')) return 'dip';

    if (t.includes('diamond push-up') || t.includes('diamond pushup')) return 'diamond-push-up';
    if (t.includes('decline push-up') || t.includes('decline pushup')) return 'decline-push-up';
    if (t.includes('incline push-up') || t.includes('incline pushup')) return 'incline-push-up';
    if (t.includes('push-up') || t.includes('pushup') || t.includes('push up')) return 'push-up';

    if (t.includes('hanging leg raise') || t.includes('leg raise')) return 'hanging-leg-raise';
    if (t.includes('woodchop') || t.includes('wood chop')) return 'cable-woodchop';
    if (t.includes('side plank')) return 'side-plank';
    if (t.includes('plank')) return 'plank';
    if (t.includes('crunch')) return 'crunch';

    if (t.includes('battle rope') || t.includes('battle ropes')) return 'battle-ropes';
    if (t.includes('foam roll') || t.includes('dynamic stretch') || t.includes('greatest stretch')) return 'worlds-greatest-stretch';
    if (t.includes('walk') || t.includes('yoga')) return 'walking';
    if (t.includes('bike') || t.includes('cycling')) return 'cycling';
    if (t.includes('run') || t.includes('jogging')) return 'running';
  }

  // 2. Direct Slug Normalization & Aliases
  if (slug) {
    const cleanSlug = slug.toLowerCase().trim().replace(/^['"]|['"]$/g, '');
    if (EXERCISE_SLUG_ALIASES[cleanSlug]) {
      return EXERCISE_SLUG_ALIASES[cleanSlug];
    }
    if (!cleanSlug.startsWith('custom-plan-') && !cleanSlug.startsWith('plan-') && !cleanSlug.startsWith('ai-') && !cleanSlug.startsWith('workout-')) {
      if (cleanSlug.includes('squat') && !cleanSlug.includes('pistol') && !cleanSlug.includes('split') && !cleanSlug.includes('goblet') && !cleanSlug.includes('hack') && !cleanSlug.includes('front')) {
        return 'squat';
      }
      if (cleanSlug.includes('bent-over-row') || cleanSlug === 'bent-row') {
        return 'barbell-row';
      }
      if (cleanSlug === 'barbell-squat' || cleanSlug === 'barbell-back-squat') {
        return 'squat';
      }
      if (cleanSlug === 'core-plank') {
        return 'plank';
      }
      if (cleanSlug === 'cable-lat-pulldown') {
        return 'lat-pulldown';
      }
      if (cleanSlug === 'dumbbell-curl') {
        return 'bicep-curl';
      }
      return cleanSlug;
    }
  }

  // 3. Fallback to slug if provided and alphanumeric
  if (slug && typeof slug === 'string' && slug.length > 0) {
    const s = slug.toLowerCase().trim();
    if (!s.startsWith('custom-plan-') && !s.startsWith('plan-') && !s.startsWith('ai-') && !s.startsWith('workout-')) {
      return s;
    }
  }

  // 4. Category-Based Fallback
  const c = (category || '').toLowerCase().trim();
  for (const [catKey, fallbackSlug] of Object.entries(CATEGORY_FALLBACK_SLUGS)) {
    if (c.includes(catKey)) {
      return fallbackSlug;
    }
  }

  // 5. Ultimate baseline fallback (always guaranteed to have high-res transparent SVG/frame line-art)
  return 'squat';
}
