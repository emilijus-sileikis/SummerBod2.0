import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AppState,
  BodyMetricEntry,
  Exercise,
  LoggedExercise,
  LoggedSet,
  Program,
  SplitDay,
  UserProfile,
  UserSettings,
  WorkoutSession,
} from '../types';
import { STARTER_PROGRAMS } from '../data/starterPrograms';
import {
  createInitialState,
  loadStateAsync,
  parseImportedJSON,
  saveStateAsync,
} from '../utils/storage';
import {
  detectPRTypes,
  getExerciseRecords,
  getLastExerciseSets,
  toISODate,
  uid,
} from '../utils/calculations';
import { triggerRestDoneAlert } from '../utils/haptics';
import { getTheme, type ThemePalette } from '../theme/colors';

export interface RestTimerState {
  active: boolean;
  totalSeconds: number;
  remainingSeconds: number;
  exerciseName: string;
  endTimestamp: number | null;
}

interface AppContextValue {
  ready: boolean;
  state: AppState;
  theme: ThemePalette;
  activeProgram: Program;
  exerciseMap: Map<string, Exercise>;
  workoutModalOpen: boolean;
  setWorkoutModalOpen: (open: boolean) => void;
  restTimer: RestTimerState;
  startRestTimer: (seconds: number, exerciseName: string) => void;
  adjustRestTimer: (deltaSeconds: number) => void;
  stopRestTimer: () => void;

  updateSettings: (patch: Partial<UserSettings>) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  toggleTheme: () => void;

  setActiveProgram: (programId: string) => void;
  createProgram: (name: string, description: string) => Program;
  generateStarterProgram: (templateId: 'ppl' | 'ul' | 'fb') => Program;
  updateProgram: (program: Program) => void;
  duplicateProgram: (programId: string) => void;
  deleteProgram: (programId: string) => void;

  addCustomExercise: (ex: Omit<Exercise, 'id' | 'isCustom'>) => Exercise;
  updateExercisePinnedNote: (exerciseId: string, pinnedNote: string) => void;

  startWorkoutFromSplitDay: (program: Program, day: SplitDay) => void;
  startEmptyWorkout: (name?: string) => void;
  startRepeatWorkout: (session: WorkoutSession) => void;
  updateActiveWorkout: (updater: (w: WorkoutSession) => WorkoutSession) => void;
  toggleSetCompleted: (loggedExerciseId: string, setId: string) => {
    completed: boolean;
    prTypes: Array<'weight' | '1rm' | 'volume'>;
    restSeconds: number;
    exerciseName: string;
  } | null;
  finishActiveWorkout: (options?: {
    updateTemplate?: boolean;
    notes?: string;
  }) => WorkoutSession | null;
  discardActiveWorkout: () => void;

  deleteWorkout: (workoutId: string) => void;

  addBodyMetric: (entry: Omit<BodyMetricEntry, 'id'>) => void;
  deleteBodyMetric: (id: string) => void;

  importBackupJSON: (raw: string) => void;
  resetAllData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [ready, setReady] = useState(false);
  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const hydratedRef = useRef(false);

  const [restTimer, setRestTimer] = useState<RestTimerState>({
    active: false,
    totalSeconds: 90,
    remainingSeconds: 0,
    exerciseName: '',
    endTimestamp: null,
  });

