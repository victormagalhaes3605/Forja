import { describe, expect, it } from 'vitest'
import type { DataSnapshot } from '../types'
import {
  buildImportPreview,
  extractJson,
  parseGeminiInput,
  parseGeminiJson,
} from './geminiParser'
import { cloneTrainingPlan, TRAINING_PLAN } from './trainingPlan'

describe('importador Gemini', () => {
  it('extrai JSON de um bloco markdown com texto ao redor', () => {
    const raw = extractJson('Segue o resumo:\n```json\n{"version":1,"days":[]}\n```\nAbraços!')
    expect(raw).toEqual({ version: 1, days: [] })
  })

  it('extrai JSON quando há texto antes e depois', () => {
    const raw = extractJson('Claro! {"date":"2026-12-20","exercises":[]} espero ter ajudado')
    expect(raw).toMatchObject({ date: '2026-12-20' })
  })

  it('interpreta o contrato oficial com treino, refeições e check-in', () => {
    const text = JSON.stringify({
      version: 1,
      days: [
        {
          date: '2026-12-20',
          muscleGroup: 'Peito & Tríceps',
          notes: 'Boa sessão',
          exercises: [{ exercise: 'Supino Reto', weight: 80, reps: 8, sets: 4, rpe: 8.5 }],
          meals: [
            {
              name: 'Frango grelhado',
              meal: 'Almoço',
              time: '12:30',
              quantity: '180 g',
              calories: 300,
              protein: 55,
              carbs: 0,
              fat: 7,
            },
          ],
          checkin: { weightKg: 78.6, sleepHours: 7.5, steps: 9200, notes: '' },
        },
      ],
    })

    const { payload, warnings } = parseGeminiInput(text)
    expect(warnings).toHaveLength(0)
    expect(payload.days).toHaveLength(1)
    expect(payload.days[0].muscleGroup).toBe('Peito & Tríceps')
    expect(payload.days[0].exercises[0]).toEqual({
      exercise: 'Supino Reto',
      weight: 80,
      reps: 8,
      sets: 4,
      rpe: 8.5,
    })
    expect(payload.days[0].meals[0].calories).toBe(300)
    expect(payload.days[0].checkin?.weightKg).toBe(78.6)
  })

  it('aceita aliases em português, unidades e data dd/mm/aaaa', () => {
    const text = `\`\`\`json
    {
      "data": "20/12/2026",
      "treino": {
        "grupoMuscular": "Pernas",
        "exercicios": [
          { "exercicio": "Agachamento Livre", "carga": "100 kg", "repeticoes": "8", "series": "4", "rpe": "8" }
        ]
      },
      "alimentos": [
        { "nome": "Arroz integral", "refeicao": "Almoço", "kcal": "190 kcal", "proteina": "4g", "carboidratos": "40g", "gordura": "1g" }
      ],
      "checkin": { "peso": "78,4 kg", "sono": "7.5h", "passos": "9.000" }
    }
    \`\`\``

    const { payload } = parseGeminiInput(text)
    const day = payload.days[0]
    expect(day.date).toBe('2026-12-20')
    expect(day.muscleGroup).toBe('Pernas')
    expect(day.exercises[0]).toMatchObject({ exercise: 'Agachamento Livre', weight: 100, reps: 8, sets: 4, rpe: 8 })
    expect(day.meals[0]).toMatchObject({ name: 'Arroz integral', meal: 'Almoço', calories: 190, protein: 4, carbs: 40, fat: 1 })
    expect(day.checkin).toMatchObject({ weightKg: 78.4, sleepHours: 7.5, steps: 9000 })
  })

  it('aceita refeições agrupadas por nome de refeição e calcula kcal pelos macros', () => {
    const { payload } = parseGeminiJson({
      date: '2026-12-20',
      meals: {
        'Café da manhã': [
          { name: 'Ovos mexidos', protein: 14, carbs: 2, fat: 12 },
          { name: 'Pão integral', calories: 160, protein: 8, carbs: 28, fat: 2 },
        ],
      },
    })
    expect(payload.days[0].meals).toHaveLength(2)
    expect(payload.days[0].meals[0].meal).toBe('Café da manhã')
    expect(payload.days[0].meals[0].calories).toBe(172)
  })

  it('aceita um único dia na raiz do JSON', () => {
    const { payload } = parseGeminiJson({
      date: '2026-12-20',
      muscleGroup: 'Ombros',
      exercises: [{ exercise: 'Desenvolvimento Militar', weight: 45, reps: 8, sets: 4 }],
    })
    expect(payload.days).toHaveLength(1)
    expect(payload.days[0].meals).toEqual([])
    expect(payload.days[0].checkin).toBeNull()
    expect(payload.days[0].exercises[0].rpe).toBeNull()
  })

  it('gera avisos para itens inválidos sem descartar o resto', () => {
    const { payload, warnings } = parseGeminiJson({
      date: '2026-12-20',
      exercises: [
        { exercise: 'Supino Reto', weight: 80, reps: 8, sets: 4 },
        { exercise: 'Sem carga', reps: 8, sets: 4 },
      ],
    })
    expect(payload.days[0].exercises).toHaveLength(1)
    expect(warnings.length).toBeGreaterThan(0)
  })

  it('rejeita texto sem JSON e JSON sem registros válidos', () => {
    expect(() => parseGeminiInput('não tenho json aqui')).toThrow(/Nenhum JSON/)
    expect(() => parseGeminiInput('{"days": []}')).toThrow(/nenhum dia/)
    expect(() => parseGeminiInput('{"date":"2026-12-20","exercises":[{"exercise":"X"}]}')).toThrow(
      /Nenhum registro válido/,
    )
  })

  it('monta o preview do diff indicando sessões novas e mescladas', () => {
    const { payload } = parseGeminiJson({
      days: [
        {
          date: '2026-12-20',
          muscleGroup: 'Pernas',
          exercises: [{ exercise: 'Agachamento Livre', weight: 100, reps: 8, sets: 4 }],
          meals: [{ name: 'Arroz', calories: 190, protein: 4, carbs: 40, fat: 1 }],
        },
        {
          date: '2026-12-21',
          muscleGroup: 'Ombros',
          exercises: [{ exercise: 'Desenvolvimento Militar', weight: 45, reps: 8, sets: 4 }],
        },
      ],
    })

    const snapshot: DataSnapshot = {
      sessions: [
        { id: 's1', date: '2026-12-20', muscleGroup: 'Pernas', notes: '', createdAt: '' },
      ],
      sets: [],
      foods: [],
      checkins: [],
      profile: {
        id: 'default',
        sex: 'male',
        age: 29,
        heightCm: 178,
        weightKg: 79,
        activityLevel: 'moderate',
        goal: 'recomposition',
        customMinCalories: null,
        proteinPerKg: null,
        updatedAt: '',
      },
      plan: cloneTrainingPlan(TRAINING_PLAN),
    }

    const preview = buildImportPreview(payload, snapshot)
    expect(preview.newSessions).toBe(1)
    expect(preview.mergedSessions).toBe(1)
    expect(preview.totalExercises).toBe(2)
    expect(preview.totalSets).toBe(8)
    expect(preview.totalMeals).toBe(1)
    expect(preview.totalCalories).toBe(190)
    expect(preview.days[0].existingSession).toBe(true)
    expect(preview.days[1].existingSession).toBe(false)
  })

  it('explica quando o JSON só tem um dia vazio', () => {
    const empty = JSON.stringify({
      version: 1,
      days: [
        {
          date: '2026-12-21',
          muscleGroup: 'Full Body',
          notes: '',
          exercises: [],
          meals: [],
          checkin: {},
        },
      ],
    })
    expect(() => parseGeminiInput(empty)).toThrow(/nenhum dia tem treino/)
  })
})
