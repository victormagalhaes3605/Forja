export interface PlanExercise {
  name: string
  group: string
  sets: string
  reps: string
  load: string
  cadence: string | null
  cadenceNotes?: string
  rest: string
}

export interface PlanWorkout {
  id: string
  title: string
  focus: string
  muscleGroup: string
  warmup?: string
  exercises: PlanExercise[]
}

export interface TrainingPlan {
  name: string
  split: string
  workouts: PlanWorkout[]
}

export const TRAINING_PLAN: TrainingPlan = {
  name: 'ABC · Costas / Peito-Ombro-Tríceps / MMII',
  split: 'ABC',
  workouts: [
    {
      id: 'A',
      title: 'Treino A',
      focus: 'Costas & Bíceps',
      muscleGroup: 'Costas & Bíceps',
      exercises: [
        {
          name: 'Puxada Supinada',
          group: 'Costas & Bíceps',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'subir em 2s / puxar em 4s',
          rest: '1 min',
        },
        {
          name: 'Remada Aberta na Máquina (pegada pronada)',
          group: 'Costas & Bíceps',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'voltar em 2s / puxar em 4s',
          rest: '1 min',
        },
        {
          name: 'Puxada Aberta pela Frente',
          group: 'Costas & Bíceps',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'subir em 2s / puxar em 4s',
          rest: '1 min',
        },
        {
          name: 'Remada Fechada Máquina (pegada neutra)',
          group: 'Costas & Bíceps',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'voltar em 2s / puxar em 4s',
          rest: '1 min',
        },
      ],
    },
    {
      id: 'B',
      title: 'Treino B',
      focus: 'Peito, ombro e tríceps',
      muscleGroup: 'Peito & Tríceps',
      warmup:
        'Realizar movimentos articulares (10x para cada). Colocar uma carga bem leve e realizar 12 repetições do primeiro exercício.',
      exercises: [
        {
          name: 'Supino Reto com Halter',
          group: 'Peito & Tríceps',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'descer em 2s / subir em 4s',
          rest: '1 min',
        },
        {
          name: 'Supino Máquina 90° (Sentado)',
          group: 'Peito & Tríceps',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'voltar em 2s / empurrar em 4s',
          rest: '1 min',
        },
        {
          name: 'Supino Inclinado (Banco 45°) com Halter',
          group: 'Peito & Tríceps',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'descer em 2s / subir em 4s',
          rest: '1 min',
        },
        {
          name: 'Desenvolvimento Lateral Máquina ou com Halter',
          group: 'Ombros',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'descer em 2s / subir em 4s',
          rest: '1 min',
        },
      ],
    },
    {
      id: 'C',
      title: 'Treino C',
      focus: 'Membros inferiores (MMII)',
      muscleGroup: 'Pernas',
      warmup:
        'Realizar leves agachamentos segurando com as mãos em alguma base fixa (15 repetições).',
      exercises: [
        {
          name: 'Prancha Frontal',
          group: 'Core',
          sets: '3',
          reps: '30 s a 1 min',
          load: 'Peso corporal',
          cadence: null,
          rest: '1 min',
        },
        {
          name: 'Agachamento Sumô (em cima dos steps)',
          group: 'Pernas',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'descer em 2s / subir em 4s',
          rest: '1 min',
        },
        {
          name: 'Leg Press 45°',
          group: 'Pernas',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'descer em 2s / subir em 4s',
          rest: '1 min',
        },
        {
          name: 'Levantamento Terra',
          group: 'Full Body',
          sets: '3',
          reps: '12 a 15',
          load: 'Moderada',
          cadence: '2040',
          cadenceNotes: 'descer em 2s / subir em 4s',
          rest: '1 min',
        },
      ],
    },
  ],
}

function asText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  return fallback
}

export function cloneTrainingPlan(plan: TrainingPlan): TrainingPlan {
  return JSON.parse(JSON.stringify(plan)) as TrainingPlan
}

export function normalizeTrainingPlan(value: unknown): TrainingPlan | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (!Array.isArray(raw.workouts)) return null

  const workouts: PlanWorkout[] = []
  for (const item of raw.workouts) {
    if (!item || typeof item !== 'object') continue
    const workout = item as Record<string, unknown>
    const exercisesRaw = Array.isArray(workout.exercises) ? workout.exercises : []
    const exercises: PlanExercise[] = []
    for (const exerciseItem of exercisesRaw) {
      if (!exerciseItem || typeof exerciseItem !== 'object') continue
      const exercise = exerciseItem as Record<string, unknown>
      const name = asText(exercise.name)
      if (!name) continue
      const cadence = asText(exercise.cadence)
      const cadenceNotes = asText(exercise.cadenceNotes)
      exercises.push({
        name,
        group: asText(exercise.group, 'Full Body') || 'Full Body',
        sets: asText(exercise.sets, '3') || '3',
        reps: asText(exercise.reps, '12') || '12',
        load: asText(exercise.load, 'Moderada') || 'Moderada',
        cadence: cadence || null,
        cadenceNotes: cadenceNotes || undefined,
        rest: asText(exercise.rest, '1 min') || '1 min',
      })
    }
    const id = asText(workout.id) || String.fromCharCode(65 + workouts.length)
    workouts.push({
      id,
      title: asText(workout.title) || `Treino ${id}`,
      focus: asText(workout.focus),
      muscleGroup: asText(workout.muscleGroup, 'Full Body') || 'Full Body',
      warmup: asText(workout.warmup) || undefined,
      exercises,
    })
  }

  if (!workouts.length) return null
  const split = asText(raw.split) || workouts.map((workout) => workout.id).join('')
  const name = asText(raw.name) || `Plano ${split}`.trim()
  return { name, split, workouts }
}

export function formatTrainingPlanForPrompt(plan: TrainingPlan = TRAINING_PLAN): string {
  return plan.workouts
    .map((workout) => {
      const exercises = workout.exercises
        .map((exercise) => {
          const cadence = exercise.cadence
            ? `, cadência ${exercise.cadence}${exercise.cadenceNotes ? ` (${exercise.cadenceNotes})` : ''}`
            : ''
          return `${exercise.name} (${exercise.sets} séries, ${exercise.reps}, carga ${exercise.load}${cadence}, descanso ${exercise.rest})`
        })
        .join('; ')
      const warmup = workout.warmup ? ` Aquecimento: ${workout.warmup}` : ''
      return `- ${workout.title} — ${workout.focus} (muscleGroup sugerido no JSON: ${workout.muscleGroup}).${warmup} Exercícios: ${exercises}.`
    })
    .join('\n')
}
