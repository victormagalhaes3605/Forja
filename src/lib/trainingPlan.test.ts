import { describe, expect, it } from 'vitest'
import { normalizeTrainingPlan, TRAINING_PLAN } from './trainingPlan'

describe('normalizeTrainingPlan', () => {
  it('aceita um plano válido e preenche campos opcionais', () => {
    const plan = normalizeTrainingPlan({
      name: 'Meu plano',
      split: 'AB',
      workouts: [
        {
          id: 'a',
          title: 'Treino A',
          muscleGroup: 'Pernas',
          exercises: [{ name: 'Agachamento Livre', sets: 4, reps: '8' }],
        },
      ],
    })

    expect(plan).not.toBeNull()
    expect(plan?.split).toBe('AB')
    expect(plan?.workouts[0].exercises[0]).toMatchObject({
      name: 'Agachamento Livre',
      sets: '4',
      reps: '8',
      load: 'Moderada',
      rest: '1 min',
    })
  })

  it('descarta exercícios sem nome e retorna null quando não há treinos', () => {
    expect(
      normalizeTrainingPlan({
        workouts: [{ title: 'Treino A', exercises: [{ name: '  ' }] }],
      })?.workouts[0].exercises,
    ).toEqual([])
    expect(normalizeTrainingPlan({ workouts: [] })).toBeNull()
    expect(normalizeTrainingPlan(null)).toBeNull()
    expect(normalizeTrainingPlan('invalido')).toBeNull()
  })

  it('normaliza o plano padrão sem perdas', () => {
    const normalized = normalizeTrainingPlan(TRAINING_PLAN)
    expect(normalized?.workouts.length).toBe(TRAINING_PLAN.workouts.length)
    expect(normalized?.split).toBe(TRAINING_PLAN.split)
  })
})
