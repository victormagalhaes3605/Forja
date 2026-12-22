import { format, isSameMonth, parseISO, subDays } from 'date-fns'
import type {
  DailyCheckin,
  ExerciseSet,
  FoodEntry,
  WorkoutSession,
} from '../types'
import { estimateOneRepMax, sessionVolume } from './calculations'
import { lastNDates, ptBR, toISODate, todayISO } from './dates'
import { percentChange, round } from './utils'

export interface SessionWithSets extends WorkoutSession {
  sets: ExerciseSet[]
  volume: number
}

export interface ExerciseHistoryPoint {
  sessionId: string
  date: string
  muscleGroup: string
  maxWeight: number
  avgWeight: number
  estimated1RM: number
  volume: number
  totalSets: number
  avgRpe: number | null
}

export interface ExerciseSummary {
  latest: ExerciseHistoryPoint | null
  previous: ExerciseHistoryPoint | null
  variationPct: number
  bestOneRepMax: number
  bestWeight: number
  totalVolume: number
  sessionsCount: number
}

export interface NutritionTotals {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface NutritionPoint extends NutritionTotals {
  date: string
  label: string
  minimum: number
  ideal: number
  balance: number
}

export function groupSetsBySession(sets: ExerciseSet[]): Map<string, ExerciseSet[]> {
  const map = new Map<string, ExerciseSet[]>()
  for (const item of sets) {
    const list = map.get(item.sessionId)
    if (list) list.push(item)
    else map.set(item.sessionId, [item])
  }
  return map
}

export function withSets(sessions: WorkoutSession[], sets: ExerciseSet[]): SessionWithSets[] {
  const grouped = groupSetsBySession(sets)
  return sessions
    .map((session) => {
      const sessionSets = grouped.get(session.id) ?? []
      return { ...session, sets: sessionSets, volume: sessionVolume(sessionSets) }
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

export function sessionsInMonth(
  sessions: SessionWithSets[],
  month: Date,
): SessionWithSets[] {
  return sessions.filter((session) => isSameMonth(parseISO(session.date), month))
}

export function monthStats(sessions: SessionWithSets[], month: Date) {
  const list = sessionsInMonth(sessions, month)
  return {
    sessions: list.length,
    volume: round(list.reduce((total, item) => total + item.volume, 0), 1),
    muscleGroups: [...new Set(list.map((item) => item.muscleGroup))],
    trainingDays: new Set(list.map((item) => item.date)).size,
  }
}

export function exerciseOptions(sets: ExerciseSet[]): string[] {
  return [...new Set(sets.map((item) => item.exercise))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export function exerciseHistory(
  exercise: string,
  sessions: WorkoutSession[],
  sets: ExerciseSet[],
): ExerciseHistoryPoint[] {
  const sessionById = new Map(sessions.map((session) => [session.id, session]))
  const grouped = new Map<string, ExerciseSet[]>()

  for (const item of sets) {
    if (item.exercise !== exercise) continue
    const list = grouped.get(item.sessionId)
    if (list) list.push(item)
    else grouped.set(item.sessionId, [item])
  }

  const points: ExerciseHistoryPoint[] = []
  for (const [sessionId, items] of grouped) {
    const session = sessionById.get(sessionId)
    if (!session) continue
    const weights = items.map((item) => item.weight)
    const rpes = items.map((item) => item.rpe).filter((value): value is number => value != null)
    points.push({
      sessionId,
      date: session.date,
      muscleGroup: session.muscleGroup,
      maxWeight: Math.max(...weights),
      avgWeight: round(weights.reduce((total, value) => total + value, 0) / weights.length, 1),
      estimated1RM: Math.max(...items.map((item) => estimateOneRepMax(item.weight, item.reps))),
      volume: sessionVolume(items),
      totalSets: items.reduce((total, item) => total + item.sets, 0),
      avgRpe: rpes.length ? round(rpes.reduce((total, value) => total + value, 0) / rpes.length, 1) : null,
    })
  }

  return points.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export function summarizeExercise(history: ExerciseHistoryPoint[]): ExerciseSummary {
  const latest = history.length ? history[history.length - 1] : null
  const previous = history.length > 1 ? history[history.length - 2] : null
  return {
    latest,
    previous,
    variationPct: latest && previous ? percentChange(latest.maxWeight, previous.maxWeight) : 0,
    bestOneRepMax: history.length ? Math.max(...history.map((item) => item.estimated1RM)) : 0,
    bestWeight: history.length ? Math.max(...history.map((item) => item.maxWeight)) : 0,
    totalVolume: round(history.reduce((total, item) => total + item.volume, 0), 1),
    sessionsCount: history.length,
  }
}

export function nutritionTotalsForDate(foods: FoodEntry[], date: string): NutritionTotals {
  return foods
    .filter((item) => item.date === date)
    .reduce<NutritionTotals>(
      (total, item) => ({
        calories: round(total.calories + item.calories, 1),
        protein: round(total.protein + item.protein, 1),
        carbs: round(total.carbs + item.carbs, 1),
        fat: round(total.fat + item.fat, 1),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    )
}

export function dailyNutritionMap(foods: FoodEntry[]): Map<string, NutritionTotals> {
  const map = new Map<string, NutritionTotals>()
  for (const item of foods) {
    const current = map.get(item.date) ?? { calories: 0, protein: 0, carbs: 0, fat: 0 }
    map.set(item.date, {
      calories: round(current.calories + item.calories, 1),
      protein: round(current.protein + item.protein, 1),
      carbs: round(current.carbs + item.carbs, 1),
      fat: round(current.fat + item.fat, 1),
    })
  }
  return map
}

export function nutritionSeries(
  foods: FoodEntry[],
  days: number,
  minimum: number,
  ideal: number,
  end: Date = new Date(),
): NutritionPoint[] {
  const totals = dailyNutritionMap(foods)
  return lastNDates(days, end).map((date) => {
    const day = totals.get(date) ?? { calories: 0, protein: 0, carbs: 0, fat: 0 }
    return {
      ...day,
      date,
      label: format(parseISO(date), 'dd/MM', { locale: ptBR }),
      minimum,
      ideal,
      balance: round(day.calories - ideal, 1),
    }
  })
}

export function currentStreak(sessions: WorkoutSession[], today: string = todayISO()): number {
  const dates = new Set(sessions.map((session) => session.date))
  let cursor = parseISO(today)
  if (!dates.has(today)) {
    cursor = subDays(cursor, 1)
  }
  let streak = 0
  while (dates.has(toISODate(cursor))) {
    streak += 1
    cursor = subDays(cursor, 1)
  }
  return streak
}

export function sessionsOnDate(sessions: SessionWithSets[], date: string): SessionWithSets[] {
  return sessions.filter((session) => session.date === date)
}

export function checkinForDate(checkins: DailyCheckin[], date: string): DailyCheckin | null {
  return checkins.find((checkin) => checkin.date === date) ?? null
}

export function latestCheckin(checkins: DailyCheckin[]): DailyCheckin | null {
  if (!checkins.length) return null
  return [...checkins].sort((a, b) => (a.date < b.date ? 1 : -1))[0]
}

export function foodsForDate(foods: FoodEntry[], date: string): FoodEntry[] {
  return foods
    .filter((item) => item.date === date)
    .sort((a, b) => a.time.localeCompare(b.time))
}

export function groupFoodsByMeal(foods: FoodEntry[]): Map<string, FoodEntry[]> {
  const map = new Map<string, FoodEntry[]>()
  for (const item of foods) {
    const list = map.get(item.meal)
    if (list) list.push(item)
    else map.set(item.meal, [item])
  }
  return map
}
