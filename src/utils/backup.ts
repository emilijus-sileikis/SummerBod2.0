import type { AppState, Gender, UserProfile, UserSettings, WorkoutSession } from '../types';
import { DEFAULT_EXERCISES } from '../data/exercises';
import { STARTER_PROGRAMS } from '../data/starterPrograms';

export const CURRENT_VERSION = 1;
const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

export const DEFAULT_SETTINGS: UserSettings = {
  unit: 'kg',
  theme: 'dark',
  defaultRestSeconds: 90,
  weeklyGoal: 4,
  soundEnabled: true,
  vibrateEnabled: true,
  showRPE: false,
  barbellWeightKg: 20,
  barbellWeightLb: 45,
};

export const DEFAULT_PROFILE: UserProfile = {};

export function createInitialState(): AppState {
  return {
    version: CURRENT_VERSION,
    activeProgramId: STARTER_PROGRAMS[0].id,
    exercises: DEFAULT_EXERCISES,
    programs: STARTER_PROGRAMS,
    workouts: [],
    activeWorkout: null,
    bodyMetrics: [],
    profile: { ...DEFAULT_PROFILE },
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Recursively strip prototype-pollution keys from untrusted JSON */
function sanitizePlainData<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(sanitizePlainData) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = sanitizePlainData(v);
    }
    return clean as T;
  }
  return value;
}

function finiteNumberOrUndefined(v: unknown, min: number, max: number): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  if (v < min || v > max) return undefined;
  return v;
}

function sanitizeProfile(raw: unknown): UserProfile {
  if (!raw || typeof raw !== 'object') return {};
  const p = raw as Record<string, unknown>;
  const validGender: Gender | undefined =
    p.gender === 'male' || p.gender === 'female' ? p.gender : undefined;
  return {
    bodyweight: finiteNumberOrUndefined(p.bodyweight, 20, 500),
    heightCm: finiteNumberOrUndefined(p.heightCm, 80, 260),
    age: finiteNumberOrUndefined(p.age, 10, 120),
    gender: validGender,
  };
}

function sanitizeSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const s = raw as Record<string, unknown>;
  return {
    unit: s.unit === 'lb' ? 'lb' : 'kg',
    theme: s.theme === 'light' ? 'light' : 'dark',
    defaultRestSeconds:
      finiteNumberOrUndefined(s.defaultRestSeconds, 15, 600) ?? DEFAULT_SETTINGS.defaultRestSeconds,
    weeklyGoal: finiteNumberOrUndefined(s.weeklyGoal, 1, 7) ?? DEFAULT_SETTINGS.weeklyGoal,
    soundEnabled:
      typeof s.soundEnabled === 'boolean' ? s.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    vibrateEnabled:
      typeof s.vibrateEnabled === 'boolean' ? s.vibrateEnabled : DEFAULT_SETTINGS.vibrateEnabled,
    showRPE: typeof s.showRPE === 'boolean' ? s.showRPE : DEFAULT_SETTINGS.showRPE,
    barbellWeightKg:
      finiteNumberOrUndefined(s.barbellWeightKg, 5, 60) ?? DEFAULT_SETTINGS.barbellWeightKg,
    barbellWeightLb:
      finiteNumberOrUndefined(s.barbellWeightLb, 10, 120) ?? DEFAULT_SETTINGS.barbellWeightLb,
  };
}

export function hydrateState(rawParsed: Partial<AppState>): AppState {
  const parsed = sanitizePlainData(rawParsed);
  const rawExercises = Array.isArray(parsed.exercises)
    ? parsed.exercises.filter((e) => e && typeof e.id === 'string' && typeof e.name === 'string')
    : [];

  const existingIds = new Set(rawExercises.map((e) => e.id));
  const mergedExercises = [
    ...rawExercises,
    ...DEFAULT_EXERCISES.filter((e) => !existingIds.has(e.id)),
  ];

  const validPrograms = Array.isArray(parsed.programs)
    ? parsed.programs.filter(
        (p) => p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.days)
      )
    : [];
  const programs = validPrograms.length > 0 ? validPrograms : STARTER_PROGRAMS;

  const activeProgramId = programs.some((p) => p.id === parsed.activeProgramId)
    ? (parsed.activeProgramId as string)
    : programs[0].id;

  const workouts = Array.isArray(parsed.workouts)
    ? parsed.workouts.filter(
        (w) => w && typeof w.id === 'string' && typeof w.startedAt === 'string' && Array.isArray(w.exercises)
      )
    : [];

  const bodyMetrics = Array.isArray(parsed.bodyMetrics)
    ? parsed.bodyMetrics.filter((m) => m && typeof m.id === 'string' && typeof m.date === 'string')
    : [];

  return {
    version: CURRENT_VERSION,
    activeProgramId,
    exercises: mergedExercises,
    programs,
    workouts,
    activeWorkout:
      parsed.activeWorkout &&
      typeof parsed.activeWorkout.id === 'string' &&
      Array.isArray(parsed.activeWorkout.exercises)
        ? parsed.activeWorkout
        : null,
    bodyMetrics,
    profile: sanitizeProfile(parsed.profile),
    settings: sanitizeSettings(parsed.settings),
  };
}

export function exportStateJSON(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedJSON(raw: string): AppState {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new Error('Backup text is empty.');
  }
  if (raw.length > MAX_IMPORT_BYTES) {
    throw new Error('Backup file is too large (max 5 MB).');
  }
  const parsed = JSON.parse(raw) as Partial<AppState>;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid JSON backup.');
  }
  if (!Array.isArray(parsed.programs) && !Array.isArray(parsed.workouts)) {
    throw new Error('This does not look like a SUMMERBOD backup.');
  }
  return hydrateState(parsed);
}

/** Escape CSV cells and neutralize spreadsheet formula injection (=, +, -, @) */
export function escapeCSVCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
}

export function exportWorkoutsCSV(
  workouts: WorkoutSession[],
  exerciseNameById: Map<string, string>,
  unit: string
): string {
  const header = [
    'Date',
    'Workout',
    'Duration (min)',
    'Exercise',
    'Set #',
    'Set Type',
    `Weight (${unit})`,
    'Reps',
    'RPE',
    'Completed',
  ];

  const rows: string[][] = [header];
  const sorted = [...workouts].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );

  for (const w of sorted) {
    const dateStr = new Date(w.startedAt).toISOString().slice(0, 10);
    const durMin = Math.round(w.durationSeconds / 60).toString();
    for (const ex of w.exercises) {
      const exName = exerciseNameById.get(ex.exerciseId) || ex.exerciseId;
      ex.sets.forEach((s, idx) => {
        rows.push([
          dateStr,
          w.name,
          durMin,
          exName,
          String(idx + 1),
          s.type,
          String(s.weight),
          String(s.reps),
          s.rpe ? String(s.rpe) : '',
          s.completed ? 'Yes' : 'No',
        ]);
      });
    }
  }

  return rows.map((r) => r.map(escapeCSVCell).join(',')).join('\n');
}
