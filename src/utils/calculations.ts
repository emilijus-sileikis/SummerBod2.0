import type {
  Gender,
  LoggedSet,
  MuscleGroup,
  Program,
  ProgramExerciseTemplate,
  Unit,
  WorkoutSession,
  Exercise,
} from '../types';

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Epley estimated 1RM formula with NaN/Infinity guard */
export function calc1RM(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

/** BMI from bodyweight (in user's unit) and height in cm */
export function calcBMI(weight: number | undefined, heightCm: number | undefined, unit: Unit): number | null {
  if (!weight || !heightCm || !Number.isFinite(weight) || !Number.isFinite(heightCm)) return null;
  if (weight <= 0 || heightCm < 80) return null;
  const weightKg = unit === 'lb' ? weight * 0.45359237 : weight;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

/** Mifflin-St Jeor BMR & estimated daily maintenance calories based on weekly training days */
export function calcMaintenanceCalories(
  weight: number | undefined,
  heightCm: number | undefined,
  age: number | undefined,
  gender: Gender | undefined,
  unit: Unit,
  weeklyWorkouts = 4
): { bmr: number; tdee: number } | null {
  if (!weight || !heightCm || !age) return null;
  if (weight <= 0 || heightCm < 80 || age < 10 || age > 120) return null;
  const weightKg = unit === 'lb' ? weight * 0.45359237 : weight;
  const genderOffset = gender === 'female' ? -161 : 5;
  const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + genderOffset);
  const multiplier =
    weeklyWorkouts <= 1 ? 1.25 : weeklyWorkouts <= 3 ? 1.42 : weeklyWorkouts <= 5 ? 1.55 : 1.7;
  return { bmr, tdee: Math.round(bmr * multiplier) };
}

export function calcSetVolume(set: Pick<LoggedSet, 'weight' | 'reps' | 'type' | 'completed'>): number {
  if (!set.completed || set.type === 'warmup') return 0;
  return Math.max(0, set.weight) * Math.max(0, set.reps);
}

export function calcWorkoutVolume(session: WorkoutSession): number {
  return session.exercises.reduce(
    (sum, ex) => sum + ex.sets.reduce((s, set) => s + calcSetVolume(set), 0),
    0
  );
}

export function calcCompletedWorkingSets(session: WorkoutSession): number {
  return session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed && s.type !== 'warmup').length,
    0
  );
}

export function formatWeight(value: number, unit: Unit): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded}${unit}`;
}

export function formatVolume(volume: number, unit: Unit): string {
  if (volume >= 1000) {
    return `${(volume / 1000).toFixed(1)}k ${unit}`;
  }
  return `${Math.round(volume).toLocaleString()} ${unit}`;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationCompact(totalSeconds: number): string {
  const mins = Math.max(1, Math.round(totalSeconds / 60));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${mins}m`;
}

export function toISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseSafeDate(isoString: string): Date {
  // Parse YYYY-MM-DD in local timezone to avoid UTC midnight day-shift bugs
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoString);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  return new Date(isoString);
}

