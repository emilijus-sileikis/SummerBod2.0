export type Unit = 'kg' | 'lb';
export type ThemeMode = 'dark' | 'light';

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Core'
  | 'Full Body'
  | 'Cardio';

export type Equipment =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Bodyweight'
  | 'Kettlebell'
  | 'Other';

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  equipment: Equipment;
  isCustom?: boolean;
  defaultRestSeconds?: number;
  pinnedNote?: string;
}

export type Gender = 'male' | 'female';

export interface UserProfile {
  bodyweight?: number;
  heightCm?: number;
  age?: number;
  gender?: Gender;
}

export interface ProgramExerciseTemplate {
  id: string;
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  targetWeight?: number;
  restSeconds: number;
  note?: string;
}

export interface SplitDay {
  id: string;
  name: string;
  focus?: string;
  weekday?: number | null; // 0 = Mon ... 6 = Sun, null = rotating
  exercises: ProgramExerciseTemplate[];
}

export interface Program {
  id: string;
  name: string;
  description: string;
  days: SplitDay[];
  createdAt: string;
}

export interface LoggedSet {
  id: string;
  type: SetType;
  weight: number;
  reps: number;
  rpe?: number;
  completed: boolean;
  completedAt?: string;
  prTypes?: Array<'weight' | '1rm' | 'volume'>;
}

export interface LoggedExercise {
  id: string;
  exerciseId: string;
  restSeconds: number;
  note?: string;
  sets: LoggedSet[];
}

export interface WorkoutSession {
  id: string;
  name: string;
  programId?: string;
  splitDayId?: string;
  startedAt: string;
  finishedAt?: string;
  durationSeconds: number;
  notes?: string;
  exercises: LoggedExercise[];
}

export interface BodyMetricEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weight?: number;
  bodyFat?: number;
  waist?: number;
  chest?: number;
  arms?: number;
  thighs?: number;
  note?: string;
}

export interface UserSettings {
  unit: Unit;
  theme: ThemeMode;
  defaultRestSeconds: number;
  weeklyGoal: number;
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  showRPE: boolean;
  barbellWeightKg: number;
  barbellWeightLb: number;
}

export interface AppState {
  version: number;
  activeProgramId: string;
  exercises: Exercise[];
  programs: Program[];
  workouts: WorkoutSession[];
  activeWorkout: WorkoutSession | null;
  bodyMetrics: BodyMetricEntry[];
  profile: UserProfile;
  settings: UserSettings;
}

export type NavTab = 'home' | 'programs' | 'progress' | 'history' | 'settings';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Core',
  'Full Body',
  'Cardio',
];

export const EQUIPMENT_LIST: Equipment[] = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'Kettlebell',
  'Other',
];

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
