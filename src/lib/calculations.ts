import type { ActivityLevel, ExerciseSet, Goal, NutritionProfile, Sex } from '../types'
import {
  ACTIVITY_MULTIPLIERS,
  GOAL_ADJUSTMENTS,
  PROTEIN_PER_KG,
  SAFETY_FLOOR,
} from './constants'
import { round } from './utils'

export interface BmrInput {
  sex: Sex
  weightKg: number
  heightCm: number
  age: number
}

export interface CalorieTargets {
  bmr: number
  tdee: number
  minimum: number
  ideal: number
  adjustmentPct: number
  minimumSource: 'bmr' | 'safety' | 'custom'
}

export interface MacroTargets {
  protein: number
  carbs: number
  fat: number
  proteinKcal: number
  carbsKcal: number
  fatKcal: number
}

export interface NutritionPlan extends CalorieTargets, MacroTargets {
  proteinPerKg: number
}

export function calculateBmr({ sex, weightKg, heightCm, age }: BmrInput): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age
  return round(sex === 'male' ? base + 5 : base - 161)
}

export function calculateTdee(bmr: number, activityLevel: ActivityLevel): number {
  return round(bmr * ACTIVITY_MULTIPLIERS[activityLevel])
}

export function calculateCalorieTargets(
  profile: Pick<
    NutritionProfile,
    'sex' | 'weightKg' | 'heightCm' | 'age' | 'activityLevel' | 'goal' | 'customMinCalories'
  >,
): CalorieTargets {
  const bmr = calculateBmr(profile)
  const tdee = calculateTdee(bmr, profile.activityLevel)
  const adjustment = GOAL_ADJUSTMENTS[profile.goal]
  const ideal = round(tdee * (1 + adjustment))

  const safety = SAFETY_FLOOR[profile.sex]
  const custom = profile.customMinCalories
  const minimum = round(custom && custom > 0 ? custom : Math.max(bmr, safety))
  const minimumSource = custom && custom > 0 ? 'custom' : bmr >= safety ? 'bmr' : 'safety'

  return {
    bmr,
    tdee,
    minimum,
    ideal,
    adjustmentPct: round(adjustment * 100),
    minimumSource,
  }
}

export function calculateMacros(
  idealCalories: number,
  weightKg: number,
  goal: Goal,
  proteinPerKgOverride?: number | null,
): MacroTargets {
  const proteinPerKg =
    proteinPerKgOverride && proteinPerKgOverride > 0 ? proteinPerKgOverride : PROTEIN_PER_KG[goal]
  const protein = round(proteinPerKg * weightKg)
  const fat = round((idealCalories * 0.25) / 9)
  const remaining = idealCalories - protein * 4 - fat * 9
  const carbs = Math.max(0, round(remaining / 4))

  return {
    protein,
    carbs,
    fat,
    proteinKcal: protein * 4,
    carbsKcal: carbs * 4,
    fatKcal: fat * 9,
  }
}

export function calculateNutritionPlan(
  profile: Pick<
    NutritionProfile,
    | 'sex'
    | 'weightKg'
    | 'heightCm'
    | 'age'
    | 'activityLevel'
    | 'goal'
    | 'customMinCalories'
    | 'proteinPerKg'
  >,
): NutritionPlan {
  const targets = calculateCalorieTargets(profile)
  const macros = calculateMacros(targets.ideal, profile.weightKg, profile.goal, profile.proteinPerKg)
  const proteinPerKg =
    profile.proteinPerKg && profile.proteinPerKg > 0
      ? profile.proteinPerKg
      : PROTEIN_PER_KG[profile.goal]

  return { ...targets, ...macros, proteinPerKg }
}

/** Epley: 1RM = peso * (1 + reps / 30). */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0
  if (reps === 1) return weight
  return round(weight * (1 + reps / 30), 1)
}

export function setVolume(weight: number, reps: number, sets: number): number {
  return round(weight * reps * sets, 1)
}

export function sessionVolume(sets: Array<Pick<ExerciseSet, 'weight' | 'reps' | 'sets'>>): number {
  return round(
    sets.reduce((total, item) => total + item.weight * item.reps * item.sets, 0),
    1,
  )
}

export function calorieBalance(consumed: number, minimum: number, ideal: number) {
  const remainingToMinimum = Math.max(0, minimum - consumed)
  const remainingToIdeal = Math.max(0, ideal - consumed)
  const surplus = Math.max(0, consumed - ideal)
  const inSafeRange = consumed >= minimum && consumed <= ideal
  const belowMinimum = consumed < minimum

  return {
    remainingToMinimum,
    remainingToIdeal,
    surplus,
    inSafeRange,
    belowMinimum,
  }
}
