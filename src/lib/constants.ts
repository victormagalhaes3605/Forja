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
  // Peito
  { name: 'Supino Reto', group: 'Peito & Tríceps' },
  { name: 'Supino Reto com Barra', group: 'Peito & Tríceps' },
  { name: 'Supino Reto com Halteres', group: 'Peito & Tríceps' },
  { name: 'Supino Reto com Halter', group: 'Peito & Tríceps' },
  { name: 'Supino Reto na Máquina', group: 'Peito & Tríceps' },
  { name: 'Supino Reto no Smith', group: 'Peito & Tríceps' },
  { name: 'Supino Máquina 90° (Sentado)', group: 'Peito & Tríceps' },
  { name: 'Supino Inclinado', group: 'Peito & Tríceps' },
  { name: 'Supino Inclinado com Barra', group: 'Peito & Tríceps' },
  { name: 'Supino Inclinado com Halteres', group: 'Peito & Tríceps' },
  { name: 'Supino Inclinado (Banco 45°) com Halter', group: 'Peito & Tríceps' },
  { name: 'Supino Inclinado na Máquina', group: 'Peito & Tríceps' },
  { name: 'Supino Declinado', group: 'Peito & Tríceps' },
  { name: 'Crucifixo', group: 'Peito & Tríceps' },
  { name: 'Crucifixo Reto com Halteres', group: 'Peito & Tríceps' },
  { name: 'Crucifixo Inclinado com Halteres', group: 'Peito & Tríceps' },
  { name: 'Crucifixo na Máquina (Peck Deck)', group: 'Peito & Tríceps' },
  { name: 'Crossover', group: 'Peito & Tríceps' },
  { name: 'Crossover Polia Alta', group: 'Peito & Tríceps' },
  { name: 'Crossover Polia Média', group: 'Peito & Tríceps' },
  { name: 'Crossover Polia Baixa', group: 'Peito & Tríceps' },
  { name: 'Flexão de Braços', group: 'Peito & Tríceps' },
  { name: 'Paralelas para Peito', group: 'Peito & Tríceps' },

  // Tríceps
  { name: 'Tríceps Corda', group: 'Peito & Tríceps' },
  { name: 'Tríceps Testa', group: 'Peito & Tríceps' },
  { name: 'Tríceps Pulley com Barra Reta', group: 'Peito & Tríceps' },
  { name: 'Tríceps Pulley com Barra V', group: 'Peito & Tríceps' },
  { name: 'Tríceps Testa com Barra W', group: 'Peito & Tríceps' },
  { name: 'Tríceps Testa com Halteres', group: 'Peito & Tríceps' },
  { name: 'Tríceps Testa na Polia', group: 'Peito & Tríceps' },
  { name: 'Tríceps Francês com Halter', group: 'Peito & Tríceps' },
  { name: 'Tríceps Francês na Polia', group: 'Peito & Tríceps' },
  { name: 'Tríceps Francês com Barra', group: 'Peito & Tríceps' },
  { name: 'Tríceps Coice com Halter', group: 'Peito & Tríceps' },
  { name: 'Tríceps Coice na Polia', group: 'Peito & Tríceps' },
  { name: 'Mergulho no Banco', group: 'Peito & Tríceps' },
  { name: 'Paralelas para Tríceps', group: 'Peito & Tríceps' },
  { name: 'Supino Fechado', group: 'Peito & Tríceps' },

  // Costas
  { name: 'Puxada Frontal', group: 'Costas & Bíceps' },
  { name: 'Puxada Frente Pegada Aberta', group: 'Costas & Bíceps' },
  { name: 'Puxada Frente Pegada Supinada', group: 'Costas & Bíceps' },
  { name: 'Puxada Frontal Pegada Neutra (Triângulo)', group: 'Costas & Bíceps' },
  { name: 'Puxada Supinada', group: 'Costas & Bíceps' },
  { name: 'Puxada Aberta pela Frente', group: 'Costas & Bíceps' },
  { name: 'Barra Fixa', group: 'Costas & Bíceps' },
  { name: 'Barra Fixa Pronada', group: 'Costas & Bíceps' },
  { name: 'Barra Fixa Supinada', group: 'Costas & Bíceps' },
  { name: 'Barra Fixa Neutra', group: 'Costas & Bíceps' },
  { name: 'Remada Curvada', group: 'Costas & Bíceps' },
  { name: 'Remada Curvada com Barra', group: 'Costas & Bíceps' },
  { name: 'Remada Curvada com Halteres', group: 'Costas & Bíceps' },
  { name: 'Remada Cavalinho', group: 'Costas & Bíceps' },
  { name: 'Remada Baixa', group: 'Costas & Bíceps' },
  { name: 'Remada Baixa na Polia', group: 'Costas & Bíceps' },
  { name: 'Remada Unilateral (Serrote)', group: 'Costas & Bíceps' },
  { name: 'Remada Articulada (Máquina)', group: 'Costas & Bíceps' },
  { name: 'Remada Aberta na Máquina (pegada pronada)', group: 'Costas & Bíceps' },
  { name: 'Remada Fechada Máquina (pegada neutra)', group: 'Costas & Bíceps' },
  { name: 'Pulldown na Polia', group: 'Costas & Bíceps' },
  { name: 'Levantamento Terra', group: 'Costas & Bíceps' },
  { name: 'Hiperextensão Lombar', group: 'Costas & Bíceps' },

  // Bíceps
  { name: 'Rosca Direta', group: 'Costas & Bíceps' },
  { name: 'Rosca Direta com Barra Reta', group: 'Costas & Bíceps' },
  { name: 'Rosca Direta com Barra W', group: 'Costas & Bíceps' },
  { name: 'Rosca Direta com Halteres', group: 'Costas & Bíceps' },
  { name: 'Rosca Direta na Polia', group: 'Costas & Bíceps' },
  { name: 'Rosca Alternada', group: 'Costas & Bíceps' },
  { name: 'Rosca Martelo', group: 'Costas & Bíceps' },
  { name: 'Rosca Scott com Barra', group: 'Costas & Bíceps' },
  { name: 'Rosca Scott com Halter', group: 'Costas & Bíceps' },
  { name: 'Rosca Scott na Máquina', group: 'Costas & Bíceps' },
  { name: 'Rosca Concentrada', group: 'Costas & Bíceps' },
  { name: 'Rosca Inclinada no Banco 45°', group: 'Costas & Bíceps' },
  { name: 'Rosca Spider', group: 'Costas & Bíceps' },

  // Antebraço
  { name: 'Rosca Punho (Flexão)', group: 'Costas & Bíceps' },
  { name: 'Rosca Punho Invertida (Extensão)', group: 'Costas & Bíceps' },
  { name: 'Rosca Inversa (Pegada Pronada)', group: 'Costas & Bíceps' },
  { name: 'Caminhada do Fazendeiro (Farmer’s Walk)', group: 'Costas & Bíceps' },

  // Quadríceps
  { name: 'Agachamento Livre', group: 'Pernas' },
  { name: 'Agachamento Frontal', group: 'Pernas' },
  { name: 'Agachamento Hack', group: 'Pernas' },
  { name: 'Agachamento Smith', group: 'Pernas' },
  { name: 'Leg Press', group: 'Pernas' },
  { name: 'Leg Press 45°', group: 'Pernas' },
  { name: 'Leg Press Horizontal', group: 'Pernas' },
  { name: 'Cadeira Extensora', group: 'Pernas' },
  { name: 'Afundo / Passada', group: 'Pernas' },
  { name: 'Agachamento Búlgaro', group: 'Pernas' },
  { name: 'Agachamento Sissy', group: 'Pernas' },
  { name: 'Step-Up (Subida no Banco)', group: 'Pernas' },

  // Posteriores de coxa
  { name: 'Mesa Flexora', group: 'Pernas' },
  { name: 'Cadeira Flexora', group: 'Pernas' },
  { name: 'Flexora em Pé', group: 'Pernas' },
  { name: 'Flexora Unilateral', group: 'Pernas' },
  { name: 'Stiff', group: 'Pernas' },
  { name: 'Stiff com Barra', group: 'Pernas' },
  { name: 'Stiff com Halteres', group: 'Pernas' },
  { name: 'Levantamento Terra Romeno (RDL)', group: 'Pernas' },
  { name: 'Bom Dia (Good Morning)', group: 'Pernas' },
  { name: 'Flexão Nórdica', group: 'Pernas' },

  // Glúteos
  { name: 'Elevação Pélvica com Barra', group: 'Pernas' },
  { name: 'Elevação Pélvica na Máquina', group: 'Pernas' },
  { name: 'Elevação Pélvica Unilateral', group: 'Pernas' },
  { name: 'Glúteo na Polia (Coice)', group: 'Pernas' },
  { name: 'Abdução de Quadril na Cadeira Abdutora', group: 'Pernas' },
  { name: 'Abdução de Quadril na Polia', group: 'Pernas' },
  { name: 'Abdução de Quadril com Elástico', group: 'Pernas' },
  { name: 'Agachamento Sumô', group: 'Pernas' },
  { name: 'Agachamento Sumô (em cima dos steps)', group: 'Pernas' },
  { name: 'Levantamento Terra Sumô', group: 'Pernas' },
  { name: 'Recuo / Avanço Reverso', group: 'Pernas' },

  // Panturrilhas
  { name: 'Panturrilha em Pé', group: 'Pernas' },
  { name: 'Gêmeos em Pé na Máquina', group: 'Pernas' },
  { name: 'Gêmeos em Pé Livre', group: 'Pernas' },
  { name: 'Gêmeos em Pé no Smith', group: 'Pernas' },
  { name: 'Gêmeos Sentado (Banco Sóleo)', group: 'Pernas' },
  { name: 'Panturrilha no Leg Press', group: 'Pernas' },

  // Ombros
  { name: 'Desenvolvimento Militar', group: 'Ombros' },
  { name: 'Desenvolvimento com Barra', group: 'Ombros' },
  { name: 'Desenvolvimento com Halteres', group: 'Ombros' },
  { name: 'Desenvolvimento na Máquina', group: 'Ombros' },
  { name: 'Desenvolvimento Arnold', group: 'Ombros' },
  { name: 'Desenvolvimento Lateral Máquina ou com Halter', group: 'Ombros' },
  { name: 'Elevação Lateral', group: 'Ombros' },
  { name: 'Elevação Lateral com Halteres', group: 'Ombros' },
  { name: 'Elevação Lateral na Polia', group: 'Ombros' },
  { name: 'Elevação Lateral na Máquina', group: 'Ombros' },
  { name: 'Elevação Frontal', group: 'Ombros' },
  { name: 'Elevação Frontal com Halteres', group: 'Ombros' },
  { name: 'Elevação Frontal com Barra', group: 'Ombros' },
  { name: 'Elevação Frontal na Polia', group: 'Ombros' },
  { name: 'Elevação Frontal com Anilha', group: 'Ombros' },
  { name: 'Crucifixo Inverso com Halteres', group: 'Ombros' },
  { name: 'Crucifixo Inverso no Peck Deck Invertido', group: 'Ombros' },
  { name: 'Crucifixo Inverso na Polia', group: 'Ombros' },
  { name: 'Face Pull', group: 'Ombros' },
  { name: 'Face Pull na Polia', group: 'Ombros' },
  { name: 'Remada Alta com Barra', group: 'Ombros' },
  { name: 'Remada Alta na Polia', group: 'Ombros' },
  { name: 'Remada Alta com Halteres', group: 'Ombros' },
  { name: 'Encolhimento de Trapézio com Barra', group: 'Ombros' },
  { name: 'Encolhimento de Trapézio com Halteres', group: 'Ombros' },
  { name: 'Encolhimento de Trapézio na Máquina', group: 'Ombros' },

  // Abdômen e Core
  { name: 'Prancha', group: 'Core' },
  { name: 'Prancha Frontal', group: 'Core' },
  { name: 'Prancha Isométrica', group: 'Core' },
  { name: 'Prancha Lateral', group: 'Core' },
  { name: 'Abdominal na Polia', group: 'Core' },
  { name: 'Abdominal Supra no Solo', group: 'Core' },
  { name: 'Abdominal Supra na Máquina', group: 'Core' },
  { name: 'Abdominal Infra no Solo', group: 'Core' },
  { name: 'Abdominal Infra na Barra Fixa', group: 'Core' },
  { name: 'Abdominal Oblíquo / Bicicleta', group: 'Core' },
  { name: 'Roda Abdominal (Ab Wheel)', group: 'Core' },
  { name: 'Pallof Press na Polia', group: 'Core' },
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
