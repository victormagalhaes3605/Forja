import { z } from 'zod'
import type { DataSnapshot } from '../types'
import { round } from './utils'
import { toISODate, todayISO } from './dates'
import { isValid, parseISO } from 'date-fns'

export interface GeminiExercise {
  exercise: string
  weight: number
  reps: number
  sets: number
  rpe: number | null
}

export interface GeminiMeal {
  name: string
  meal: string
  time: string
  quantity: string
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface GeminiCheckin {
  weightKg: number | null
  sleepHours: number | null
  steps: number | null
  notes: string
}

export interface GeminiDay {
  date: string
  muscleGroup: string
  notes: string
  exercises: GeminiExercise[]
  meals: GeminiMeal[]
  checkin: GeminiCheckin | null
}

export interface GeminiPayload {
  version: number
  days: GeminiDay[]
}

export interface GeminiParseResult {
  payload: GeminiPayload
  warnings: string[]
}

export interface ImportPreviewDay {
  date: string
  muscleGroup: string
  exerciseCount: number
  setCount: number
  mealCount: number
  calories: number
  checkin: boolean
  existingSession: boolean
}

export interface ImportPreview {
  days: ImportPreviewDay[]
  totalExercises: number
  totalSets: number
  totalMeals: number
  totalCalories: number
  checkins: number
  newSessions: number
  mergedSessions: number
}

const exerciseSchema = z.object({
  exercise: z.string().min(1),
  weight: z.number().finite().nonnegative(),
  reps: z.number().int().positive(),
  sets: z.number().int().positive(),
  rpe: z.number().min(0).max(10).nullable(),
})

const mealSchema = z.object({
  name: z.string().min(1),
  meal: z.string().min(1),
  time: z.string(),
  quantity: z.string(),
  calories: z.number().finite().nonnegative(),
  protein: z.number().finite().nonnegative(),
  carbs: z.number().finite().nonnegative(),
  fat: z.number().finite().nonnegative(),
})

const checkinSchema = z.object({
  weightKg: z.number().finite().positive().nullable(),
  sleepHours: z.number().finite().min(0).max(24).nullable(),
  steps: z.number().int().nonnegative().nullable(),
  notes: z.string(),
})

const daySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  muscleGroup: z.string().min(1),
  notes: z.string(),
  exercises: z.array(exerciseSchema),
  meals: z.array(mealSchema),
  checkin: checkinSchema.nullable(),
})

const payloadSchema = z.object({
  version: z.number(),
  days: z.array(daySchema).min(1),
})

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asRecord(value: unknown): UnknownRecord | null {
  return isRecord(value) ? value : null
}

function normalizeKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function pick(source: unknown, aliases: string[]): unknown {
  if (!isRecord(source)) return undefined
  const map = new Map<string, unknown>()
  for (const [key, value] of Object.entries(source)) {
    map.set(normalizeKey(key), value)
  }
  for (const alias of aliases) {
    const value = map.get(normalizeKey(alias))
    if (value !== undefined && value !== null) return value
  }
  return undefined
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') {
    let text = value.trim().replace(/[^\d,.-]/g, '')
    if (!text) return null
    if (text.includes(',') && text.includes('.')) {
      text = text.replace(/\./g, '').replace(',', '.')
    } else if (text.includes(',')) {
      text = text.replace(',', '.')
    } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
      text = text.replace(/\./g, '')
    }
    const parsed = Number(text)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function toText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  return ''
}

function normalizeDate(value: unknown, warnings: string[]): string {
  if (typeof value !== 'string' || !value.trim()) {
    warnings.push('Data ausente em um dos registros. Usando a data de hoje.')
    return todayISO()
  }
  const text = value.trim()
  const lower = text.toLowerCase()
  if (['hoje', 'today', 'agora', 'now'].includes(lower)) return todayISO()

  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    const date = parseISO(`${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`)
    if (isValid(date)) return toISODate(date)
  }

  const brMatch = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (brMatch) {
    const year = brMatch[3].length === 2 ? 2000 + Number(brMatch[3]) : Number(brMatch[3])
    const date = new Date(year, Number(brMatch[2]) - 1, Number(brMatch[1]))
    if (isValid(date)) return toISODate(date)
  }

  const parsed = new Date(text)
  if (isValid(parsed)) return toISODate(parsed)

  warnings.push(`Data "${text}" não reconhecida. Usando a data de hoje.`)
  return todayISO()
}

