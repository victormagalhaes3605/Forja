import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  ClipboardList,
  Dumbbell,
  History,
  Minus,
  Pencil,
  Plus,
  TrendingUp,
} from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  StatCard,
  Textarea,
} from '../components/ui'
import { PlanEditor } from '../components/PlanEditor'
import { useDbActions } from '../hooks/useData'
import {
  exerciseHistory,
  exerciseOptions,
  summarizeExercise,
} from '../lib/analytics'
import { setVolume } from '../lib/calculations'
import {
  EXERCISE_LIBRARY,
  FALLBACK_MUSCLE_STYLE,
  MUSCLE_GROUPS,
  MUSCLE_STYLES,
} from '../lib/constants'
import { formatShortDate, todayISO } from '../lib/dates'
import { cn, formatKg, formatNumber, formatSignedPercent } from '../lib/utils'
import type { DataSnapshot } from '../types'

function parseNumberInput(value: string): number {
  return Number(value.trim().replace(',', '.'))
}

export function LoadPage({ data }: { data: DataSnapshot }) {
  const actions = useDbActions()
  const availableExercises = useMemo(() => exerciseOptions(data.sets), [data.sets])
  const libraryNames = useMemo(() => EXERCISE_LIBRARY.map((item) => item.name), [])
  const options = useMemo(
    () => [...new Set([...availableExercises, ...libraryNames])],
    [availableExercises, libraryNames],
  )
  const libraryOnly = useMemo(
    () => libraryNames.filter((name) => !availableExercises.includes(name)),
    [availableExercises, libraryNames],
  )
  const groupOptions = useMemo(
    () => [...new Set<string>([...MUSCLE_GROUPS, ...data.sessions.map((session) => session.muscleGroup)])],
    [data.sessions],
  )

  const [selectedExercise, setSelectedExercise] = useState('Supino Reto')
  const [formError, setFormError] = useState<string | null>(null)
  const [planEditorOpen, setPlanEditorOpen] = useState(false)
  const [form, setForm] = useState({
    date: todayISO(),
    muscleGroup: 'Peito & Tríceps',
    exercise: 'Supino Reto',
    weight: '',
    reps: '8',
    sets: '3',
    rpe: '8',
    notes: '',
  })

  const history = useMemo(
    () => exerciseHistory(selectedExercise, data.sessions, data.sets),
    [selectedExercise, data.sessions, data.sets],
  )
  const summary = useMemo(() => summarizeExercise(history), [history])
  const chartData = useMemo(
    () =>
      history.map((point) => ({
        label: formatShortDate(point.date),
        date: point.date,
        maxWeight: point.maxWeight,
        avgWeight: point.avgWeight,
        estimated1RM: point.estimated1RM,
      })),
    [history],
  )
  const tableRows = useMemo(() => [...history].reverse(), [history])

  const selectedGroup = EXERCISE_LIBRARY.find((item) => item.name === selectedExercise)?.group
  const style = (selectedGroup ? MUSCLE_STYLES[selectedGroup] : undefined) ?? FALLBACK_MUSCLE_STYLE

  const handleSelectExercise = (value: string) => {
    setSelectedExercise(value)
    const group = EXERCISE_LIBRARY.find((item) => item.name === value)?.group
    setForm((current) => ({
      ...current,
      exercise: value,
      muscleGroup: group ?? current.muscleGroup,
    }))
  }

  const update =
    (key: keyof typeof form) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm((current) => ({ ...current, [key]: event.target.value }))
    }

  const previewWeight = parseNumberInput(form.weight)
  const previewReps = parseNumberInput(form.reps)
  const previewSets = parseNumberInput(form.sets)
  const previewVolume =
    Number.isFinite(previewWeight) && previewWeight >= 0 && previewReps >= 1 && previewSets >= 1
      ? setVolume(previewWeight, previewReps, previewSets)
      : 0

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const exercise = form.exercise.trim()
    const weight = parseNumberInput(form.weight)
    const reps = Math.round(parseNumberInput(form.reps))
    const sets = Math.round(parseNumberInput(form.sets))
    const rpe = form.rpe.trim() === '' ? null : parseNumberInput(form.rpe)

    if (!form.date) {
      setFormError('Informe a data do treino.')
      return
    }
    if (!exercise) {
      setFormError('Informe o exercício.')
      return
    }
    if (form.weight.trim() === '' || !Number.isFinite(weight) || weight < 0) {
      setFormError('Informe uma carga válida em kg (0 para peso corporal).')
      return
    }
    if (!Number.isFinite(reps) || reps < 1) {
      setFormError('As repetições devem ser um número inteiro maior que zero.')
      return
    }
    if (!Number.isFinite(sets) || sets < 1) {
      setFormError('As séries devem ser um número inteiro maior que zero.')
      return
    }
    if (rpe !== null && (!Number.isFinite(rpe) || rpe < 0 || rpe > 10)) {
      setFormError('O RPE deve estar entre 0 e 10.')
      return
    }

    const input = {
      date: form.date,
      muscleGroup: form.muscleGroup,
      notes: form.notes.trim(),
      sets: [{ exercise, weight, reps, sets, rpe }],
    }

    actions.saveWorkout.mutate(input, {
      onSuccess: () => {
        setSelectedExercise(exercise)
        setForm((current) => ({ ...current, weight: '', notes: '' }))
      },
    })
  }

  const variation = summary.variationPct
  const variationLabel =
    summary.latest && summary.previous ? formatSignedPercent(variation) : '—'
  const VariationIcon = variation > 0 ? ArrowUpRight : variation < 0 ? ArrowDownRight : Minus
  const variationTone = variation > 0 ? 'lime' : variation < 0 ? 'rose' : 'zinc'

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Progressão"
        title="Progressão de carga"
        subtitle="Histórico de carga máxima, carga média, 1RM estimado por Epley e variação percentual entre sessões."
      />

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-400/20 bg-lime-400/10 text-lime-300">
              <ClipboardList className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Plano de treino</h2>
              <p className="mt-0.5 text-xs text-zinc-500">{data.plan.name}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="border-lime-400/25 bg-lime-400/10 text-lime-300">
              {data.plan.split} · {data.plan.workouts.length} treinos
            </Badge>
            <Button variant="secondary" size="sm" onClick={() => setPlanEditorOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Editar plano
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {data.plan.workouts.map((workout) => {
            const style = MUSCLE_STYLES[workout.muscleGroup] ?? FALLBACK_MUSCLE_STYLE
            return (
              <div
                key={workout.id}
                className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">{workout.title}</div>
                    <div className="mt-0.5 text-[11px] text-zinc-500">{workout.focus}</div>
                  </div>
                  <Badge className={cn(style.border, style.bg, style.text)}>
                    <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
                    {workout.muscleGroup}
                  </Badge>
                </div>

                {workout.warmup ? (
                  <p className="mt-2.5 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-2 text-[11px] leading-relaxed text-zinc-500">
                    <span className="font-medium text-zinc-400">Aquecimento:</span> {workout.warmup}
                  </p>
                ) : null}

                <ul className="mt-3 space-y-2">
                  {workout.exercises.map((exercise) => (
                    <li
                      key={exercise.name}
                      className="rounded-xl border border-white/[0.05] bg-ink-950/40 px-3 py-2"
                    >
                      <div className="break-words text-xs font-medium text-zinc-200">
                        {exercise.name}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
                        {exercise.sets} séries · {exercise.reps} reps · {exercise.load}
                        {exercise.cadence ? ` · cadência ${exercise.cadence}` : ''} · descanso{' '}
                        {exercise.rest}
                      </div>
                      {exercise.cadenceNotes ? (
                        <div className="text-[10px] text-zinc-600">{exercise.cadenceNotes}</div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-zinc-500">
          Este plano também é enviado ao assistente na aba{' '}
          <span className="text-lime-300">Atualizar via Gemini</span>: basta dizer qual treino você
          fez (A, B ou C) que ele usa os exercícios certos.
        </p>
      </Card>

      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full max-w-md">
            <label htmlFor="exercise-selector" className="label">
              Exercício
            </label>
            <Select
              id="exercise-selector"
              value={selectedExercise}
              onChange={(event) => handleSelectExercise(event.target.value)}
            >
              {availableExercises.length ? (
                <optgroup label="Com histórico">
                  {availableExercises.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              <optgroup label="Biblioteca de exercícios">
                {libraryOnly.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedGroup ? (
              <Badge className={cn(style.border, style.bg, style.text)}>
                <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
                {selectedGroup}
              </Badge>
            ) : null}
            <Badge>{summary.sessionsCount} sessão(ões)</Badge>
            <Badge>
              Melhor carga: {summary.bestWeight ? formatKg(summary.bestWeight) : '—'}
            </Badge>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Carga máxima"
          value={summary.latest ? formatKg(summary.latest.maxWeight) : '—'}
          hint={summary.latest ? `Última sessão em ${formatShortDate(summary.latest.date)}` : 'Sem registros para este exercício'}
          icon={<Dumbbell className="h-5 w-5" />}
          tone="lime"
        />
        <StatCard
          label="1RM estimado (Epley)"
          value={summary.latest ? formatKg(summary.latest.estimated1RM) : '—'}
          hint={`Melhor histórico: ${summary.bestOneRepMax ? formatKg(summary.bestOneRepMax) : '—'}`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label="Variação vs. anterior"
          value={
            <span
              className={cn(
                'inline-flex items-center gap-1',
                variation > 0 ? 'text-lime-300' : variation < 0 ? 'text-rose-300' : 'text-zinc-200',
              )}
            >
              {summary.latest && summary.previous ? (
                <VariationIcon className="h-5 w-5" />
              ) : null}
              {variationLabel}
            </span>
          }
          hint={
            summary.latest && summary.previous
              ? `${formatKg(summary.previous.maxWeight)} → ${formatKg(summary.latest.maxWeight)}`
              : 'Registre duas sessões para comparar'
          }
          icon={<BarChart3 className="h-5 w-5" />}
          tone={variationTone}
        />
        <StatCard
          label="Volume última sessão"
          value={summary.latest ? formatKg(summary.latest.volume) : '—'}
          hint={
            summary.latest
              ? `${summary.latest.totalSets} séries · RPE médio ${summary.latest.avgRpe != null ? formatNumber(summary.latest.avgRpe, 1) : '—'}`
              : 'Volume = peso × reps × séries'
          }
          icon={<History className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">Evolução de carga</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {selectedExercise} · carga máxima, carga média e 1RM estimado por sessão
                </p>
              </div>
              {summary.latest && summary.previous ? (
                <Badge
                  className={cn(
                    variation >= 0
                      ? 'border-lime-400/25 bg-lime-400/10 text-lime-300'
                      : 'border-rose-400/25 bg-rose-400/10 text-rose-300',
                  )}
                >
                  {variation >= 0 ? 'Subindo' : 'Regredindo'} {formatSignedPercent(variation)} vs. anterior
                </Badge>
              ) : null}
            </div>

            {chartData.length ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.055)" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={48}
                    domain={['auto', 'auto']}
                    tickFormatter={(value: number) => formatNumber(value)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0c1117',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 12,
                      fontSize: 12,
                      color: '#f4f4f5',
                    }}
                    labelStyle={{ color: '#ffffff', fontWeight: 600, marginBottom: 4 }}
                    formatter={(value, name) => [`${formatNumber(Number(value), 1)} kg`, String(name)]}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    height={28}
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 11, color: '#a1a1aa' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="maxWeight"
                    name="Carga máxima"
                    stroke="#b7f04a"
                    strokeWidth={2.4}
                    dot={{ r: 3, fill: '#b7f04a', strokeWidth: 0 }}
                    activeDot={{ r: 5, strokeWidth: 0 }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="avgWeight"
                    name="Carga média"
                    stroke="#38bdf8"
                    strokeWidth={1.8}
                    strokeDasharray="4 4"
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 0 }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="estimated1RM"
                    name="1RM estimado"
                    stroke="#a78bfa"
                    strokeWidth={2}
                    dot={{ r: 2.5, fill: '#a78bfa', strokeWidth: 0 }}
                    activeDot={{ r: 4.5, strokeWidth: 0 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={<TrendingUp className="h-6 w-6" />}
                title={`Sem histórico para ${selectedExercise}`}
                description="Registre uma sessão no formulário ao lado ou importe um treino pelo Gemini para começar a acompanhar a evolução."
              />
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">Histórico de sessões</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {selectedExercise} · mais recentes primeiro
                </p>
              </div>
              <Badge>{history.length} registro(s)</Badge>
            </div>

            {tableRows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider text-zinc-500">
                      <th className="pb-2 pr-3 font-medium">Data</th>
                      <th className="px-3 pb-2 font-medium">Carga máx.</th>
                      <th className="px-3 pb-2 font-medium">Carga média</th>
                      <th className="px-3 pb-2 font-medium">1RM est.</th>
                      <th className="px-3 pb-2 font-medium">Volume</th>
                      <th className="px-3 pb-2 font-medium">Séries</th>
                      <th className="pb-2 pl-3 text-right font-medium">RPE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {tableRows.map((point) => {
                      const rowStyle = MUSCLE_STYLES[point.muscleGroup] ?? FALLBACK_MUSCLE_STYLE
                      return (
                        <tr key={point.sessionId} className="transition hover:bg-white/[0.02]">
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-2">
                              <span className={cn('h-1.5 w-1.5 rounded-full', rowStyle.dot)} />
                              <span className="font-medium text-zinc-200">
                                {formatShortDate(point.date)}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-lime-300">
                            {formatKg(point.maxWeight)}
                          </td>
                          <td className="px-3 py-2.5 text-zinc-300">{formatKg(point.avgWeight)}</td>
                          <td className="px-3 py-2.5 text-violet-300">{formatKg(point.estimated1RM)}</td>
                          <td className="px-3 py-2.5 text-zinc-300">{formatNumber(point.volume)} kg</td>
                          <td className="px-3 py-2.5 text-zinc-300">{point.totalSets}</td>
                          <td className="py-2.5 pl-3 text-right text-zinc-300">
                            {point.avgRpe != null ? formatNumber(point.avgRpe, 1) : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="Nenhum registro ainda"
                description="Os treinos registrados aparecem aqui com carga máxima, média, 1RM e volume."
              />
            )}
          </Card>
        </div>

        <Card className="h-fit p-5 xl:sticky xl:top-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Registrar novo treino</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                Adiciona o exercício à sessão do dia (mesmo grupo muscular) e atualiza a progressão na hora.
              </p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-lime-400/20 bg-lime-400/10 text-lime-300">
              <Plus className="h-4 w-4" />
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data" htmlFor="workout-date">
                <Input
                  id="workout-date"
                  type="date"
                  value={form.date}
                  onChange={update('date')}
                  required
                />
              </Field>
              <Field label="Grupo / ficha" htmlFor="workout-group">
                <Select id="workout-group" value={form.muscleGroup} onChange={update('muscleGroup')}>
                  {groupOptions.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="Exercício" htmlFor="workout-exercise">
              <Input
                id="workout-exercise"
                list="exercise-options"
                value={form.exercise}
                onChange={update('exercise')}
                placeholder="Ex.: Supino Reto"
                required
              />
              <datalist id="exercise-options">
                {options.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </Field>

            <div className="grid grid-cols-3 gap-3">
              <Field label="Carga (kg)" htmlFor="workout-weight">
                <Input
                  id="workout-weight"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.5"
                  placeholder="80"
                  value={form.weight}
                  onChange={update('weight')}
                  required
                />
              </Field>
              <Field label="Reps" htmlFor="workout-reps">
                <Input
                  id="workout-reps"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={form.reps}
                  onChange={update('reps')}
                  required
                />
              </Field>
              <Field label="Séries" htmlFor="workout-sets">
                <Input
                  id="workout-sets"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={form.sets}
                  onChange={update('sets')}
                  required
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="RPE (0–10)" htmlFor="workout-rpe" hint="Opcional">
                <Input
                  id="workout-rpe"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="10"
                  step="0.5"
                  placeholder="8"
                  value={form.rpe}
                  onChange={update('rpe')}
                />
              </Field>
              <div className="flex flex-col justify-end">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                    Volume estimado
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-lime-300">
                    {formatNumber(previewVolume)} kg
                  </div>
                </div>
              </div>
            </div>

            <Field label="Observações" htmlFor="workout-notes">
              <Textarea
                id="workout-notes"
                rows={2}
                placeholder="Ex.: última série com ajuda, execução controlada..."
                value={form.notes}
                onChange={update('notes')}
              />
            </Field>

            {formError ? (
              <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {formError}
              </p>
            ) : null}

            <Button type="submit" className="w-full" disabled={actions.saveWorkout.isPending}>
              <Plus className="h-4 w-4" />
              {actions.saveWorkout.isPending ? 'Salvando...' : 'Salvar treino'}
            </Button>
            <p className="text-center text-[11px] leading-relaxed text-zinc-500">
              O mesmo exercício pode ser registrado mais de uma vez no dia; cada registro vira uma linha na sessão.
            </p>
          </form>
        </Card>
      </div>
      {planEditorOpen ? (
        <PlanEditor plan={data.plan} onClose={() => setPlanEditorOpen(false)} />
      ) : null}
    </div>
  )
}
