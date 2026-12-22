import type { ActivityLevel, Goal, NutritionProfile } from '../types'

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
  athlete: 1.9,
}

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentário',
  light: 'Leve (1–2x/semana)',
  moderate: 'Moderado (3–4x/semana)',
  high: 'Alto (5–6x/semana)',
  athlete: 'Atleta (2x/dia)',
}

export const GOAL_ADJUSTMENTS: Record<Goal, number> = {
  cutting: -0.2,
  recomposition: -0.1,
  maintenance: 0,
  hypertrophy: 0.1,
}

export const GOAL_LABELS: Record<Goal, string> = {
  cutting: 'Cutting',
  recomposition: 'Recomposição',
  maintenance: 'Manutenção',
  hypertrophy: 'Hipertrofia',
}

export const GOAL_DESCRIPTIONS: Record<Goal, string> = {
  cutting: 'Déficit de 20% sobre o gasto total.',
  recomposition: 'Déficit leve de 10% com proteína alta.',
  maintenance: 'Calorias iguais ao gasto estimado.',
  hypertrophy: 'Superávit de 10% para ganho de massa.',
}

export const PROTEIN_PER_KG: Record<Goal, number> = {
  cutting: 2.2,
  recomposition: 2.0,
  hypertrophy: 1.8,
  maintenance: 1.6,
}

export const SAFETY_FLOOR: Record<'male' | 'female', number> = {
  male: 1500,
  female: 1200,
}

export const MEAL_OPTIONS = [
  'Café da manhã',
  'Almoço',
  'Lanche',
  'Pré-treino',
  'Jantar',
  'Ceia',
] as const

export const MUSCLE_GROUPS = [
  'Peito & Tríceps',
  'Costas & Bíceps',
  'Pernas',
  'Ombros',
  'Full Body',
  'Core',
] as const

export const MUSCLE_STYLES: Record<string, { dot: string; text: string; bg: string; border: string }> = {
  'Peito & Tríceps': {
    dot: 'bg-rose-400',
    text: 'text-rose-300',
    bg: 'bg-rose-400/10',
    border: 'border-rose-400/25',
  },
  'Costas & Bíceps': {
    dot: 'bg-sky-400',
    text: 'text-sky-300',
    bg: 'bg-sky-400/10',
    border: 'border-sky-400/25',
  },
  Pernas: {
    dot: 'bg-violet-400',
    text: 'text-violet-300',
    bg: 'bg-violet-400/10',
    border: 'border-violet-400/25',
  },
  Ombros: {
    dot: 'bg-amber-400',
    text: 'text-amber-300',
    bg: 'bg-amber-400/10',
    border: 'border-amber-400/25',
  },
  'Full Body': {
    dot: 'bg-lime-450',
    text: 'text-lime-300',
    bg: 'bg-lime-400/10',
    border: 'border-lime-400/25',
  },
  Core: {
    dot: 'bg-teal-400',
    text: 'text-teal-300',
    bg: 'bg-teal-400/10',
    border: 'border-teal-400/25',
  },
}

export const FALLBACK_MUSCLE_STYLE = {
  dot: 'bg-zinc-400',
  text: 'text-zinc-300',
  bg: 'bg-zinc-400/10',
  border: 'border-zinc-400/25',
}

export const EXERCISE_LIBRARY: Array<{ name: string; group: string }> = [
  { name: 'Supino Reto', group: 'Peito & Tríceps' },
  { name: 'Supino Inclinado', group: 'Peito & Tríceps' },
  { name: 'Crucifixo', group: 'Peito & Tríceps' },
  { name: 'Crossover', group: 'Peito & Tríceps' },
  { name: 'Tríceps Corda', group: 'Peito & Tríceps' },
  { name: 'Tríceps Testa', group: 'Peito & Tríceps' },
  { name: 'Remada Curvada', group: 'Costas & Bíceps' },
  { name: 'Puxada Frontal', group: 'Costas & Bíceps' },
  { name: 'Remada Baixa', group: 'Costas & Bíceps' },
  { name: 'Barra Fixa', group: 'Costas & Bíceps' },
  { name: 'Rosca Direta', group: 'Costas & Bíceps' },
  { name: 'Rosca Martelo', group: 'Costas & Bíceps' },
  { name: 'Agachamento Livre', group: 'Pernas' },
  { name: 'Leg Press', group: 'Pernas' },
  { name: 'Cadeira Extensora', group: 'Pernas' },
  { name: 'Mesa Flexora', group: 'Pernas' },
  { name: 'Stiff', group: 'Pernas' },
  { name: 'Panturrilha em Pé', group: 'Pernas' },
  { name: 'Desenvolvimento Militar', group: 'Ombros' },
  { name: 'Elevação Lateral', group: 'Ombros' },
  { name: 'Elevação Frontal', group: 'Ombros' },
  { name: 'Face Pull', group: 'Ombros' },
  { name: 'Levantamento Terra', group: 'Full Body' },
  { name: 'Clean & Press', group: 'Full Body' },
  { name: 'Prancha', group: 'Core' },
  { name: 'Abdominal na Polia', group: 'Core' },
  { name: 'Puxada Supinada', group: 'Costas & Bíceps' },
  { name: 'Remada Aberta na Máquina (pegada pronada)', group: 'Costas & Bíceps' },
  { name: 'Puxada Aberta pela Frente', group: 'Costas & Bíceps' },
  { name: 'Remada Fechada Máquina (pegada neutra)', group: 'Costas & Bíceps' },
  { name: 'Supino Reto com Halter', group: 'Peito & Tríceps' },
  { name: 'Supino Máquina 90° (Sentado)', group: 'Peito & Tríceps' },
  { name: 'Supino Inclinado (Banco 45°) com Halter', group: 'Peito & Tríceps' },
  { name: 'Desenvolvimento Lateral Máquina ou com Halter', group: 'Ombros' },
  { name: 'Prancha Frontal', group: 'Core' },
  { name: 'Agachamento Sumô (em cima dos steps)', group: 'Pernas' },
  { name: 'Leg Press 45°', group: 'Pernas' },
]

export const DEFAULT_PROFILE: NutritionProfile = {
  id: 'default',
  sex: 'male',
  age: 29,
  heightCm: 178,
  weightKg: 78.8,
  activityLevel: 'moderate',
  goal: 'recomposition',
  customMinCalories: null,
  proteinPerKg: null,
  updatedAt: new Date().toISOString(),
}