export function extractJson(text: string): unknown {
  const trimmed = text.trim()
  if (!trimmed) throw new Error('Cole o JSON ou o resumo gerado pelo Gemini.')

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : trimmed

  try {
    return JSON.parse(candidate)
  } catch {
    const start = candidate.search(/[[{]/)
    if (start === -1) {
      throw new Error('Nenhum JSON encontrado no texto colado. Inclua um objeto { ... } ou array [ ... ].')
    }
    const open = candidate[start]
    const close = open === '{' ? '}' : ']'
    let depth = 0
    let inString = false
    let escaped = false

    for (let index = start; index < candidate.length; index += 1) {
      const char = candidate[index]
      if (inString) {
        if (escaped) escaped = false
        else if (char === '\\') escaped = true
        else if (char === '"') inString = false
        continue
      }
      if (char === '"') {
        inString = true
      } else if (char === open) {
        depth += 1
      } else if (char === close) {
        depth -= 1
        if (depth === 0) {
          const jsonText = candidate.slice(start, index + 1)
          try {
            return JSON.parse(jsonText)
          } catch {
            break
          }
        }
      }
    }
    throw new Error('JSON inválido. Verifique vírgulas, aspas e chaves antes de tentar novamente.')
  }
}

function normalizeExercise(raw: unknown): GeminiExercise | null {
  const record = asRecord(raw)
  if (!record) return null
  const exercise = toText(pick(record, ['exercise', 'exercicio', 'name', 'nome', 'lift']))
  const weight = toNumber(pick(record, ['weight', 'peso', 'carga', 'kg', 'load']))
  const reps = toNumber(pick(record, ['reps', 'repeticoes', 'repeticao', 'rep']))
  const sets = toNumber(pick(record, ['sets', 'series', 'serie', 'set']))
  if (!exercise || weight === null || reps === null || sets === null) return null
  const rpeRaw = toNumber(pick(record, ['rpe', 'esforco', 'intensidade']))
  return {
    exercise,
    weight: Math.max(0, round(weight, 2)),
    reps: Math.max(1, Math.round(reps)),
    sets: Math.max(1, Math.round(sets)),
    rpe: rpeRaw !== null && rpeRaw >= 0 && rpeRaw <= 10 ? round(rpeRaw, 1) : null,
  }
}

function normalizeMeal(raw: unknown, fallbackMeal?: string): GeminiMeal | null {
  const record = asRecord(raw)
  if (!record) return null
  const name = toText(pick(record, ['name', 'nome', 'food', 'alimento', 'item', 'descricao']))
  if (!name) return null
  const meal = toText(pick(record, ['meal', 'refeicao', 'comida', 'periodo'])) || fallbackMeal || 'Refeição'
  const time = toText(pick(record, ['time', 'horario', 'hora']))
  const quantity = toText(pick(record, ['quantity', 'quantidade', 'qtd', 'porcao', 'portion']))
  const protein = Math.max(0, toNumber(pick(record, ['protein', 'proteina', 'prot'])) ?? 0)
  const carbs = Math.max(0, toNumber(pick(record, ['carbs', 'carbo', 'carboidrato', 'carboidratos'])) ?? 0)
  const fat = Math.max(0, toNumber(pick(record, ['fat', 'gordura', 'gorduras', 'lipidios'])) ?? 0)
  const caloriesRaw = toNumber(pick(record, ['calories', 'calorias', 'kcal', 'energy', 'energia']))
  const calories = caloriesRaw ?? protein * 4 + carbs * 4 + fat * 9
  return {
    name,
    meal,
    time,
    quantity,
    calories: Math.max(0, round(calories, 1)),
    protein: round(protein, 1),
    carbs: round(carbs, 1),
    fat: round(fat, 1),
  }
}

function flattenMeals(raw: unknown, warnings: string[]): GeminiMeal[] {
  const meals: GeminiMeal[] = []
  if (Array.isArray(raw)) {
    raw.forEach((item) => {
      const meal = normalizeMeal(item)
      if (meal) meals.push(meal)
      else warnings.push('Uma refeição foi ignorada por falta de nome ou dados válidos.')
    })
    return meals
  }
  if (isRecord(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      if (Array.isArray(value)) {
        value.forEach((item) => {
          const meal = normalizeMeal(item, key)
          if (meal) meals.push(meal)
          else warnings.push(`Um item da refeição "${key}" foi ignorado.`)
        })
      } else {
        const meal = normalizeMeal(value, key)
        if (meal) meals.push(meal)
      }
    }
  }
  return meals
}

function normalizeCheckin(raw: unknown): GeminiCheckin | null {
  const record = asRecord(raw)
  if (!record) return null
  const weightKg = toNumber(pick(record, ['weightKg', 'weight_kg', 'pesoKg', 'peso', 'weight']))
  const sleepHours = toNumber(pick(record, ['sleepHours', 'sleep_hours', 'sono', 'horasSono']))
  const stepsRaw = toNumber(pick(record, ['steps', 'passos', 'passosDia']))
  const notes = toText(pick(record, ['notes', 'notas', 'observacoes', 'observacao']))
  const steps = stepsRaw !== null ? Math.max(0, Math.round(stepsRaw)) : null
  if (weightKg === null && sleepHours === null && steps === null && !notes) return null
  return {
    weightKg: weightKg !== null && weightKg > 0 ? round(weightKg, 1) : null,
    sleepHours: sleepHours !== null && sleepHours >= 0 && sleepHours <= 24 ? round(sleepHours, 1) : null,
    steps,
    notes,
  }
}

function normalizeDay(raw: unknown, warnings: string[], index: number): GeminiDay | null {
  const record = asRecord(raw)
  if (!record) {
    warnings.push(`Registro ${index + 1} ignorado: não é um objeto.`)
    return null
  }
  const workout = asRecord(pick(record, ['workout', 'treino']))

  const date = normalizeDate(pick(record, ['date', 'data', 'dia', 'day']), warnings)
  const muscleGroup =
    toText(pick(record, ['muscleGroup', 'muscle_group', 'grupoMuscular', 'grupo', 'ficha', 'categoria'])) ||
    toText(pick(workout, ['muscleGroup', 'muscle_group', 'grupoMuscular', 'grupo', 'ficha', 'categoria'])) ||
    'Full Body'
  const notes =
    toText(pick(record, ['notes', 'notas', 'observacoes', 'observacao'])) ||
    toText(pick(workout, ['notes', 'notas', 'observacoes', 'observacao']))

  let exercisesRaw =
    pick(record, ['exercises', 'exercicios', 'workoutExercises', 'sets', 'series']) ??
    pick(workout, ['exercises', 'exercicios', 'workoutExercises', 'sets', 'series'])
  if (!Array.isArray(exercisesRaw)) {
    const hasRecordExercise = pick(record, ['exercise', 'exercicio']) !== undefined
    const hasWorkoutExercise = pick(workout, ['exercise', 'exercicio']) !== undefined
    if (hasRecordExercise) exercisesRaw = [record]
    else if (hasWorkoutExercise) exercisesRaw = [workout]
    else exercisesRaw = []
  }

  const exercises: GeminiExercise[] = []
  if (Array.isArray(exercisesRaw)) {
    exercisesRaw.forEach((item) => {
      const exercise = normalizeExercise(item)
      if (exercise) exercises.push(exercise)
      else warnings.push(`Exercício inválido ignorado no dia ${date}. Confira nome, carga, reps e séries.`)
    })
  }

  const mealsRaw =
    pick(record, ['meals', 'refeicoes', 'alimentos', 'foods', 'comidas', 'dieta']) ??
    pick(workout, ['meals', 'refeicoes', 'alimentos', 'foods', 'comidas'])
  const meals = flattenMeals(mealsRaw, warnings)

  const checkin = normalizeCheckin(
    pick(record, ['checkin', 'check_in', 'checkinDiario', 'dailyCheckin', 'checkin_do_dia']),
  )

  if (!exercises.length && !meals.length && !checkin) {
    warnings.push(`Registro de ${date} não contém treino, refeições ou check-in. Foi ignorado.`)
    return null
  }

  return { date, muscleGroup, notes, exercises, meals, checkin }
}

export function parseGeminiJson(raw: unknown): GeminiParseResult {
  const warnings: string[] = []
  let daysRaw: unknown[]

  if (Array.isArray(raw)) {
    daysRaw = raw
  } else if (isRecord(raw)) {
    const nested = pick(raw, ['days', 'dias', 'sessions', 'sessoes', 'registros', 'entries'])
    daysRaw = Array.isArray(nested) ? nested : [raw]
  } else {
    throw new Error('O JSON precisa ser um objeto ou uma lista de registros.')
  }

  if (!daysRaw.length) throw new Error('O JSON não contém nenhum dia para importar.')

  const days = daysRaw
    .map((item, index) => normalizeDay(item, warnings, index))
    .filter((item): item is GeminiDay => item !== null)

  if (!days.length) {
    const hasEmptyDays =
      warnings.length > 0 &&
      warnings.every((warning) => warning.includes('não contém treino') || warning.startsWith('Data '))
    if (hasEmptyDays) {
      throw new Error(
        'O JSON foi lido, mas nenhum dia tem treino, refeições ou check-in preenchidos. Gere o resumo com o prompt modelo (ou clique em "Colar exemplo") e tente de novo.',
      )
    }
    throw new Error('Nenhum registro válido encontrado. Confira o contrato JSON do prompt modelo.')
  }

  const version =
    (isRecord(raw) ? toNumber(pick(raw, ['version', 'versao'])) : null) ?? 1

  const parsed = payloadSchema.safeParse({ version, days })
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 4)
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join(' · ')
    throw new Error(`Falha na validação Zod: ${issues}`)
  }

  return { payload: parsed.data, warnings }
}

