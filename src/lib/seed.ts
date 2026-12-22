import { getDay, subDays } from 'date-fns'
import type {
  DailyCheckin,
  DataSnapshot,
  ExerciseSet,
  FoodEntry,
  WorkoutSession,
} from '../types'
import { DEFAULT_PROFILE } from './constants'
import { toISODate } from './dates'
import { cloneTrainingPlan, TRAINING_PLAN } from './trainingPlan'
import { round, uid } from './utils'

interface ExerciseTemplate {
  name: string
  base: number
  reps: number
  sets: number
}

interface WorkoutTemplate {
  group: string
  exercises: ExerciseTemplate[]
}

interface FoodTemplate {
  name: string
  quantity: string
  calories: number
  protein: number
  carbs: number
  fat: number
}

interface MealTemplate {
  meal: string
  time: string
  items: FoodTemplate[]
}

const WORKOUT_BY_WEEKDAY: Record<number, WorkoutTemplate> = {
  1: {
    group: 'Peito & Tríceps',
    exercises: [
      { name: 'Supino Reto', base: 72.5, reps: 8, sets: 4 },
      { name: 'Supino Inclinado', base: 55, reps: 10, sets: 3 },
      { name: 'Crucifixo', base: 20, reps: 12, sets: 3 },
      { name: 'Tríceps Corda', base: 32.5, reps: 12, sets: 3 },
      { name: 'Tríceps Testa', base: 27.5, reps: 10, sets: 3 },
    ],
  },
  2: {
    group: 'Costas & Bíceps',
    exercises: [
      { name: 'Remada Curvada', base: 70, reps: 8, sets: 4 },
      { name: 'Puxada Frontal', base: 62.5, reps: 10, sets: 3 },
      { name: 'Remada Baixa', base: 60, reps: 10, sets: 3 },
      { name: 'Rosca Direta', base: 30, reps: 10, sets: 3 },
      { name: 'Rosca Martelo', base: 14, reps: 12, sets: 3 },
    ],
  },
  4: {
    group: 'Pernas',
    exercises: [
      { name: 'Agachamento Livre', base: 100, reps: 8, sets: 4 },
      { name: 'Leg Press', base: 180, reps: 10, sets: 4 },
      { name: 'Cadeira Extensora', base: 65, reps: 12, sets: 3 },
      { name: 'Mesa Flexora', base: 55, reps: 10, sets: 3 },
      { name: 'Panturrilha em Pé', base: 90, reps: 15, sets: 4 },
    ],
  },
  5: {
    group: 'Ombros',
    exercises: [
      { name: 'Desenvolvimento Militar', base: 45, reps: 8, sets: 4 },
      { name: 'Elevação Lateral', base: 14, reps: 12, sets: 4 },
      { name: 'Elevação Frontal', base: 12, reps: 12, sets: 3 },
      { name: 'Face Pull', base: 30, reps: 15, sets: 3 },
    ],
  },
  6: {
    group: 'Full Body',
    exercises: [
      { name: 'Levantamento Terra', base: 120, reps: 6, sets: 4 },
      { name: 'Supino Reto', base: 70, reps: 8, sets: 3 },
      { name: 'Agachamento Livre', base: 90, reps: 8, sets: 3 },
      { name: 'Remada Curvada', base: 65, reps: 8, sets: 3 },
      { name: 'Abdominal na Polia', base: 35, reps: 15, sets: 3 },
    ],
  },
}

const MEAL_TEMPLATES: MealTemplate[] = [
  {
    meal: 'Café da manhã',
    time: '07:15',
    items: [
      { name: 'Pão integral', quantity: '2 fatias', calories: 160, protein: 8, carbs: 28, fat: 2 },
      { name: 'Ovos mexidos', quantity: '2 unidades', calories: 180, protein: 14, carbs: 2, fat: 12 },
      { name: 'Café com leite', quantity: '200 ml', calories: 95, protein: 6, carbs: 9, fat: 4 },
    ],
  },
  {
    meal: 'Almoço',
    time: '12:30',
    items: [
      { name: 'Arroz integral', quantity: '150 g', calories: 190, protein: 4, carbs: 40, fat: 1 },
      { name: 'Feijão carioca', quantity: '100 g', calories: 120, protein: 8, carbs: 20, fat: 1 },
      { name: 'Frango grelhado', quantity: '180 g', calories: 300, protein: 55, carbs: 0, fat: 7 },
      { name: 'Salada de folhas', quantity: '80 g', calories: 45, protein: 2, carbs: 7, fat: 1 },
      { name: 'Azeite de oliva', quantity: '5 ml', calories: 45, protein: 0, carbs: 0, fat: 5 },
    ],
  },
  {
    meal: 'Lanche',
    time: '16:00',
    items: [
      { name: 'Whey protein', quantity: '30 g', calories: 120, protein: 24, carbs: 3, fat: 1 },
      { name: 'Banana', quantity: '1 unidade', calories: 90, protein: 1, carbs: 23, fat: 0 },
      { name: 'Pasta de amendoim', quantity: '15 g', calories: 90, protein: 4, carbs: 3, fat: 8 },
    ],
  },
  {
    meal: 'Pré-treino',
    time: '18:15',
    items: [
      { name: 'Tapioca', quantity: '100 g', calories: 240, protein: 2, carbs: 55, fat: 1 },
      { name: 'Ovo cozido', quantity: '1 unidade', calories: 70, protein: 6, carbs: 1, fat: 5 },
      { name: 'Café preto', quantity: '150 ml', calories: 5, protein: 0, carbs: 1, fat: 0 },
    ],
  },
  {
    meal: 'Jantar',
    time: '20:45',
    items: [
      { name: 'Batata doce', quantity: '200 g', calories: 180, protein: 3, carbs: 41, fat: 0 },
      { name: 'Tilápia grelhada', quantity: '180 g', calories: 200, protein: 38, carbs: 0, fat: 5 },
      { name: 'Brócolis no vapor', quantity: '100 g', calories: 35, protein: 3, carbs: 7, fat: 0 },
      { name: 'Azeite de oliva', quantity: '10 ml', calories: 90, protein: 0, carbs: 0, fat: 10 },
    ],
  },
]

