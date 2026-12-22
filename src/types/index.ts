import type { TrainingPlan } from '../lib/trainingPlan'

export type Sex = 'male' | 'female'

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'athlete'

export type Goal = 'cutting' | 'recomposition' | 'maintenance' | 'hypertrophy'

export interface WorkoutSession {
  id: string
  date: string
  muscleGroup: string
  notes: string
  createdAt: string
}

export interface ExerciseSet {
  id: string
  sessionId: string
  exercise: string
  weight: number
  reps: number
  sets: number
  rpe: number | null
  createdAt: string
}

export interface NutritionProfile {
  id: string
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  activityLevel: ActivityLevel
  goal: Goal
  customMinCalories: number | null
  proteinPerKg: number | null
  updatedAt: string
}

export interface FoodEntry {
  id: string
  date: string
  name: string
  meal: string
  time: string
  quantity: string
  calories: number
  protein: number
  carbs: number
  fat: number
  createdAt: string
}

export interface DailyCheckin {
  id: string
  date: string
  weightKg: number | null
  sleepHours: number | null
  steps: number | null
  notes: string
}

export interface DataSnapshot {
  sessions: WorkoutSession[]
  sets: ExerciseSet[]
  profile: NutritionProfile
  foods: FoodEntry[]
  checkins: DailyCheckin[]
  plan: TrainingPlan
}

export interface NewExerciseSetInput {
  exercise: string
  weight: number
  reps: number
  sets: number
  rpe?: number | null
}

export interface NewWorkoutInput {
  date: string
  muscleGroup: string
  notes?: string
  sets: NewExerciseSetInput[]
}

export type NewFoodInput = Omit<FoodEntry, 'id' | 'createdAt'>

export type FoodPatch = Partial<Omit<FoodEntry, 'id' | 'createdAt'>>

export interface NewCheckinInput {
  date: string
  weightKg?: number | null
  sleepHours?: number | null
  steps?: number | null
  notes?: string
}

export interface ImportResult {
  sessions: number
  exercises: number
  foods: number
  checkins: number
}
