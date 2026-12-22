import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useDbActions } from '../hooks/useData'
import { EXERCISE_LIBRARY, MUSCLE_GROUPS } from '../lib/constants'
import {
  cloneTrainingPlan,
  TRAINING_PLAN,
  type PlanExercise,
  type PlanWorkout,
  type TrainingPlan,
} from '../lib/trainingPlan'
import { Button, Field, Input, Modal, Select, Textarea } from './ui'

const exerciseNames = EXERCISE_LIBRARY.map((item) => item.name)

function emptyExercise(): PlanExercise {
  return {
    name: '',
    group: 'Full Body',
    sets: '3',
    reps: '12',
    load: 'Moderada',
    cadence: null,
    cadenceNotes: '',
    rest: '1 min',
  }
}

function nextWorkoutId(workouts: PlanWorkout[]): string {
  const used = new Set(workouts.map((workout) => workout.id.toUpperCase()))
  for (let code = 65; code <= 90; code += 1) {
    const letter = String.fromCharCode(code)
    if (!used.has(letter)) return letter
  }
  return `T${workouts.length + 1}`
}

export function PlanEditor({ plan, onClose }: { plan: TrainingPlan; onClose: () => void }) {
  const actions = useDbActions()
  const [draft, setDraft] = useState<TrainingPlan>(() => cloneTrainingPlan(plan))
  const [error, setError] = useState<string | null>(null)

  const updateWorkout = (workoutIndex: number, patch: Partial<PlanWorkout>) => {
    setDraft((current) => ({
      ...current,
      workouts: current.workouts.map((workout, index) =>
        index === workoutIndex ? { ...workout, ...patch } : workout,
      ),
    }))
  }

  const updateExercise = (
    workoutIndex: number,
    exerciseIndex: number,
    patch: Partial<PlanExercise>,
  ) => {
    setDraft((current) => ({
      ...current,
      workouts: current.workouts.map((workout, index) =>
        index === workoutIndex
          ? {
              ...workout,
              exercises: workout.exercises.map((exercise, exIndex) =>
                exIndex === exerciseIndex ? { ...exercise, ...patch } : exercise,
              ),
            }
          : workout,
      ),
    }))
  }

  const addWorkout = () => {
    const id = nextWorkoutId(draft.workouts)
    setDraft((current) => ({
      ...current,
      workouts: [
        ...current.workouts,
        {
          id,
          title: `Treino ${id}`,
          focus: '',
          muscleGroup: 'Full Body',
          exercises: [emptyExercise()],
        },
      ],
    }))
  }

  const removeWorkout = (workoutIndex: number) => {
    setDraft((current) => ({
      ...current,
      workouts: current.workouts.filter((_, index) => index !== workoutIndex),
    }))
  }

  const addExercise = (workoutIndex: number) => {
    setDraft((current) => ({
      ...current,
      workouts: current.workouts.map((workout, index) =>
        index === workoutIndex
          ? { ...workout, exercises: [...workout.exercises, emptyExercise()] }
          : workout,
      ),
    }))
  }

  const removeExercise = (workoutIndex: number, exerciseIndex: number) => {
    setDraft((current) => ({
      ...current,
      workouts: current.workouts.map((workout, index) =>
        index === workoutIndex
          ? {
              ...workout,
              exercises: workout.exercises.filter((_, exIndex) => exIndex !== exerciseIndex),
            }
          : workout,
      ),
    }))
  }

  const handleSave = () => {
    if (!draft.workouts.length) {
      setError('Adicione pelo menos um treino ao plano.')
      return
    }
    const invalidWorkout = draft.workouts.find(
      (workout) => !workout.id.trim() || !workout.title.trim(),
    )
    if (invalidWorkout) {
      setError('Todo treino precisa de uma sigla e um título.')
      return
    }
    const ids = draft.workouts.map((workout) => workout.id.trim().toUpperCase())
    if (new Set(ids).size !== ids.length) {
      setError('As siglas dos treinos precisam ser únicas (ex.: A, B, C).')
      return
    }
    const invalidExercise = draft.workouts.some((workout) =>
      workout.exercises.some((exercise) => !exercise.name.trim()),
    )
    if (invalidExercise) {
      setError('Remova ou preencha os exercícios sem nome.')
      return
    }
    setError(null)
    actions.savePlan.mutate(draft, { onSuccess: onClose })
  }

  const handleRestore = () => {
    setDraft(cloneTrainingPlan(TRAINING_PLAN))
    setError(null)
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title="Editar plano de treino"
      subtitle="Personalize os treinos e exercícios usados no dashboard e no assistente Gemini."
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            className="mr-auto"
            onClick={handleRestore}
            disabled={actions.savePlan.isPending}
          >
            <RotateCcw className="h-4 w-4" />
            Restaurar plano padrão
          </Button>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={actions.savePlan.isPending}>
            Cancelar
          </Button>
          <Button size="sm" onClick={handleSave} disabled={actions.savePlan.isPending}>
            <Save className="h-4 w-4" />
            {actions.savePlan.isPending ? 'Salvando...' : 'Salvar plano'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error ? (
          <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <Field label="Nome do plano" htmlFor="plan-name">
            <Input
              id="plan-name"
              value={draft.name}
              onChange={(event) =>
                setDraft((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="Ex.: Plano ABC — Hipertrofia"
            />
          </Field>
          <Field label="Divisão" htmlFor="plan-split" hint="Ex.: ABC, ABCD, Full Body">
            <Input
              id="plan-split"
              value={draft.split}
              onChange={(event) =>
                setDraft((current) => ({ ...current, split: event.target.value }))
              }
              placeholder="ABC"
            />
          </Field>
        </div>

        <datalist id="plan-exercise-options">
          {exerciseNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        {draft.workouts.map((workout, workoutIndex) => (
          <section
            key={workoutIndex}
            className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="text-sm font-semibold text-white">
                Treino {workout.id || workoutIndex + 1}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-300 hover:bg-red-500/10 hover:text-red-200"
                onClick={() => removeWorkout(workoutIndex)}
                disabled={draft.workouts.length <= 1}
              >
                <Trash2 className="h-4 w-4" />
                Remover treino
              </Button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-[80px_1fr_180px]">
              <Field label="Sigla" htmlFor={`workout-id-${workoutIndex}`}>
                <Input
                  id={`workout-id-${workoutIndex}`}
                  value={workout.id}
                  maxLength={3}
                  onChange={(event) =>
                    updateWorkout(workoutIndex, { id: event.target.value.toUpperCase() })
                  }
                />
              </Field>
              <Field label="Título" htmlFor={`workout-title-${workoutIndex}`}>
                <Input
                  id={`workout-title-${workoutIndex}`}
                  value={workout.title}
                  onChange={(event) => updateWorkout(workoutIndex, { title: event.target.value })}
                />
              </Field>
              <Field label="Grupo muscular" htmlFor={`workout-group-${workoutIndex}`}>
                <Select
                  id={`workout-group-${workoutIndex}`}
                  value={workout.muscleGroup}
                  onChange={(event) =>
                    updateWorkout(workoutIndex, { muscleGroup: event.target.value })
                  }
                >
                  {MUSCLE_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-3 grid gap-3">
              <Field label="Foco do treino" htmlFor={`workout-focus-${workoutIndex}`}>
                <Input
                  id={`workout-focus-${workoutIndex}`}
                  value={workout.focus}
                  onChange={(event) => updateWorkout(workoutIndex, { focus: event.target.value })}
                  placeholder="Ex.: Costas, bíceps e antebraço"
                />
              </Field>
              <Field
                label="Aquecimento (opcional)"
                htmlFor={`workout-warmup-${workoutIndex}`}
                hint="Deixe vazio se o treino não tiver aquecimento específico."
              >
                <Textarea
                  id={`workout-warmup-${workoutIndex}`}
                  rows={2}
                  value={workout.warmup ?? ''}
                  onChange={(event) =>
                    updateWorkout(workoutIndex, { warmup: event.target.value || undefined })
                  }
                />
              </Field>
            </div>

            <div className="mt-4 space-y-3">
              {workout.exercises.map((exercise, exerciseIndex) => (
                <div
                  key={exerciseIndex}
                  className="rounded-xl border border-white/[0.06] bg-ink-950/40 p-3"
                >
                  <div className="flex items-start gap-2">
                    <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_170px]">
                      <Field label="Exercício" htmlFor={`exercise-name-${workoutIndex}-${exerciseIndex}`}>
                        <Input
                          id={`exercise-name-${workoutIndex}-${exerciseIndex}`}
                          list="plan-exercise-options"
                          value={exercise.name}
                          onChange={(event) =>
                            updateExercise(workoutIndex, exerciseIndex, {
                              name: event.target.value,
                            })
                          }
                          placeholder="Nome do exercício"
                        />
                      </Field>
                      <Field label="Grupo" htmlFor={`exercise-group-${workoutIndex}-${exerciseIndex}`}>
                        <Select
                          id={`exercise-group-${workoutIndex}-${exerciseIndex}`}
                          value={exercise.group}
                          onChange={(event) =>
                            updateExercise(workoutIndex, exerciseIndex, {
                              group: event.target.value,
                            })
                          }
                        >
                          {MUSCLE_GROUPS.map((group) => (
                            <option key={group} value={group}>
                              {group}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                    <button
                      type="button"
                      aria-label="Remover exercício"
                      className="focus-ring mt-6 rounded-lg p-2 text-zinc-500 transition hover:bg-red-500/10 hover:text-red-300"
                      onClick={() => removeExercise(workoutIndex, exerciseIndex)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <Field label="Séries" htmlFor={`exercise-sets-${workoutIndex}-${exerciseIndex}`}>
                      <Input
                        id={`exercise-sets-${workoutIndex}-${exerciseIndex}`}
                        value={exercise.sets}
                        onChange={(event) =>
                          updateExercise(workoutIndex, exerciseIndex, { sets: event.target.value })
                        }
                      />
                    </Field>
                    <Field label="Reps" htmlFor={`exercise-reps-${workoutIndex}-${exerciseIndex}`}>
                      <Input
                        id={`exercise-reps-${workoutIndex}-${exerciseIndex}`}
                        value={exercise.reps}
                        onChange={(event) =>
                          updateExercise(workoutIndex, exerciseIndex, { reps: event.target.value })
                        }
                      />
                    </Field>
                    <Field label="Carga" htmlFor={`exercise-load-${workoutIndex}-${exerciseIndex}`}>
                      <Input
                        id={`exercise-load-${workoutIndex}-${exerciseIndex}`}
                        value={exercise.load}
                        onChange={(event) =>
                          updateExercise(workoutIndex, exerciseIndex, { load: event.target.value })
                        }
                      />
                    </Field>
                    <Field
                      label="Cadência"
                      htmlFor={`exercise-cadence-${workoutIndex}-${exerciseIndex}`}
                    >
                      <Input
                        id={`exercise-cadence-${workoutIndex}-${exerciseIndex}`}
                        value={exercise.cadence ?? ''}
                        onChange={(event) =>
                          updateExercise(workoutIndex, exerciseIndex, {
                            cadence: event.target.value || null,
                          })
                        }
                        placeholder="Opcional"
                      />
                    </Field>
                    <Field label="Descanso" htmlFor={`exercise-rest-${workoutIndex}-${exerciseIndex}`}>
                      <Input
                        id={`exercise-rest-${workoutIndex}-${exerciseIndex}`}
                        value={exercise.rest}
                        onChange={(event) =>
                          updateExercise(workoutIndex, exerciseIndex, { rest: event.target.value })
                        }
                      />
                    </Field>
                  </div>

                  <div className="mt-3">
                    <Field
                      label="Observação de cadência (opcional)"
                      htmlFor={`exercise-cadence-notes-${workoutIndex}-${exerciseIndex}`}
                    >
                      <Input
                        id={`exercise-cadence-notes-${workoutIndex}-${exerciseIndex}`}
                        value={exercise.cadenceNotes ?? ''}
                        onChange={(event) =>
                          updateExercise(workoutIndex, exerciseIndex, {
                            cadenceNotes: event.target.value || undefined,
                          })
                        }
                        placeholder="Ex.: 2s descendo, 1s pausa, 1s subindo"
                      />
                    </Field>
                  </div>
                </div>
              ))}

              <Button variant="secondary" size="sm" onClick={() => addExercise(workoutIndex)}>
                <Plus className="h-4 w-4" />
                Adicionar exercício
              </Button>
            </div>
          </section>
        ))}

        <Button variant="outline" size="sm" onClick={addWorkout}>
          <Plus className="h-4 w-4" />
          Adicionar treino
        </Button>
      </div>
    </Modal>
  )
}
