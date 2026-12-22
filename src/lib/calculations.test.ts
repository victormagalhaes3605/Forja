import { describe, expect, it } from 'vitest'
import { subDays } from 'date-fns'
import {
  calculateBmr,
  calculateCalorieTargets,
  calculateMacros,
  calculateNutritionPlan,
  calculateTdee,
  calorieBalance,
  estimateOneRepMax,
  sessionVolume,
  setVolume,
} from './calculations'
import { currentStreak } from './analytics'
import { toISODate } from './dates'
import type { WorkoutSession } from '../types'

describe('TMB / TDEE / metas calóricas', () => {
  it('calcula TMB masculina pela fórmula de Mifflin-St Jeor', () => {
    expect(calculateBmr({ sex: 'male', weightKg: 79, heightCm: 178, age: 29 })).toBe(1763)
  })

  it('calcula TMB feminina pela fórmula de Mifflin-St Jeor', () => {
    expect(calculateBmr({ sex: 'female', weightKg: 60, heightCm: 165, age: 30 })).toBe(1320)
  })

  it('aplica o multiplicador de atividade física', () => {
    expect(calculateTdee(1763, 'moderate')).toBe(2733)
    expect(calculateTdee(1763, 'sedentary')).toBe(2116)
  })

  it('calcula mínimo, ideal e ajuste para recomposição', () => {
    const targets = calculateCalorieTargets({
      sex: 'male',
      weightKg: 79,
      heightCm: 178,
      age: 29,
      activityLevel: 'moderate',
      goal: 'recomposition',
      customMinCalories: null,
    })
    expect(targets.bmr).toBe(1763)
    expect(targets.tdee).toBe(2733)
    expect(targets.ideal).toBe(2460)
    expect(targets.minimum).toBe(1763)
    expect(targets.minimumSource).toBe('bmr')
    expect(targets.adjustmentPct).toBe(-10)
  })

  it('aplica déficit de cutting e superávit de hipertrofia', () => {
    const base = {
      sex: 'female' as const,
      weightKg: 60,
      heightCm: 165,
      age: 30,
      activityLevel: 'moderate' as const,
      customMinCalories: null,
    }
    expect(calculateCalorieTargets({ ...base, goal: 'cutting' }).ideal).toBe(1637)
    expect(calculateCalorieTargets({ ...base, goal: 'maintenance' }).ideal).toBe(2046)
    expect(calculateCalorieTargets({ ...base, goal: 'hypertrophy' }).ideal).toBe(2251)
  })

  it('respeita piso customizado de calorias', () => {
    const targets = calculateCalorieTargets({
      sex: 'female',
      weightKg: 60,
      heightCm: 165,
      age: 30,
      activityLevel: 'light',
      goal: 'cutting',
      customMinCalories: 1400,
    })
    expect(targets.minimum).toBe(1400)
    expect(targets.minimumSource).toBe('custom')
  })

  it('calcula macros sugeridos (proteína por kg, gordura 25%, carbs no restante)', () => {
    const macros = calculateMacros(2460, 79, 'recomposition')
    expect(macros.protein).toBe(158)
    expect(macros.fat).toBe(68)
    expect(macros.carbs).toBe(304)
  })

  it('monta o plano nutricional completo', () => {
    const plan = calculateNutritionPlan({
      sex: 'male',
      weightKg: 79,
      heightCm: 178,
      age: 29,
      activityLevel: 'moderate',
      goal: 'recomposition',
      customMinCalories: null,
      proteinPerKg: null,
    })
    expect(plan.ideal).toBe(2460)
    expect(plan.proteinPerKg).toBe(2)
    expect(plan.protein).toBe(158)
  })

  it('classifica o saldo calórico do dia', () => {
    expect(calorieBalance(1200, 1800, 2400)).toMatchObject({
      remainingToMinimum: 600,
      remainingToIdeal: 1200,
      surplus: 0,
      belowMinimum: true,
      inSafeRange: false,
    })
    expect(calorieBalance(2100, 1800, 2400)).toMatchObject({
      remainingToMinimum: 0,
      remainingToIdeal: 300,
      surplus: 0,
      belowMinimum: false,
      inSafeRange: true,
    })
    expect(calorieBalance(2700, 1800, 2400)).toMatchObject({
      remainingToMinimum: 0,
      remainingToIdeal: 0,
      surplus: 300,
      belowMinimum: false,
      inSafeRange: false,
    })
  })
})

describe('1RM e volume', () => {
  it('estima 1RM com Epley', () => {
    expect(estimateOneRepMax(100, 5)).toBe(116.7)
    expect(estimateOneRepMax(80, 10)).toBe(106.7)
    expect(estimateOneRepMax(80, 1)).toBe(80)
  })

  it('retorna zero para entradas inválidas', () => {
    expect(estimateOneRepMax(0, 8)).toBe(0)
    expect(estimateOneRepMax(80, 0)).toBe(0)
  })

  it('calcula volume peso * reps * séries', () => {
    expect(setVolume(80, 8, 4)).toBe(2560)
    expect(
      sessionVolume([
        { weight: 80, reps: 8, sets: 4 },
        { weight: 60, reps: 10, sets: 3 },
      ]),
    ).toBe(4360)
  })
})

describe('streak de treinos', () => {
  const make = (date: string): WorkoutSession => ({
    id: date,
    date,
    muscleGroup: 'Full Body',
    notes: '',
    createdAt: `${date}T10:00:00.000Z`,
  })

  it('conta dias consecutivos incluindo hoje', () => {
    const today = new Date()
    const dates = [0, 1, 2].map((offset) => toISODate(subDays(today, offset)))
    expect(currentStreak(dates.map(make), toISODate(today))).toBe(3)
  })

  it('mantém a sequência quando o último treino foi ontem', () => {
    const today = new Date()
    const dates = [1, 2, 3].map((offset) => toISODate(subDays(today, offset)))
    expect(currentStreak(dates.map(make), toISODate(today))).toBe(3)
  })

  it('zera quando há dois dias sem treino', () => {
    const today = new Date()
    const dates = [2, 3].map((offset) => toISODate(subDays(today, offset)))
    expect(currentStreak(dates.map(make), toISODate(today))).toBe(0)
  })
})
