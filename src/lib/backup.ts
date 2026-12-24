import { isValid, parseISO } from 'date-fns'
import { z } from 'zod'
import type { DataSnapshot, DailyCheckin, ExerciseSet, FoodEntry, WorkoutSession } from '../types'
import { normalizeTrainingPlan } from './trainingPlan'

export const BACKUP_VERSION = 1
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024

export interface BackupSummary {
  sessions: number
  exercises: number
  foods: number
  checkins: number
  planWorkouts: number
}

export interface BackupFile extends DataSnapshot {
  version: number
  exportedAt: string
}

export interface ParsedBackup {
  snapshot: DataSnapshot
  summary: BackupSummary
  exportedAt: string | null
}

const text = z.string({
  required_error: 'Campo obrigatório.',
  invalid_type_error: 'Texto inválido.',
})

const id = text.min(1, 'ID obrigatório.')

const number = z
  .number({
    required_error: 'Campo obrigatório.',
    invalid_type_error: 'Número inválido.',
  })
  .finite('Número inválido.')

const date = text
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (use AAAA-MM-DD).')
  .refine((value) => isValid(parseISO(value)), { message: 'Data inválida.' })

const timestamp = text.min(1, 'Data/hora obrigatória.')

const sessionSchema = z.object({
  id,
  date,
  muscleGroup: text.min(1, 'Grupo muscular obrigatório.'),
  notes: text,
  createdAt: timestamp,
})

const setSchema = z.object({
  id,
  sessionId: id,
  exercise: text.min(1, 'Exercício obrigatório.'),
  weight: number.nonnegative('Carga não pode ser negativa.'),
  reps: number.int('Repetições devem ser inteiras.').positive('Repetições devem ser positivas.'),
  sets: number.int('Séries devem ser inteiras.').positive('Séries devem ser positivas.'),
  rpe: number.min(0, 'RPE deve ficar entre 0 e 10.').max(10, 'RPE deve ficar entre 0 e 10.').nullable(),
  createdAt: timestamp,
})

const profileSchema = z.object({
  id,
  sex: z.enum(['male', 'female'], { errorMap: () => ({ message: 'Sexo inválido.' }) }),
  age: number.int('Idade deve ser inteira.').min(1).max(129),
  heightCm: number.positive('Altura deve ser positiva.'),
  weightKg: number.positive('Peso deve ser positivo.'),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'high', 'athlete'], {
    errorMap: () => ({ message: 'Nível de atividade inválido.' }),
  }),
  goal: z.enum(['cutting', 'recomposition', 'maintenance', 'hypertrophy'], {
    errorMap: () => ({ message: 'Objetivo inválido.' }),
  }),
  customMinCalories: number.positive('Piso calórico deve ser positivo.').nullable(),
  proteinPerKg: number.positive('Proteína por kg deve ser positiva.').nullable(),
  updatedAt: timestamp,
})

const foodSchema = z.object({
  id,
  date,
  name: text.min(1, 'Nome do alimento obrigatório.'),
  meal: text.min(1, 'Refeição obrigatória.'),
  time: text,
  quantity: text,
  calories: number.nonnegative('Calorias não podem ser negativas.'),
  protein: number.nonnegative('Proteína não pode ser negativa.'),
  carbs: number.nonnegative('Carboidratos não podem ser negativos.'),
  fat: number.nonnegative('Gordura não pode ser negativa.'),
  createdAt: timestamp,
})

const checkinSchema = z.object({
  id,
  date,
  weightKg: number.positive('Peso deve ser positivo.').nullable(),
  sleepHours: number.min(0, 'Sono deve ficar entre 0 e 24 horas.').max(24, 'Sono deve ficar entre 0 e 24 horas.').nullable(),
  steps: number.int('Passos devem ser inteiros.').nonnegative('Passos não podem ser negativos.').nullable(),
  notes: text,
})

const backupSchema = z.object({
  version: number.refine((value) => value === BACKUP_VERSION, {
    message: `Versão de backup não suportada (esperado: ${BACKUP_VERSION}).`,
  }),
  exportedAt: text.optional(),
  sessions: z.array(sessionSchema, {
    required_error: 'Lista de treinos ausente.',
    invalid_type_error: 'Lista de treinos inválida.',
  }),
  sets: z.array(setSchema, {
    required_error: 'Lista de exercícios ausente.',
    invalid_type_error: 'Lista de exercícios inválida.',
  }),
  foods: z.array(foodSchema, {
    required_error: 'Lista de refeições ausente.',
    invalid_type_error: 'Lista de refeições inválida.',
  }),
  checkins: z.array(checkinSchema, {
    required_error: 'Lista de check-ins ausente.',
    invalid_type_error: 'Lista de check-ins inválida.',
  }),
  profile: profileSchema,
  plan: z.unknown(),
})

