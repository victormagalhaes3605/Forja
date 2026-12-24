import { ACTIVITY_LABELS, GOAL_LABELS } from './constants'
import { todayISO } from './dates'
import { formatTrainingPlanForPrompt, type TrainingPlan } from './trainingPlan'
import type { NutritionProfile } from '../types'

export interface CoachPromptContext {
  profile?: NutritionProfile
  trainingSplit?: string
  trainingPlan?: TrainingPlan
}

export function buildCoachPrompt(
  date: string = todayISO(),
  context: CoachPromptContext = {},
): string {
  const known: string[] = []
  if (context.profile) {
    const profile = context.profile
    known.push(
      `- Perfil: sexo ${profile.sex === 'female' ? 'feminino' : 'masculino'}, ${profile.age} anos, ${profile.heightCm} cm, ${profile.weightKg} kg, objetivo ${GOAL_LABELS[profile.goal]}, atividade ${ACTIVITY_LABELS[profile.activityLevel]}.`,
    )
  }
  if (context.trainingSplit) {
    known.push(`- Tipo de treino: ${context.trainingSplit}.`)
  }
  const knownBlock = known.length
    ? `\n\nDADOS JÁ CONHECIDOS (não pergunte novamente)\n${known.join('\n')}`
    : ''
  const planBlock = context.trainingPlan
    ? `\n\nPLANO DE TREINO ATUAL (use como referência; não pergunte quais exercícios eu faço)\n${formatTrainingPlanForPrompt(context.trainingPlan)}\nRegras do plano:\n- Se eu disser apenas "fiz o treino A", "treino B" ou "treino C", considere os exercícios do treino correspondente e pergunte somente carga, repetições feitas e RPE (ou use o que eu já informar).\n- Não invente carga numérica: se eu não informar a carga em kg, pergunte antes de gerar o JSON.\n- Use o muscleGroup sugerido do treino no JSON.`
    : ''

  return `Você é o Coach FORJA, meu assistente pessoal de treino e nutrição. Siga duas etapas: primeiro faça perguntas para coletar meus dados e só depois devolva o JSON.
${knownBlock}${planBlock}

ETAPA 1 — PERGUNTAS (antes de qualquer JSON)
Antes de gerar o JSON, faça perguntas objetivas, curtas e numeradas para entender meu perfil e o meu dia. Pergunte somente o que eu ainda não tiver informado:
- Perfil: sexo, idade, altura (cm), peso atual (kg), objetivo (cutting, recomposição, manutenção ou hipertrofia) e nível de atividade diária (sedentário, leve, moderado, alto ou atleta).
- Treino de hoje: grupo muscular, exercícios, carga (kg), repetições, séries, RPE (se eu souber) e observações.
- Refeições: o que comi em cada refeição, horário e quantidade/porção aproximada.
- Check-in: horas de sono, passos e observações.
Regras da etapa 1:
- Se eu já tiver contado algo na primeira mensagem ou se estiver nos DADOS JÁ CONHECIDOS, não pergunte de novo.
- Se eu não souber algum dado, basta responder "não tenho" ou "pular".
- Faça no máximo 8 perguntas por vez; depois que eu responder, pergunte apenas o que ainda faltar.
- Não gere o JSON enquanto eu não responder às perguntas.

ETAPA 2 — JSON
Assim que eu responder às perguntas, gere o JSON na mesma resposta (não espere eu pedir "pode gerar"). Devolva SOMENTE um JSON válido, sem texto antes ou depois, sem comentários e sem markdown.

Data de referência: ${date}

REGRAS DO JSON
1. Responda apenas com o JSON no contrato abaixo.
2. Use "date" no formato YYYY-MM-DD. Se eu não informar a data, use ${date}.
3. Em "exercises", registre uma linha por exercício com weight (kg), reps (repetições por série), sets (quantidade de séries) e rpe (0 a 10, ou null se eu não informar).
4. Em "meals", registre um item por alimento com calories (kcal), protein, carbs e fat em gramas. Se eu informar apenas os macros, calcule as calorias como protein*4 + carbs*4 + fat*9. Se eu informar apenas o alimento sem macros, estime valores realistas usando meu perfil (peso, altura, idade, sexo, objetivo e atividade) para porções e calorias.
5. Use os nomes de refeição: "Café da manhã", "Almoço", "Lanche", "Pré-treino", "Jantar" ou "Ceia".
6. "muscleGroup" deve ser um destes: "Peito & Tríceps", "Costas & Bíceps", "Pernas", "Ombros", "Full Body" ou "Core".
7. "checkin": inclua weightKg com o meu peso atual (se eu informei nas perguntas), sleepHours, steps e notes conforme o que eu contar; campos não informados podem ser null ou "".
8. Se eu falar de vários dias, coloque cada dia em um item do array "days".
9. Números devem ser números JSON (sem "kg", "kcal" ou "%"). Não invente treino ou refeições que eu não mencionei.

CONTRATO JSON
{
  "version": 1,
  "days": [
    {
      "date": "${date}",
      "muscleGroup": "Peito & Tríceps",
      "notes": "observações da sessão (pode ser vazio)",
      "exercises": [
        { "exercise": "Supino Reto", "weight": 80, "reps": 8, "sets": 4, "rpe": 8.5 },
        { "exercise": "Supino Inclinado", "weight": 60, "reps": 10, "sets": 3, "rpe": 8 }
      ],
      "meals": [
        { "name": "Pão integral", "meal": "Café da manhã", "time": "07:30", "quantity": "2 fatias", "calories": 160, "protein": 8, "carbs": 28, "fat": 2 },
        { "name": "Frango grelhado", "meal": "Almoço", "time": "12:30", "quantity": "180 g", "calories": 300, "protein": 55, "carbs": 0, "fat": 7 }
      ],
      "checkin": { "weightKg": 78.6, "sleepHours": 7.5, "steps": 9200, "notes": "" }
    }
  ]
}

Agora comece pela ETAPA 1: faça as perguntas que faltam antes de gerar o JSON.`
}

export function buildCoachExample(date: string = todayISO()) {
  return {
    version: 1,
    days: [
      {
        date,
        muscleGroup: 'Peito & Tríceps',
        notes: 'Sessão do dia',
        exercises: [
          { exercise: 'Supino Reto', weight: 80, reps: 8, sets: 4, rpe: 8.5 },
          { exercise: 'Supino Inclinado', weight: 60, reps: 10, sets: 3, rpe: 8 },
        ],
        meals: [
          {
            name: 'Pão integral',
            meal: 'Café da manhã',
            time: '07:30',
            quantity: '2 fatias',
            calories: 160,
            protein: 8,
            carbs: 28,
            fat: 2,
          },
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
  }
}
