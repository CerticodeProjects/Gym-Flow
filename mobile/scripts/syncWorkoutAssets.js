/* eslint-env node */
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'node_modules', '@bryllim', 'workout-guide', 'assets');
const targetAssetsDir = path.join(rootDir, 'assets', 'workouts');
const targetMapFile = path.join(rootDir, 'src', 'assets', 'workoutAssetMap.ts');

const hasLocalWorkouts =
  fs.existsSync(targetAssetsDir) &&
  fs.readdirSync(targetAssetsDir).some((f) =>
    fs.statSync(path.join(targetAssetsDir, f)).isDirectory()
  );

if (hasLocalWorkouts) {
  console.log('Local optimized assets/workouts already present; skipping raw package copy.');
} else if (fs.existsSync(srcDir)) {
  fs.mkdirSync(targetAssetsDir, { recursive: true });
  console.log('Copying @bryllim/workout-guide assets to local assets/workouts...');
  fs.cpSync(srcDir, targetAssetsDir, { recursive: true });
  console.log('Workout assets copied successfully.');
} else {
  console.error('Error: Source @bryllim/workout-guide assets not found and local assets/workouts does not exist.');
  process.exit(1);
}

const exerciseDirs = fs
  .readdirSync(targetAssetsDir)
  .filter((f) => fs.statSync(path.join(targetAssetsDir, f)).isDirectory())
  .sort();

console.log(`Found ${exerciseDirs.length} exercise asset directories.`);

let code = '/* Auto-generated workout asset map for offline bundler support */\n';
code += 'export const workoutAssetMap: Record<string, any[]> = {\n';

for (const slug of exerciseDirs) {
  code += `  '${slug}': [\n`;
  code += `    require('../../assets/workouts/${slug}/frame-1.png'),\n`;
  code += `    require('../../assets/workouts/${slug}/frame-2.png'),\n`;
  code += `    require('../../assets/workouts/${slug}/frame-3.png'),\n`;
  code += '  ],\n';
}

code += '};\n\n';
code += `import { resolveExerciseSlug, EXERCISE_SLUG_ALIASES } from '../utils/workoutSlugResolver';

// Register known aliases directly into workoutAssetMap
for (const [alias, canonical] of Object.entries(EXERCISE_SLUG_ALIASES)) {
  if (workoutAssetMap[canonical] && !workoutAssetMap[alias]) {
    workoutAssetMap[alias] = workoutAssetMap[canonical];
  }
}

export function getLocalWorkoutFrame(
  slug?: string | null,
  frame: 1 | 2 | 3 = 1,
  title?: string | null,
  category?: string | null
) {
  if (slug && workoutAssetMap[slug] && workoutAssetMap[slug][frame - 1]) {
    return workoutAssetMap[slug][frame - 1];
  }
  const resolved = resolveExerciseSlug(slug, title, category);
  if (resolved && workoutAssetMap[resolved] && workoutAssetMap[resolved][frame - 1]) {
    return workoutAssetMap[resolved][frame - 1];
  }
  return workoutAssetMap['squat']?.[frame - 1] || null;
}

export function hasLocalWorkoutAsset(
  slug?: string | null,
  title?: string | null,
  category?: string | null
): boolean {
  if (slug && workoutAssetMap[slug] && workoutAssetMap[slug].length > 0) return true;
  const resolved = resolveExerciseSlug(slug, title, category);
  return Boolean(resolved && workoutAssetMap[resolved] && workoutAssetMap[resolved].length > 0);
}
`;

const targetMapDir = path.dirname(targetMapFile);
if (!fs.existsSync(targetMapDir)) {
  fs.mkdirSync(targetMapDir, { recursive: true });
}

fs.writeFileSync(targetMapFile, code, 'utf8');
console.log(`Successfully generated ${targetMapFile} with ${exerciseDirs.length} exercises.`);