function issuePath(path: (string | number)[]): string {
  return path.length ? path.join('.') : 'arquivo'
}

function invalidBackup(details: string[]): Error {
  const shown = details.slice(0, 4).join('; ')
  const remaining = details.length > 4 ? `; e mais ${details.length - 4} problema(s)` : ''
  return new Error(`Backup inválido: ${shown}${remaining}.`)
}

function summaryOf(snapshot: DataSnapshot): BackupSummary {
  return {
    sessions: snapshot.sessions.length,
    exercises: snapshot.sets.length,
    foods: snapshot.foods.length,
    checkins: snapshot.checkins.length,
    planWorkouts: snapshot.plan.workouts.length,
  }
}

export function createBackup(snapshot: DataSnapshot, now = new Date()): BackupFile {
  return {
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    ...snapshot,
  }
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2)
}

export function parseBackup(source: string): ParsedBackup {
  if (!source.trim()) throw new Error('Arquivo vazio. Selecione um backup JSON do FORJA.')

  let raw: unknown
  try {
    raw = JSON.parse(source)
  } catch {
    throw new Error('Arquivo inválido: não foi possível ler o JSON.')
  }

  const result = backupSchema.safeParse(raw)
  if (!result.success) {
    throw invalidBackup(
      result.error.issues.map((issue) => `${issuePath(issue.path)}: ${issue.message}`),
    )
  }

  const value = result.data
  const plan = normalizeTrainingPlan(value.plan)
  if (!plan) throw new Error('Backup inválido: plan: plano de treino ausente ou sem treinos válidos.')

  const errors: string[] = []
  const sessionIds = new Set<string>()
  const sessionSlots = new Set<string>()
  const sessionById = new Map<string, WorkoutSession>()

  value.sessions.forEach((session, index) => {
    if (sessionIds.has(session.id)) {
      errors.push(`sessions.${index}.id: ID duplicado.`)
    } else {
      sessionIds.add(session.id)
    }
    const slot = `${session.date}\u0000${session.muscleGroup}`
    if (sessionSlots.has(slot)) {
      errors.push(`sessions.${index}: já existe sessão nessa data e grupo muscular.`)
    } else {
      sessionSlots.add(slot)
    }
    const normalized: WorkoutSession = {
      id: session.id,
      date: session.date,
      muscleGroup: session.muscleGroup,
      notes: session.notes,
      createdAt: session.createdAt,
    }
    if (!sessionById.has(session.id)) sessionById.set(session.id, normalized)
  })

  const setIds = new Set<string>()
  value.sets.forEach((item, index) => {
    if (setIds.has(item.id)) errors.push(`sets.${index}.id: ID duplicado.`)
    else setIds.add(item.id)
    if (!sessionById.has(item.sessionId)) {
      errors.push(`sets.${index}.sessionId: sessão inexistente (${item.sessionId}).`)
    }
  })

  const foodIds = new Set<string>()
  value.foods.forEach((item, index) => {
    if (foodIds.has(item.id)) errors.push(`foods.${index}.id: ID duplicado.`)
    else foodIds.add(item.id)
  })

  const checkinIds = new Set<string>()
  const checkinDates = new Set<string>()
  value.checkins.forEach((item, index) => {
    if (checkinIds.has(item.id)) errors.push(`checkins.${index}.id: ID duplicado.`)
    else checkinIds.add(item.id)
    if (checkinDates.has(item.date)) {
      errors.push(`checkins.${index}.date: já existe check-in nessa data.`)
    } else {
      checkinDates.add(item.date)
    }
  })

  if (errors.length) throw invalidBackup(errors)

  const sessions: WorkoutSession[] = [...sessionById.values()]

  const sets: ExerciseSet[] = value.sets.map((item) => ({
    id: item.id,
    sessionId: item.sessionId,
    exercise: item.exercise,
    weight: item.weight,
    reps: item.reps,
    sets: item.sets,
    rpe: item.rpe,
    createdAt: item.createdAt,
  }))

  const foods: FoodEntry[] = value.foods.map((item) => ({
    id: item.id,
    date: item.date,
    name: item.name,
    meal: item.meal,
    time: item.time,
    quantity: item.quantity,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    createdAt: item.createdAt,
  }))

  const checkins: DailyCheckin[] = value.checkins.map((item) => ({
    id: item.id,
    date: item.date,
    weightKg: item.weightKg,
    sleepHours: item.sleepHours,
    steps: item.steps,
    notes: item.notes,
  }))

  const snapshot: DataSnapshot = {
    sessions,
    sets,
    foods,
    checkins,
    profile: { ...value.profile },
    plan,
  }

  return {
    snapshot,
    summary: summaryOf(snapshot),
    exportedAt: value.exportedAt ?? null,
  }
}