export function formatShortDate(isoString: string): string {
  const d = parseSafeDate(isoString);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatFullDate(isoString: string): string {
  const d = parseSafeDate(isoString);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Look up an exercise across existing split days (checking preferredProgramId first,
 * then other programs) so re-adding an exercise reuses its sets, numeric reps, weight & rest.
 */
export function findExistingExerciseTemplate(
  exerciseId: string,
  programs: Program[],
  preferredProgramId?: string
): ProgramExerciseTemplate | null {
  const ordered = preferredProgramId
    ? [
        ...programs.filter((p) => p.id === preferredProgramId),
        ...programs.filter((p) => p.id !== preferredProgramId),
      ]
    : programs;

  for (const prog of ordered) {
    for (const day of prog.days) {
      const match = day.exercises.find((e) => e.exerciseId === exerciseId);
      if (match) return match;
    }
  }
  return null;
}

/** Parse numeric reps cleanly (supports legacy range strings like "8-12" -> 12 or "10" -> 10) */
export function parseNumericReps(raw: string | number | undefined, fallback = 12): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    // If legacy range like "8-12", prefer the upper number or first valid int
    const parts = trimmed.match(/\d+/g);
    if (parts && parts.length > 0) {
      const parsed = parseInt(parts[parts.length - 1], 10);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
  }
  return fallback;
}

/** Returns Monday 00:00 of the week containing `date` */
export function startOfWeekMonday(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Returns 0 for Monday .. 6 for Sunday */
export function getMondayWeekdayIndex(date: Date = new Date()): number {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
}

export interface ExerciseRecords {
  bestWeight: number;
  best1RM: number;
  bestSetVolume: number;
  bestSetLabel: string;
  totalSessions: number;
}

export function getExerciseRecords(
  exerciseId: string,
  workouts: WorkoutSession[],
  excludeWorkoutId?: string
): ExerciseRecords {
  let bestWeight = 0;
  let best1RM = 0;
  let bestSetVolume = 0;
  let bestSetLabel = '—';
  let totalSessions = 0;

  for (const w of workouts) {
    if (excludeWorkoutId && w.id === excludeWorkoutId) continue;
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    const completed = ex.sets.filter((s) => s.completed && s.type !== 'warmup' && s.reps > 0);
    if (completed.length === 0) continue;
    totalSessions++;

    for (const s of completed) {
      if (s.weight > bestWeight) bestWeight = s.weight;
      const e1rm = calc1RM(s.weight, s.reps);
      if (e1rm > best1RM) {
        best1RM = e1rm;
        bestSetLabel = `${s.weight} × ${s.reps}`;
      }
      const vol = s.weight * s.reps;
      if (vol > bestSetVolume) bestSetVolume = vol;
    }
  }

  return { bestWeight, best1RM, bestSetVolume, bestSetLabel, totalSessions };
}

/** Get the most recent completed sets for an exercise to display as ghost "Previous" data */
export function getLastExerciseSets(
  exerciseId: string,
  workouts: WorkoutSession[]
): LoggedSet[] {
  const sorted = [...workouts].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
  for (const w of sorted) {
    const found = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (found) {
      const done = found.sets.filter((s) => s.completed);
      if (done.length > 0) return done;
    }
  }
  return [];
}

/** Check if a newly completed set beats historical records */
export function detectPRTypes(
  set: LoggedSet,
  records: ExerciseRecords
): Array<'weight' | '1rm' | 'volume'> {
  if (!set.completed || set.type === 'warmup' || set.weight <= 0 || set.reps <= 0) {
    return [];
  }
  if (records.totalSessions === 0) {
    return []; // First-ever session establishes baseline
  }
  const prs: Array<'weight' | '1rm' | 'volume'> = [];
  if (set.weight > records.bestWeight) prs.push('weight');
  if (calc1RM(set.weight, set.reps) > records.best1RM) prs.push('1rm');
  if (set.weight * set.reps > records.bestSetVolume) prs.push('volume');
  return prs;
}

/** Plate calculator for barbell exercises */
export interface PlateBreakdown {
  barWeight: number;
  perSide: Array<{ plate: number; count: number }>;
  achievableTotal: number;
  remainder: number;
}

export function calculatePlates(
  targetWeight: number,
  unit: Unit,
  barWeight: number
): PlateBreakdown {
  const available =
    unit === 'kg'
      ? [25, 20, 15, 10, 5, 2.5, 1.25]
      : [45, 35, 25, 10, 5, 2.5];

  if (targetWeight <= barWeight) {
    return {
      barWeight,
      perSide: [],
      achievableTotal: barWeight,
      remainder: Math.max(0, targetWeight - barWeight),
    };
  }

  let sideRemaining = (targetWeight - barWeight) / 2;
  const perSide: Array<{ plate: number; count: number }> = [];

  for (const plate of available) {
    const count = Math.floor((sideRemaining + 0.0001) / plate);
    if (count > 0) {
      perSide.push({ plate, count });
      sideRemaining -= count * plate;
    }
  }

  const loadedPerSide = perSide.reduce((s, p) => s + p.plate * p.count, 0);
  const achievableTotal = Math.round((barWeight + loadedPerSide * 2) * 100) / 100;
  const remainder = Math.round((targetWeight - achievableTotal) * 100) / 100;

  return { barWeight, perSide, achievableTotal, remainder };
}

/** Compute weekly streak (consecutive weeks hitting >= 1 workout, or current day-level active week streak) */
export function calculateWeeklyStreak(workouts: WorkoutSession[], weeklyGoal: number): number {
  if (workouts.length === 0) return 0;
  const weekCounts = new Map<string, number>();
  for (const w of workouts) {
    const wk = toISODate(startOfWeekMonday(new Date(w.startedAt)));
    weekCounts.set(wk, (weekCounts.get(wk) || 0) + 1);
  }

  let streak = 0;
  const cursor = startOfWeekMonday(new Date());
  const currentKey = toISODate(cursor);

  // If current week already meets goal, count it; otherwise start checking from last week
  if ((weekCounts.get(currentKey) || 0) >= weeklyGoal) {
    streak++;
  }
  cursor.setDate(cursor.getDate() - 7);

  while (true) {
    const key = toISODate(cursor);
    if ((weekCounts.get(key) || 0) >= weeklyGoal) {
      streak++;
      cursor.setDate(cursor.getDate() - 7);
    } else {
      break;
    }
  }

  return streak;
}

/** Muscle group working sets in the last N days */
export function getMuscleVolumeBreakdown(
  workouts: WorkoutSession[],
  exercises: Exercise[],
  days = 7
): Array<{ muscle: MuscleGroup; sets: number }> {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const counts = new Map<MuscleGroup, number>();

  for (const w of workouts) {
    if (new Date(w.startedAt).getTime() < cutoff) continue;
    for (const logged of w.exercises) {
      const ex = exMap.get(logged.exerciseId);
      if (!ex) continue;
      const workingSets = logged.sets.filter((s) => s.completed && s.type !== 'warmup').length;
      if (workingSets === 0) continue;
      counts.set(ex.muscleGroup, (counts.get(ex.muscleGroup) || 0) + workingSets);
      if (ex.secondaryMuscles) {
        for (const sec of ex.secondaryMuscles) {
          counts.set(sec, (counts.get(sec) || 0) + workingSets * 0.5);
        }
      }
    }
  }

  return Array.from(counts.entries())
    .map(([muscle, sets]) => ({ muscle, sets: Math.round(sets * 10) / 10 }))
    .sort((a, b) => b.sets - a.sets);
}
