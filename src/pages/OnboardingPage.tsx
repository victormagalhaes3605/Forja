import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { useToast } from '../components/Toast'
import { Button, Card, Field, Input, Select } from '../components/ui'
import { dbQueryKey } from '../hooks/useData'
import { calculateNutritionPlan } from '../lib/calculations'
import {
  ACTIVITY_LABELS,
  DEFAULT_PROFILE,
  GOAL_DESCRIPTIONS,
  GOAL_LABELS,
} from '../lib/constants'
import { repo } from '../lib/repository'
import { supabase } from '../lib/supabase'
import { cn, formatNumber } from '../lib/utils'
import type { ActivityLevel, Goal, Sex } from '../types'

const STEPS = [
  { id: 'profile', label: 'Perfil', icon: UserRound },
  { id: 'training', label: 'Tipo de treino', icon: Dumbbell },
] as const

const TRAINING_SPLITS = [
  { value: 'AB', description: '2 treinos' },
  { value: 'ABC', description: '3 treinos' },
  { value: 'ABCD', description: '4 treinos' },
  { value: 'ABCDE', description: '5 treinos' },
  { value: 'Full Body', description: 'Corpo inteiro' },
  { value: 'Outro', description: 'Descrever' },
] as const

function parseNum(value: string): number | null {
  const text = value.trim().replace(',', '.')
  if (!text) return null
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : null
}

