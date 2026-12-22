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
