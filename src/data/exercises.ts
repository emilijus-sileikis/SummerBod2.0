import type { Exercise } from '../types';

export const DEFAULT_EXERCISES: Exercise[] = [
  // Chest
  { id: 'ex-bench-bb', name: 'Barbell Bench Press', muscleGroup: 'Chest', secondaryMuscles: ['Triceps', 'Shoulders'], equipment: 'Barbell', defaultRestSeconds: 150 },
  { id: 'ex-incline-db', name: 'Incline Dumbbell Press', muscleGroup: 'Chest', secondaryMuscles: ['Shoulders', 'Triceps'], equipment: 'Dumbbell', defaultRestSeconds: 120 },
  { id: 'ex-incline-bb', name: 'Incline Barbell Press', muscleGroup: 'Chest', secondaryMuscles: ['Shoulders', 'Triceps'], equipment: 'Barbell', defaultRestSeconds: 150 },
  { id: 'ex-flat-db', name: 'Flat Dumbbell Press', muscleGroup: 'Chest', secondaryMuscles: ['Triceps'], equipment: 'Dumbbell', defaultRestSeconds: 120 },
  { id: 'ex-chest-machine', name: 'Machine Chest Press', muscleGroup: 'Chest', secondaryMuscles: ['Triceps'], equipment: 'Machine', defaultRestSeconds: 90 },
  { id: 'ex-cable-fly', name: 'Cable Chest Fly', muscleGroup: 'Chest', equipment: 'Cable', defaultRestSeconds: 75 },
  { id: 'ex-pec-deck', name: 'Pec Deck Fly', muscleGroup: 'Chest', equipment: 'Machine', defaultRestSeconds: 75 },
  { id: 'ex-dips', name: 'Weighted Dips', muscleGroup: 'Chest', secondaryMuscles: ['Triceps', 'Shoulders'], equipment: 'Bodyweight', defaultRestSeconds: 120 },
  { id: 'ex-pushup', name: 'Push-Ups', muscleGroup: 'Chest', secondaryMuscles: ['Triceps', 'Core'], equipment: 'Bodyweight', defaultRestSeconds: 60 },

  // Back
  { id: 'ex-pullup', name: 'Pull-Ups', muscleGroup: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Bodyweight', defaultRestSeconds: 120 },
  { id: 'ex-chinup', name: 'Weighted Chin-Ups', muscleGroup: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Bodyweight', defaultRestSeconds: 120 },
  { id: 'ex-lat-pulldown', name: 'Lat Pulldown', muscleGroup: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Cable', defaultRestSeconds: 90 },
  { id: 'ex-bb-row', name: 'Barbell Bent-Over Row', muscleGroup: 'Back', secondaryMuscles: ['Biceps', 'Hamstrings'], equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex-db-row', name: 'Single-Arm Dumbbell Row', muscleGroup: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex-cable-row', name: 'Seated Cable Row', muscleGroup: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Cable', defaultRestSeconds: 90 },
  { id: 'ex-chest-sup-row', name: 'Chest-Supported T-Bar Row', muscleGroup: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Machine', defaultRestSeconds: 90 },
  { id: 'ex-deadlift', name: 'Conventional Deadlift', muscleGroup: 'Back', secondaryMuscles: ['Hamstrings', 'Glutes'], equipment: 'Barbell', defaultRestSeconds: 180 },
  { id: 'ex-straight-arm-pd', name: 'Straight-Arm Lat Pulldown', muscleGroup: 'Back', equipment: 'Cable', defaultRestSeconds: 75 },
  { id: 'ex-face-pull', name: 'Cable Face Pull', muscleGroup: 'Back', secondaryMuscles: ['Shoulders'], equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex-shrug-db', name: 'Dumbbell Shrugs', muscleGroup: 'Back', equipment: 'Dumbbell', defaultRestSeconds: 75 },

  // Shoulders
  { id: 'ex-ohp-bb', name: 'Barbell Overhead Press', muscleGroup: 'Shoulders', secondaryMuscles: ['Triceps', 'Core'], equipment: 'Barbell', defaultRestSeconds: 150 },
  { id: 'ex-ohp-db', name: 'Seated Dumbbell Shoulder Press', muscleGroup: 'Shoulders', secondaryMuscles: ['Triceps'], equipment: 'Dumbbell', defaultRestSeconds: 120 },
  { id: 'ex-lat-raise-db', name: 'Dumbbell Lateral Raise', muscleGroup: 'Shoulders', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex-lat-raise-cable', name: 'Cable Lateral Raise', muscleGroup: 'Shoulders', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex-rear-delt-fly', name: 'Reverse Pec Deck (Rear Delt)', muscleGroup: 'Shoulders', secondaryMuscles: ['Back'], equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex-arnold-press', name: 'Arnold Press', muscleGroup: 'Shoulders', secondaryMuscles: ['Triceps'], equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex-machine-ohp', name: 'Machine Shoulder Press', muscleGroup: 'Shoulders', secondaryMuscles: ['Triceps'], equipment: 'Machine', defaultRestSeconds: 90 },

  // Biceps
  { id: 'ex-bb-curl', name: 'EZ-Bar / Barbell Curl', muscleGroup: 'Biceps', equipment: 'Barbell', defaultRestSeconds: 75 },
  { id: 'ex-incline-curl', name: 'Incline Dumbbell Curl', muscleGroup: 'Biceps', equipment: 'Dumbbell', defaultRestSeconds: 75 },
  { id: 'ex-hammer-curl', name: 'Hammer Curl', muscleGroup: 'Biceps', equipment: 'Dumbbell', defaultRestSeconds: 75 },
  { id: 'ex-preacher-curl', name: 'Preacher Curl', muscleGroup: 'Biceps', equipment: 'Machine', defaultRestSeconds: 75 },
  { id: 'ex-cable-curl', name: 'Cable Bayesian Curl', muscleGroup: 'Biceps', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex-concentration-curl', name: 'Concentration Curl', muscleGroup: 'Biceps', equipment: 'Dumbbell', defaultRestSeconds: 60 },

  // Triceps
  { id: 'ex-tricep-pushdown', name: 'Cable Tricep Pushdown', muscleGroup: 'Triceps', equipment: 'Cable', defaultRestSeconds: 75 },
  { id: 'ex-oh-tricep-ext', name: 'Overhead Cable Tricep Extension', muscleGroup: 'Triceps', equipment: 'Cable', defaultRestSeconds: 75 },
  { id: 'ex-skullcrusher', name: 'EZ-Bar Skullcrushers', muscleGroup: 'Triceps', equipment: 'Barbell', defaultRestSeconds: 90 },
  { id: 'ex-close-grip-bench', name: 'Close-Grip Bench Press', muscleGroup: 'Triceps', secondaryMuscles: ['Chest'], equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex-db-tricep-ext', name: 'Seated Dumbbell Overhead Extension', muscleGroup: 'Triceps', equipment: 'Dumbbell', defaultRestSeconds: 75 },

  // Quads
  { id: 'ex-squat-bb', name: 'Barbell Back Squat', muscleGroup: 'Quads', secondaryMuscles: ['Glutes', 'Core'], equipment: 'Barbell', defaultRestSeconds: 180 },
  { id: 'ex-front-squat', name: 'Barbell Front Squat', muscleGroup: 'Quads', secondaryMuscles: ['Core', 'Glutes'], equipment: 'Barbell', defaultRestSeconds: 150 },
  { id: 'ex-hack-squat', name: 'Hack Squat', muscleGroup: 'Quads', secondaryMuscles: ['Glutes'], equipment: 'Machine', defaultRestSeconds: 120 },
  { id: 'ex-leg-press', name: '45° Leg Press', muscleGroup: 'Quads', secondaryMuscles: ['Glutes'], equipment: 'Machine', defaultRestSeconds: 120 },
  { id: 'ex-bulgarian-split', name: 'Bulgarian Split Squat', muscleGroup: 'Quads', secondaryMuscles: ['Glutes'], equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex-leg-extension', name: 'Leg Extension', muscleGroup: 'Quads', equipment: 'Machine', defaultRestSeconds: 75 },
  { id: 'ex-goblet-squat', name: 'Goblet Squat', muscleGroup: 'Quads', secondaryMuscles: ['Glutes'], equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex-walking-lunge', name: 'Dumbbell Walking Lunges', muscleGroup: 'Quads', secondaryMuscles: ['Glutes'], equipment: 'Dumbbell', defaultRestSeconds: 90 },

  // Hamstrings
  { id: 'ex-rdl-bb', name: 'Barbell Romanian Deadlift', muscleGroup: 'Hamstrings', secondaryMuscles: ['Glutes', 'Back'], equipment: 'Barbell', defaultRestSeconds: 150 },
  { id: 'ex-rdl-db', name: 'Dumbbell Romanian Deadlift', muscleGroup: 'Hamstrings', secondaryMuscles: ['Glutes'], equipment: 'Dumbbell', defaultRestSeconds: 120 },
  { id: 'ex-lying-leg-curl', name: 'Lying Leg Curl', muscleGroup: 'Hamstrings', equipment: 'Machine', defaultRestSeconds: 75 },
  { id: 'ex-seated-leg-curl', name: 'Seated Leg Curl', muscleGroup: 'Hamstrings', equipment: 'Machine', defaultRestSeconds: 75 },
  { id: 'ex-nordic-curl', name: 'Nordic Hamstring Curl', muscleGroup: 'Hamstrings', equipment: 'Bodyweight', defaultRestSeconds: 90 },

  // Glutes
  { id: 'ex-hip-thrust', name: 'Barbell Hip Thrust', muscleGroup: 'Glutes', secondaryMuscles: ['Hamstrings'], equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex-cable-kickback', name: 'Cable Glute Kickback', muscleGroup: 'Glutes', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex-hip-abduction', name: 'Hip Abduction Machine', muscleGroup: 'Glutes', equipment: 'Machine', defaultRestSeconds: 60 },

  // Calves
  { id: 'ex-standing-calf', name: 'Standing Calf Raise', muscleGroup: 'Calves', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex-seated-calf', name: 'Seated Calf Raise', muscleGroup: 'Calves', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex-leg-press-calf', name: 'Leg Press Calf Press', muscleGroup: 'Calves', equipment: 'Machine', defaultRestSeconds: 60 },

  // Core
  { id: 'ex-hanging-leg-raise', name: 'Hanging Leg Raise', muscleGroup: 'Core', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex-cable-crunch', name: 'Kneeling Cable Crunch', muscleGroup: 'Core', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex-ab-wheel', name: 'Ab Wheel Rollout', muscleGroup: 'Core', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex-plank', name: 'Weighted Plank (sec)', muscleGroup: 'Core', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex-pallof-press', name: 'Cable Pallof Press', muscleGroup: 'Core', equipment: 'Cable', defaultRestSeconds: 60 },

  // Full Body & Cardio
  { id: 'ex-kb-swing', name: 'Kettlebell Swing', muscleGroup: 'Full Body', secondaryMuscles: ['Glutes', 'Hamstrings'], equipment: 'Kettlebell', defaultRestSeconds: 75 },
  { id: 'ex-farmers-walk', name: "Farmer's Carry", muscleGroup: 'Full Body', secondaryMuscles: ['Core', 'Back'], equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex-incline-walk', name: 'Incline Treadmill Walk (min)', muscleGroup: 'Cardio', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex-stairmaster', name: 'StairMaster (min)', muscleGroup: 'Cardio', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex-rowing-erg', name: 'Rowing Ergometer (min)', muscleGroup: 'Cardio', equipment: 'Machine', defaultRestSeconds: 60 },
];