export function parseGeminiInput(text: string): GeminiParseResult {
  return parseGeminiJson(extractJson(text))
}

export function buildImportPreview(payload: GeminiPayload, data: DataSnapshot): ImportPreview {
  const days: ImportPreviewDay[] = payload.days.map((day) => {
    const existingSession = data.sessions.some(
      (session) => session.date === day.date && session.muscleGroup === day.muscleGroup,
    )
    return {
      date: day.date,
      muscleGroup: day.muscleGroup,
      exerciseCount: day.exercises.length,
      setCount: day.exercises.reduce((total, item) => total + item.sets, 0),
      mealCount: day.meals.length,
      calories: round(day.meals.reduce((total, item) => total + item.calories, 0), 1),
      checkin: Boolean(day.checkin),
      existingSession,
    }
  })

  return {
    days,
    totalExercises: days.reduce((total, day) => total + day.exerciseCount, 0),
    totalSets: days.reduce((total, day) => total + day.setCount, 0),
    totalMeals: days.reduce((total, day) => total + day.mealCount, 0),
    totalCalories: round(days.reduce((total, day) => total + day.calories, 0), 1),
    checkins: days.filter((day) => day.checkin).length,
    newSessions: days.filter((day) => day.exerciseCount > 0 && !day.existingSession).length,
    mergedSessions: days.filter((day) => day.exerciseCount > 0 && day.existingSession).length,
  }
}