const ALTERNATE_SNACK: MealTemplate = {
  meal: 'Lanche',
  time: '16:00',
  items: [
    { name: 'Iogurte grego natural', quantity: '170 g', calories: 120, protein: 17, carbs: 6, fat: 3 },
    { name: 'Granola sem açúcar', quantity: '40 g', calories: 180, protein: 5, carbs: 30, fat: 5 },
    { name: 'Morangos', quantity: '100 g', calories: 35, protein: 1, carbs: 8, fat: 0 },
  ],
}

function mulberry32(seed: number) {
  let state = seed
  return () => {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function roundToStep(value: number, step = 2.5): number {
  return Math.round(value / step) * step
}

export function createSeedSnapshot(reference = new Date()): DataSnapshot {
  const sessions: WorkoutSession[] = []
  const sets: ExerciseSet[] = []
  const foods: FoodEntry[] = []
  const checkins: DailyCheckin[] = []

  for (let offset = 29; offset >= 0; offset -= 1) {
    const date = subDays(reference, offset)
    const dateISO = toISODate(date)
    const weekday = getDay(date)
    const random = mulberry32(offset * 97 + 13)
    const template = WORKOUT_BY_WEEKDAY[weekday]

    if (template) {
      const progress = (29 - offset) * 0.0045
      const sessionId = uid()
      const notesOptions = [
        '',
        'Sessão sólida, execução controlada.',
        'Boa conexão mente-músculo.',
        'Cargas subindo sem perder técnica.',
        'Treino curto e intenso.',
      ]
      sessions.push({
        id: sessionId,
        date: dateISO,
        muscleGroup: template.group,
        notes: notesOptions[offset % notesOptions.length],
        createdAt: new Date(`${dateISO}T19:30:00`).toISOString(),
      })

      template.exercises.forEach((exercise, index) => {
        const wobble = (random() - 0.5) * 5
        const weight = Math.max(2.5, roundToStep(exercise.base * (1 + progress) + wobble))
        const reps = exercise.reps + (offset % 3 === 0 && index < 2 ? 1 : 0)
        sets.push({
          id: uid(),
          sessionId,
          exercise: exercise.name,
          weight,
          reps,
          sets: exercise.sets,
          rpe: round(7.5 + ((offset + index) % 4) * 0.5, 1),
          createdAt: new Date(`${dateISO}T19:30:00`).toISOString(),
        })
      })
    }

    const meals = MEAL_TEMPLATES.map((meal) =>
      offset % 3 === 0 && meal.meal === 'Lanche' ? ALTERNATE_SNACK : meal,
    )
    const portionFactor = 0.9 + random() * 0.3

    for (const meal of meals) {
      for (const item of meal.items) {
        foods.push({
          id: uid(),
          date: dateISO,
          name: item.name,
          meal: meal.meal,
          time: meal.time,
          quantity: item.quantity,
          calories: round(item.calories * portionFactor, 1),
          protein: round(item.protein * portionFactor, 1),
          carbs: round(item.carbs * portionFactor, 1),
          fat: round(item.fat * portionFactor, 1),
          createdAt: new Date(`${dateISO}T${meal.time}:00`).toISOString(),
        })
      }
    }

    if (offset % 3 === 0) {
      const weight = 79.4 - (29 - offset) * 0.035 + (random() - 0.5) * 0.4
      checkins.push({
        id: uid(),
        date: dateISO,
        weightKg: round(weight, 1),
        sleepHours: round(6.4 + random() * 1.9, 1),
        steps: Math.round(6200 + random() * 7200),
        notes: offset === 0 ? 'Peso em jejum, boa recuperação.' : '',
      })
    }
  }

  return {
    sessions,
    sets,
    foods,
    checkins,
    profile: { ...DEFAULT_PROFILE, updatedAt: new Date().toISOString() },
    plan: cloneTrainingPlan(TRAINING_PLAN),
  }
}