  // Load persisted state from AsyncStorage on mount
  useEffect(() => {
    let mounted = true;
    loadStateAsync().then((loaded) => {
      if (!mounted) return;
      setState(loaded);
      if (loaded.activeWorkout) {
        setWorkoutModalOpen(true);
      }
      hydratedRef.current = true;
      setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist changes to AsyncStorage once hydrated
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveStateAsync(state);
  }, [state]);

  // Rest timer countdown tick
  useEffect(() => {
    if (!restTimer.active || !restTimer.endTimestamp) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((restTimer.endTimestamp! - Date.now()) / 1000));
      if (remaining <= 0) {
        triggerRestDoneAlert(state.settings.vibrateEnabled);
        setRestTimer((prev) =>
          prev.active ? { ...prev, active: false, remainingSeconds: 0, endTimestamp: null } : prev
        );
      } else {
        setRestTimer((prev) => (prev.active ? { ...prev, remainingSeconds: remaining } : prev));
      }
    }, 250);
    return () => clearInterval(interval);
  }, [restTimer.active, restTimer.endTimestamp, state.settings.vibrateEnabled]);

  const theme = useMemo(() => getTheme(state.settings.theme), [state.settings.theme]);

  const exerciseMap = useMemo(
    () => new Map(state.exercises.map((e) => [e.id, e])),
    [state.exercises]
  );

  const activeProgram = useMemo(
    () => state.programs.find((p) => p.id === state.activeProgramId) || state.programs[0],
    [state.programs, state.activeProgramId]
  );

  const startRestTimer = useCallback((seconds: number, exerciseName: string) => {
    const safe = Math.max(10, seconds);
    setRestTimer({
      active: true,
      totalSeconds: safe,
      remainingSeconds: safe,
      exerciseName,
      endTimestamp: Date.now() + safe * 1000,
    });
  }, []);

  const adjustRestTimer = useCallback((deltaSeconds: number) => {
    setRestTimer((prev) => {
      if (!prev.active || !prev.endTimestamp) return prev;
      const newEnd = Math.max(Date.now() + 1000, prev.endTimestamp + deltaSeconds * 1000);
      const newRemaining = Math.max(1, Math.ceil((newEnd - Date.now()) / 1000));
      return {
        ...prev,
        totalSeconds: Math.max(prev.totalSeconds, newRemaining),
        remainingSeconds: newRemaining,
        endTimestamp: newEnd,
      };
    });
  }, []);

  const stopRestTimer = useCallback(() => {
    setRestTimer((prev) => ({
      ...prev,
      active: false,
      remainingSeconds: 0,
      endTimestamp: null,
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => {
      const nextProfile: UserProfile = { ...prev.profile, ...patch };
      let nextBodyMetrics = prev.bodyMetrics;

      // Sync bodyweight into today's body metrics so charts & profile stay unified
      if (patch.bodyweight !== undefined && patch.bodyweight > 0) {
        const today = toISODate();
        const idx = prev.bodyMetrics.findIndex((m) => m.date === today);
        if (idx >= 0) {
          nextBodyMetrics = [...prev.bodyMetrics];
          nextBodyMetrics[idx] = { ...nextBodyMetrics[idx], weight: patch.bodyweight };
        } else {
          nextBodyMetrics = [
            ...prev.bodyMetrics,
            { id: uid('bm'), date: today, weight: patch.bodyweight },
          ].sort((a, b) => a.date.localeCompare(b.date));
        }
      }

      return {
        ...prev,
        profile: nextProfile,
        bodyMetrics: nextBodyMetrics,
      };
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

  const setActiveProgram = useCallback((programId: string) => {
    setState((prev) => ({ ...prev, activeProgramId: programId }));
  }, []);

  const createProgram = useCallback((name: string, description: string): Program => {
    const newProgram: Program = {
      id: uid('prog'),
      name: name.trim() || 'Untitled Program',
      description: description.trim(),
      createdAt: new Date().toISOString(),
      days: [
        {
          id: uid('day'),
          name: 'Day 1',
          focus: 'Full Body',
          weekday: 0,
          exercises: [],
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      programs: [...prev.programs, newProgram],
      activeProgramId: newProgram.id,
    }));
    return newProgram;
  }, []);

  const generateStarterProgram = useCallback((templateId: 'ppl' | 'ul' | 'fb'): Program => {
    const source =
      STARTER_PROGRAMS.find((p) => p.id === `prog-${templateId}`) || STARTER_PROGRAMS[0];
    const generated: Program = {
      ...source,
      id: uid('prog'),
      createdAt: new Date().toISOString(),
      days: source.days.map((d) => ({
        ...d,
        id: uid('day'),
        exercises: d.exercises.map((e) => ({ ...e, id: uid('tpl') })),
      })),
    };
    setState((prev) => ({
      ...prev,
      programs: [...prev.programs, generated],
      activeProgramId: generated.id,
    }));
    return generated;
  }, []);

  const updateProgram = useCallback((program: Program) => {
    setState((prev) => ({
      ...prev,
      programs: prev.programs.map((p) => (p.id === program.id ? program : p)),
    }));
  }, []);

  const duplicateProgram = useCallback((programId: string) => {
    setState((prev) => {
      const target = prev.programs.find((p) => p.id === programId);
      if (!target) return prev;
      const copy: Program = {
        ...target,
        id: uid('prog'),
        name: `${target.name} (Copy)`,
        createdAt: new Date().toISOString(),
        days: target.days.map((d) => ({
          ...d,
          id: uid('day'),
          exercises: d.exercises.map((e) => ({ ...e, id: uid('tpl') })),
        })),
      };
      return {
        ...prev,
        programs: [...prev.programs, copy],
        activeProgramId: copy.id,
      };
    });
  }, []);

  const deleteProgram = useCallback((programId: string) => {
    setState((prev) => {
      if (prev.programs.length <= 1) return prev;
      const remaining = prev.programs.filter((p) => p.id !== programId);
      return {
        ...prev,
        programs: remaining,
        activeProgramId:
          prev.activeProgramId === programId ? remaining[0].id : prev.activeProgramId,
      };
    });
  }, []);

  const addCustomExercise = useCallback((ex: Omit<Exercise, 'id' | 'isCustom'>): Exercise => {
    const created: Exercise = {
      ...ex,
      id: uid('ex'),
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      exercises: [created, ...prev.exercises],
    }));
    return created;
  }, []);

  const updateExercisePinnedNote = useCallback((exerciseId: string, pinnedNote: string) => {
    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.map((e) => (e.id === exerciseId ? { ...e, pinnedNote } : e)),
    }));
  }, []);

  const startWorkoutFromSplitDay = useCallback(
    (program: Program, day: SplitDay) => {
      const loggedExercises: LoggedExercise[] = day.exercises.map((tpl) => {
        const lastSets = getLastExerciseSets(tpl.exerciseId, state.workouts);
        const defaultReps = parseInt(tpl.targetReps, 10) || 10;
        const setCount = Math.max(1, tpl.targetSets);
        const sets: LoggedSet[] = Array.from({ length: setCount }, (_, idx) => {
          const prevSet = lastSets[idx] || lastSets[lastSets.length - 1];
          const seededWeight =
            tpl.targetWeight !== undefined && tpl.targetWeight > 0
              ? tpl.targetWeight
              : prevSet
              ? prevSet.weight
              : 0;
          return {
            id: uid('set'),
            type: 'normal',
            weight: seededWeight,
            reps: prevSet ? prevSet.reps : defaultReps,
            completed: false,
          };
        });
        return {
          id: uid('le'),
          exerciseId: tpl.exerciseId,
          restSeconds: tpl.restSeconds || state.settings.defaultRestSeconds,
          note: tpl.note,
          sets,
        };
      });

      const session: WorkoutSession = {
        id: uid('w'),
        name: day.name,
        programId: program.id,
        splitDayId: day.id,
        startedAt: new Date().toISOString(),
        durationSeconds: 0,
        exercises: loggedExercises,
      };

      setState((prev) => ({ ...prev, activeWorkout: session }));
      setWorkoutModalOpen(true);
    },
    [state.workouts, state.settings.defaultRestSeconds]
  );

  const startEmptyWorkout = useCallback((name = 'Freestyle Workout') => {
    const session: WorkoutSession = {
      id: uid('w'),
      name,
      startedAt: new Date().toISOString(),
      durationSeconds: 0,
      exercises: [],
    };
    setState((prev) => ({ ...prev, activeWorkout: session }));
    setWorkoutModalOpen(true);
  }, []);

  const startRepeatWorkout = useCallback((source: WorkoutSession) => {
    const session: WorkoutSession = {
      id: uid('w'),
      name: source.name,
      programId: source.programId,
      splitDayId: source.splitDayId,
      startedAt: new Date().toISOString(),
      durationSeconds: 0,
      exercises: source.exercises.map((ex) => ({
        id: uid('le'),
        exerciseId: ex.exerciseId,
        restSeconds: ex.restSeconds,
        note: ex.note,
        sets: ex.sets.map((s) => ({
          id: uid('set'),
          type: s.type,
          weight: s.weight,
          reps: s.reps,
          completed: false,
        })),
      })),
    };
    setState((prev) => ({ ...prev, activeWorkout: session }));
    setWorkoutModalOpen(true);
  }, []);

  const updateActiveWorkout = useCallback((updater: (w: WorkoutSession) => WorkoutSession) => {
    setState((prev) => {
      if (!prev.activeWorkout) return prev;
      return { ...prev, activeWorkout: updater(prev.activeWorkout) };
    });
  }, []);

  const toggleSetCompleted = useCallback(
    (loggedExerciseId: string, setId: string) => {
      if (!state.activeWorkout) return null;
      const targetEx = state.activeWorkout.exercises.find((e) => e.id === loggedExerciseId);
      if (!targetEx) return null;
      const targetSet = targetEx.sets.find((s) => s.id === setId);
      if (!targetSet) return null;

      const nextCompleted = !targetSet.completed;
      const records = getExerciseRecords(targetEx.exerciseId, state.workouts);
      const nextSet: LoggedSet = {
        ...targetSet,
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : undefined,
      };
      const prTypes = nextCompleted ? detectPRTypes(nextSet, records) : [];
      nextSet.prTypes = prTypes.length > 0 ? prTypes : undefined;

      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        return {
          ...prev,
          activeWorkout: {
            ...prev.activeWorkout,
            exercises: prev.activeWorkout.exercises.map((ex) =>
              ex.id !== loggedExerciseId
                ? ex
                : {
                    ...ex,
                    sets: ex.sets.map((s) => (s.id === setId ? nextSet : s)),
                  }
            ),
          },
        };
      });

      const exInfo = exerciseMap.get(targetEx.exerciseId);
      return {
        completed: nextCompleted,
        prTypes,
        restSeconds: targetEx.restSeconds || state.settings.defaultRestSeconds,
        exerciseName: exInfo?.name || 'Rest',
      };
    },
    [state.activeWorkout, state.workouts, state.settings.defaultRestSeconds, exerciseMap]
  );

  const finishActiveWorkout = useCallback(
    (options?: { updateTemplate?: boolean; notes?: string }): WorkoutSession | null => {
      let finished: WorkoutSession | null = null;
      setState((prev) => {
        if (!prev.activeWorkout) return prev;
        const now = new Date();
        const elapsed = Math.max(
          60,
          Math.round((now.getTime() - new Date(prev.activeWorkout.startedAt).getTime()) / 1000)
        );
        finished = {
          ...prev.activeWorkout,
          finishedAt: now.toISOString(),
          durationSeconds: elapsed,
          notes: options?.notes ?? prev.activeWorkout.notes,
        };

        let updatedPrograms = prev.programs;
        if (options?.updateTemplate && finished.programId && finished.splitDayId) {
          const targetProgId = finished.programId;
          const targetDayId = finished.splitDayId;
          const finishedExercises = finished.exercises;
          updatedPrograms = prev.programs.map((prog) => {
            if (prog.id !== targetProgId) return prog;
            return {
              ...prog,
              days: prog.days.map((day) => {
                if (day.id !== targetDayId) return day;
                return {
                  ...day,
                  exercises: finishedExercises.map((le) => {
                    const workingSets = le.sets.filter((s) => s.type !== 'warmup');
                    const sampleSet = workingSets[0] || le.sets[0];
                    return {
                      id: uid('tpl'),
                      exerciseId: le.exerciseId,
                      targetSets: Math.max(1, workingSets.length || le.sets.length),
                      targetReps: String(sampleSet?.reps || 10),
                      targetWeight: sampleSet && sampleSet.weight > 0 ? sampleSet.weight : undefined,
                      restSeconds: le.restSeconds,
                      note: le.note,
                    };
                  }),
                };
              }),
            };
          });
        }

        return {
          ...prev,
          programs: updatedPrograms,
          workouts: [finished, ...prev.workouts],
          activeWorkout: null,
        };
      });

      stopRestTimer();
      setWorkoutModalOpen(false);
      return finished;
    },
    [stopRestTimer]
  );

  const discardActiveWorkout = useCallback(() => {
    setState((prev) => ({ ...prev, activeWorkout: null }));
    stopRestTimer();
    setWorkoutModalOpen(false);
  }, [stopRestTimer]);

  const deleteWorkout = useCallback((workoutId: string) => {
    setState((prev) => ({
      ...prev,
      workouts: prev.workouts.filter((w) => w.id !== workoutId),
    }));
  }, []);

  const addBodyMetric = useCallback((entry: Omit<BodyMetricEntry, 'id'>) => {
    setState((prev) => {
      const nextProfile =
        entry.weight && entry.weight > 0
          ? { ...prev.profile, bodyweight: entry.weight }
          : prev.profile;
      const existingIdx = prev.bodyMetrics.findIndex((m) => m.date === entry.date);
      if (existingIdx >= 0) {
        const updated = [...prev.bodyMetrics];
        updated[existingIdx] = { ...updated[existingIdx], ...entry };
        return { ...prev, profile: nextProfile, bodyMetrics: updated };
      }
      return {
        ...prev,
        profile: nextProfile,
        bodyMetrics: [...prev.bodyMetrics, { ...entry, id: uid('bm') }].sort((a, b) =>
          a.date.localeCompare(b.date)
        ),
      };
    });
  }, []);

  const deleteBodyMetric = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bodyMetrics: prev.bodyMetrics.filter((m) => m.id !== id),
    }));
  }, []);

  const importBackupJSON = useCallback((raw: string) => {
    const parsed = parseImportedJSON(raw);
    setState(parsed);
  }, []);

  const resetAllData = useCallback(() => {
    setState(createInitialState());
    stopRestTimer();
    setWorkoutModalOpen(false);
  }, [stopRestTimer]);

  const value: AppContextValue = {
    ready,
    state,
    theme,
    activeProgram,
    exerciseMap,
    workoutModalOpen,
    setWorkoutModalOpen,
    restTimer,
    startRestTimer,
    adjustRestTimer,
    stopRestTimer,
    updateSettings,
    updateProfile,
    toggleTheme,
    setActiveProgram,
    createProgram,
    generateStarterProgram,
    updateProgram,
    duplicateProgram,
    deleteProgram,
    addCustomExercise,
    updateExercisePinnedNote,
    startWorkoutFromSplitDay,
    startEmptyWorkout,
    startRepeatWorkout,
    updateActiveWorkout,
    toggleSetCompleted,
    finishActiveWorkout,
    discardActiveWorkout,
    deleteWorkout,
    addBodyMetric,
    deleteBodyMetric,
    importBackupJSON,
    resetAllData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppProvider');
  return ctx;
}