export function OnboardingPage() {
  const { user } = useAuth()
  const { addToast } = useToast()
  const queryClient = useQueryClient()

  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [sex, setSex] = useState<Sex>(DEFAULT_PROFILE.sex)
  const [age, setAge] = useState(String(DEFAULT_PROFILE.age))
  const [heightCm, setHeightCm] = useState(String(DEFAULT_PROFILE.heightCm))
  const [weightKg, setWeightKg] = useState(String(DEFAULT_PROFILE.weightKg))
  const [goal, setGoal] = useState<Goal>(DEFAULT_PROFILE.goal)
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    DEFAULT_PROFILE.activityLevel,
  )

  const [splitChoice, setSplitChoice] = useState<string>('ABC')
  const [customSplit, setCustomSplit] = useState('')

  const profilePreview = useMemo(() => {
    const parsedAge = parseNum(age) ?? DEFAULT_PROFILE.age
    const parsedHeight = parseNum(heightCm) ?? DEFAULT_PROFILE.heightCm
    const parsedWeight = parseNum(weightKg) ?? DEFAULT_PROFILE.weightKg
    return {
      ...DEFAULT_PROFILE,
      id: 'default',
      sex,
      age: parsedAge,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      activityLevel,
      goal,
      customMinCalories: null,
      proteinPerKg: null,
      updatedAt: new Date().toISOString(),
    }
  }, [sex, age, heightCm, weightKg, activityLevel, goal])

  const plan = useMemo(() => calculateNutritionPlan(profilePreview), [profilePreview])

  const trainingSplit = splitChoice === 'Outro' ? customSplit.trim() : splitChoice

  const validateProfile = (): string | null => {
    const parsedAge = parseNum(age)
    const parsedHeight = parseNum(heightCm)
    const parsedWeight = parseNum(weightKg)
    if (parsedAge === null || parsedAge < 10 || parsedAge > 110) {
      return 'Informe uma idade válida (entre 10 e 110 anos).'
    }
    if (parsedHeight === null || parsedHeight < 100 || parsedHeight > 250) {
      return 'Informe uma altura válida em cm (entre 100 e 250).'
    }
    if (parsedWeight === null || parsedWeight < 25 || parsedWeight > 350) {
      return 'Informe um peso válido em kg (entre 25 e 350).'
    }
    return null
  }

  const validateTraining = (): string | null => {
    if (splitChoice === 'Outro' && !customSplit.trim()) {
      return 'Descreva o seu tipo de treino (ex.: ABC com ênfase em upper/lower).'
    }
    return null
  }

  const goNext = () => {
    setError(null)
    if (step === 0) {
      const problem = validateProfile()
      if (problem) {
        setError(problem)
        return
      }
    }
    if (step === 1) {
      const problem = validateTraining()
      if (problem) {
        setError(problem)
        return
      }
    }
    setStep((current) => Math.min(current + 1, STEPS.length - 1))
  }

  const goBack = () => {
    setError(null)
    setStep((current) => Math.max(current - 1, 0))
  }

  const handleFinish = async () => {
    setError(null)
    const profileProblem = validateProfile()
    if (profileProblem) {
      setStep(0)
      setError(profileProblem)
      return
    }
    const trainingProblem = validateTraining()
    if (trainingProblem) {
      setStep(1)
      setError(trainingProblem)
      return
    }

    if (!supabase || !user) {
      setError('Sessão indisponível. Entre novamente para concluir a configuração.')
      return
    }

    setSaving(true)
    try {
      await repo.saveProfile(profilePreview)

      await queryClient.invalidateQueries({ queryKey: dbQueryKey(user.id) })

      const { error: metadataError } = await supabase.auth.updateUser({
        data: { onboarding_completed: true, training_split: trainingSplit },
      })
      if (metadataError) throw metadataError

      addToast('Perfil salvo. Bons treinos!')
    } catch (finishError) {
      setError(
        finishError instanceof Error
          ? finishError.message
          : 'Não foi possível salvar a configuração inicial.',
      )
      setSaving(false)
    }
  }

  const activeStep = STEPS[step]
  const ActiveIcon = activeStep.icon

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-8 sm:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-lime-400/[0.06] blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-lime-450 text-ink-950 shadow-glow">
              <Dumbbell className="h-5 w-5" strokeWidth={2.4} />
            </span>
            <div className="leading-none">
              <div className="text-lg font-bold tracking-[0.18em] text-white">FORJA</div>
              <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-zinc-500">
                Treino &amp; Nutrição
              </div>
            </div>
          </div>
          <span className="text-xs text-zinc-500">
            Olá, <span className="text-zinc-300">{user?.email}</span>
          </span>
        </div>

        <div className="mt-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-400/90">
            Configuração inicial
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Vamos conhecer você
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Responda algumas perguntas rápidas para calcular suas metas e configurar o painel. O
            treino, as refeições e o check-in do dia você registra depois pelo Gemini ou
            manualmente.
          </p>
        </div>

        <ol className="mt-6 grid grid-cols-2 gap-2">
          {STEPS.map((item, index) => {
            const Icon = item.icon
            const done = index < step
            const active = index === step
            return (
              <li
                key={item.id}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition',
                  active
                    ? 'border-lime-400/30 bg-lime-400/10 text-lime-200'
                    : done
                      ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                      : 'border-white/[0.06] bg-white/[0.015] text-zinc-500',
                )}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-lime-300" />
                ) : (
                  <Icon className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate font-medium">
                  {index + 1}. {item.label}
                </span>
              </li>
            )
          })}
        </ol>

        <Card className="mt-5 p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-lime-400/20 bg-lime-400/10 text-lime-300">
              <ActiveIcon className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">{activeStep.label}</h2>
              <p className="text-xs text-zinc-500">
                {step === 0
                  ? 'Usados para calcular TMB, calorias e macros.'
                  : 'Como você organiza sua semana de treinos.'}
              </p>
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-200"
            >
              {error}
            </div>
          ) : null}

          {step === 0 ? (
            <div className="space-y-5">
              <div>
                <span className="label">Sexo biológico</span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['male', 'Masculino'],
                      ['female', 'Feminino'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setSex(value)}
                      className={cn(
                        'focus-ring rounded-xl border px-3 py-2.5 text-sm transition',
                        sex === value
                          ? 'border-lime-400/40 bg-lime-400/10 font-medium text-lime-200'
                          : 'border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-200',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Idade (anos)" htmlFor="onb-age">
                  <Input
                    id="onb-age"
                    type="number"
                    inputMode="numeric"
                    min={10}
                    max={110}
                    value={age}
                    onChange={(event) => setAge(event.target.value)}
                  />
                </Field>
                <Field label="Altura (cm)" htmlFor="onb-height">
                  <Input
                    id="onb-height"
                    type="number"
                    inputMode="decimal"
                    min={100}
                    max={250}
                    value={heightCm}
                    onChange={(event) => setHeightCm(event.target.value)}
                  />
                </Field>
                <Field label="Peso atual (kg)" htmlFor="onb-weight">
                  <Input
                    id="onb-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min={25}
                    max={350}
                    value={weightKg}
                    onChange={(event) => setWeightKg(event.target.value)}
                  />
                </Field>
              </div>

              <div>
                <span className="label">Objetivo</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(Object.keys(GOAL_LABELS) as Goal[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setGoal(value)}
                      className={cn(
                        'focus-ring rounded-xl border px-3.5 py-3 text-left transition',
                        goal === value
                          ? 'border-lime-400/40 bg-lime-400/10'
                          : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20',
                      )}
                    >
                      <div
                        className={cn(
                          'text-sm font-medium',
                          goal === value ? 'text-lime-200' : 'text-zinc-200',
                        )}
                      >
                        {GOAL_LABELS[value]}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-zinc-500">
                        {GOAL_DESCRIPTIONS[value]}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <Field label="Nível de atividade diária" htmlFor="onb-activity">
                <Select
                  id="onb-activity"
                  value={activityLevel}
                  onChange={(event) => setActivityLevel(event.target.value as ActivityLevel)}
                >
                  {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((value) => (
                    <option key={value} value={value}>
                      {ACTIVITY_LABELS[value]}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="rounded-xl border border-lime-400/20 bg-lime-400/[0.06] px-3.5 py-3 text-xs leading-relaxed text-lime-100/90">
                Metas estimadas: <strong className="text-lime-200">{formatNumber(plan.ideal)} kcal</strong>{' '}
                ideais · mínimo {formatNumber(plan.minimum)} kcal · proteína{' '}
                {formatNumber(plan.protein)} g · carboidratos {formatNumber(plan.carbs)} g · gorduras{' '}
                {formatNumber(plan.fat)} g.
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-5">
              <div>
                <span className="label">Tipo de treino</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TRAINING_SPLITS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setSplitChoice(item.value)}
                      className={cn(
                        'focus-ring rounded-xl border px-3 py-3 text-left transition',
                        splitChoice === item.value
                          ? 'border-lime-400/40 bg-lime-400/10'
                          : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20',
                      )}
                    >
                      <div
                        className={cn(
                          'text-sm font-medium',
                          splitChoice === item.value ? 'text-lime-200' : 'text-zinc-200',
                        )}
                      >
                        {item.value}
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-500">{item.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {splitChoice === 'Outro' ? (
                <Field
                  label="Descreva seu treino"
                  htmlFor="onb-custom-split"
                  hint="Ex.: Upper/Lower 4x, PPL, ABC com foco em força..."
                >
                  <Input
                    id="onb-custom-split"
                    placeholder="Ex.: Upper/Lower"
                    value={customSplit}
                    onChange={(event) => setCustomSplit(event.target.value)}
                  />
                </Field>
              ) : null}

              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-xs leading-relaxed text-zinc-400">
                O treino, as refeições e o check-in do dia não são registrados aqui. Use a aba{' '}
                <span className="text-lime-300">Atualizar via Gemini</span> ou registre manualmente
                quando treinar/comer.
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
            <Button variant="ghost" onClick={goBack} disabled={step === 0 || saving}>
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={goNext}>
                Continuar
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={() => void handleFinish()} disabled={saving}>
                {saving ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-950/30 border-t-ink-950" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {saving ? 'Salvando...' : 'Concluir e abrir dashboard'}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
