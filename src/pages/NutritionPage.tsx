import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { addDays } from 'date-fns'
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Pencil,
  Plus,
  Save,
  Target,
  Trash2,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react'
import { CalorieChart } from '../components/CalorieChart'
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  ProgressBar,
  Select,
  StatCard,
} from '../components/ui'
import { useToast } from '../components/Toast'
import { useDbActions } from '../hooks/useData'
import {
  foodsForDate,
  groupFoodsByMeal,
  nutritionSeries,
  nutritionTotalsForDate,
} from '../lib/analytics'
import {
  calculateNutritionPlan,
  calorieBalance,
  type CalorieTargets,
} from '../lib/calculations'
import {
  ACTIVITY_LABELS,
  GOAL_DESCRIPTIONS,
  GOAL_LABELS,
  MEAL_OPTIONS,
} from '../lib/constants'
import {
  formatLongDate,
  formatShortDate,
  fromISODate,
  toISODate,
  todayISO,
} from '../lib/dates'
import { getCalorieStatus, STATUS_BADGE } from '../lib/status'
import { cn, formatNumber, round } from '../lib/utils'
import type {
  ActivityLevel,
  DataSnapshot,
  FoodEntry,
  Goal,
  NutritionProfile,
  Sex,
} from '../types'

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function parseNum(value: string): number {
  return Number(value.trim().replace(',', '.'))
}

function toNumberOrZero(value: string): number {
  if (value.trim() === '') return 0
  return parseNum(value)
}

function profileToForm(profile: NutritionProfile) {
  return {
    sex: profile.sex,
    age: String(profile.age),
    heightCm: String(profile.heightCm),
    weightKg: String(profile.weightKg),
    activityLevel: profile.activityLevel,
    goal: profile.goal,
    customMinCalories: profile.customMinCalories != null ? String(profile.customMinCalories) : '',
    proteinPerKg: profile.proteinPerKg != null ? String(profile.proteinPerKg) : '',
  }
}

function MacroProgress({
  label,
  consumed,
  target,
  unit,
  tone,
}: {
  label: string
  consumed: number
  target: number
  unit: string
  tone: 'sky' | 'amber' | 'violet' | 'lime'
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="text-zinc-400">{label}</span>
        <span className="text-zinc-300">
          <span className="font-semibold text-white">{formatNumber(consumed)}</span>
          <span className="text-zinc-500">
            {' '}
            / {formatNumber(target)} {unit}
          </span>
        </span>
      </div>
      <ProgressBar value={consumed} max={target} tone={tone} />
    </div>
  )
}

function minimumSourceLabel(targets: CalorieTargets): string {
  if (targets.minimumSource === 'custom') return 'Piso personalizado'
  if (targets.minimumSource === 'safety') return 'Piso de segurança'
  return 'Igual à TMB (Mifflin-St Jeor)'
}

export function NutritionPage({ data }: { data: DataSnapshot }) {
  const actions = useDbActions()
  const { addToast } = useToast()
  const today = todayISO()

  const [selectedDate, setSelectedDate] = useState(today)
  const [windowDays, setWindowDays] = useState<7 | 14 | 30>(14)
  const [showBalance, setShowBalance] = useState(true)
  const [editingFood, setEditingFood] = useState<FoodEntry | null>(null)
  const [foodError, setFoodError] = useState<string | null>(null)
  const [foodForm, setFoodForm] = useState({
    name: '',
    meal: 'Café da manhã',
    time: '',
    quantity: '',
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
  })
  const [profileForm, setProfileForm] = useState(() => profileToForm(data.profile))
  const foodFormRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setProfileForm(profileToForm(data.profile))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.profile.updatedAt])

  const plan = useMemo(() => calculateNutritionPlan(data.profile), [data.profile])
  const totals = useMemo(
    () => nutritionTotalsForDate(data.foods, selectedDate),
    [data.foods, selectedDate],
  )
  const balance = calorieBalance(totals.calories, plan.minimum, plan.ideal)
  const status = getCalorieStatus(totals.calories, plan.minimum, plan.ideal)
  const series = useMemo(
    () =>
      nutritionSeries(
        data.foods,
        windowDays,
        plan.minimum,
        plan.ideal,
        fromISODate(selectedDate),
      ),
    [data.foods, windowDays, plan.minimum, plan.ideal, selectedDate],
  )
  const dayFoods = useMemo(() => foodsForDate(data.foods, selectedDate), [data.foods, selectedDate])
  const groupedFoods = useMemo(() => groupFoodsByMeal(dayFoods), [dayFoods])
  const mealOptions = useMemo(
    () => [...new Set<string>([...MEAL_OPTIONS, ...data.foods.map((item) => item.meal), foodForm.meal])],
    [data.foods, foodForm.meal],
  )

  const canGoNext = selectedDate < today
  const dateLabel = capitalize(formatLongDate(selectedDate))

  const changeDate = (nextDate: string) => {
    if (!nextDate) return
    setSelectedDate(nextDate)
    setEditingFood(null)
    setFoodError(null)
  }

  const shiftDate = (delta: number) => {
    changeDate(toISODate(addDays(fromISODate(selectedDate), delta)))
  }

  const resetFoodForm = (keepMeal = true) => {
    setFoodForm((current) => ({
      name: '',
      meal: keepMeal ? current.meal : 'Café da manhã',
      time: '',
      quantity: '',
      calories: '',
      protein: '',
      carbs: '',
      fat: '',
    }))
    setEditingFood(null)
    setFoodError(null)
  }

  const updateFoodField =
    (key: keyof typeof foodForm) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setFoodForm((current) => ({ ...current, [key]: event.target.value }))
    }

  const handleFoodSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFoodError(null)

    const name = foodForm.name.trim()
    if (!name) {
      setFoodError('Informe o nome do alimento.')
      return
    }

    const protein = toNumberOrZero(foodForm.protein)
    const carbs = toNumberOrZero(foodForm.carbs)
    const fat = toNumberOrZero(foodForm.fat)
    const calories =
      foodForm.calories.trim() === ''
        ? protein * 4 + carbs * 4 + fat * 9
        : parseNum(foodForm.calories)

    const values = [protein, carbs, fat, calories]
    if (values.some((value) => !Number.isFinite(value) || value < 0)) {
      setFoodError('Use números válidos e não negativos em calorias e macros.')
      return
    }
    if (calories <= 0 && protein === 0 && carbs === 0 && fat === 0) {
      setFoodError('Informe as calorias ou pelo menos um macro (proteína, carbo ou gordura).')
      return
    }

    const payload = {
      date: selectedDate,
      name,
      meal: foodForm.meal || 'Refeição',
      time: foodForm.time,
      quantity: foodForm.quantity.trim(),
      calories: round(calories, 1),
      protein: round(protein, 1),
      carbs: round(carbs, 1),
      fat: round(fat, 1),
    }

    if (editingFood) {
      actions.updateFood.mutate(
        { id: editingFood.id, patch: payload },
        { onSuccess: () => resetFoodForm() },
      )
    } else {
      actions.addFood.mutate(payload, { onSuccess: () => resetFoodForm() })
    }
  }

  const handleEditFood = (food: FoodEntry) => {
    setEditingFood(food)
    setFoodError(null)
    setFoodForm({
      name: food.name,
      meal: food.meal,
      time: food.time,
      quantity: food.quantity,
      calories: String(food.calories),
      protein: String(food.protein),
      carbs: String(food.carbs),
      fat: String(food.fat),
    })
    window.requestAnimationFrame(() => {
      foodFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const handleDeleteFood = (food: FoodEntry) => {
    if (editingFood?.id === food.id) resetFoodForm()
    actions.deleteFood.mutate(food.id)
  }

  const updateProfile = <K extends keyof typeof profileForm>(
    key: K,
    value: (typeof profileForm)[K],
  ) => {
    setProfileForm((current) => ({ ...current, [key]: value }))
  }

  const handleProfileSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const age = Math.round(parseNum(profileForm.age))
    const heightCm = parseNum(profileForm.heightCm)
    const weightKg = parseNum(profileForm.weightKg)
    const customMin = profileForm.customMinCalories.trim() === '' ? null : parseNum(profileForm.customMinCalories)
    const proteinPerKg = profileForm.proteinPerKg.trim() === '' ? null : parseNum(profileForm.proteinPerKg)

    if (!Number.isFinite(age) || age < 10 || age > 110) {
      addToast('Informe uma idade válida (10 a 110 anos).', 'error')
      return
    }
    if (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 250) {
      addToast('Informe uma altura válida em cm (100 a 250).', 'error')
      return
    }
    if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 350) {
      addToast('Informe um peso válido em kg (30 a 350).', 'error')
      return
    }
    if (customMin !== null && (!Number.isFinite(customMin) || customMin < 800 || customMin > 6000)) {
      addToast('O piso mínimo personalizado deve ficar entre 800 e 6000 kcal.', 'error')
      return
    }
    if (proteinPerKg !== null && (!Number.isFinite(proteinPerKg) || proteinPerKg < 0.5 || proteinPerKg > 4)) {
      addToast('A proteína por kg deve ficar entre 0,5 e 4 g/kg.', 'error')
      return
    }

    actions.saveProfile.mutate({
      ...data.profile,
      sex: profileForm.sex,
      age,
      heightCm,
      weightKg,
      activityLevel: profileForm.activityLevel,
      goal: profileForm.goal,
      customMinCalories: customMin,
      proteinPerKg,
    })
  }

  const statusBarTone =
    status.tone === 'sky' ? 'sky' : status.tone === 'amber' ? 'amber' : 'lime'
  const isSavingFood = actions.addFood.isPending || actions.updateFood.isPending

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Nutrição"
        title="Nutrição diária"
        subtitle="Metas calculadas por TMB (Mifflin-St Jeor), nível de atividade e objetivo. O gráfico e o saldo do dia reagem na hora a cada alimento adicionado, editado ou removido."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Calorias mínimas"
          value={
            <>
              {formatNumber(plan.minimum)}
              <span className="ml-1 text-sm font-normal text-zinc-500">kcal</span>
            </>
          }
          hint={`${minimumSourceLabel(plan)} · ${plan.minimumSource === 'custom' ? 'configurado no perfil' : 'piso seguro'}`}
          icon={<Target className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Calorias ideais"
          value={
            <>
              {formatNumber(plan.ideal)}
              <span className="ml-1 text-sm font-normal text-zinc-500">kcal</span>
            </>
          }
          hint={`${GOAL_LABELS[data.profile.goal]} · ${plan.adjustmentPct > 0 ? '+' : ''}${plan.adjustmentPct}% sobre o TDEE`}
          icon={<Flame className="h-5 w-5" />}
          tone="lime"
        />
        <StatCard
          label="Gasto estimado (TDEE)"
          value={
            <>
              {formatNumber(plan.tdee)}
              <span className="ml-1 text-sm font-normal text-zinc-500">kcal</span>
            </>
          }
          hint={`TMB ${formatNumber(plan.bmr)} kcal · ${ACTIVITY_LABELS[data.profile.activityLevel]}`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="Macros sugeridos"
          value={
            <>
              {formatNumber(plan.protein)}
              <span className="ml-1 text-sm font-normal text-zinc-500">g proteína</span>
            </>
          }
          hint={`${plan.proteinPerKg} g/kg · Carbo ${formatNumber(plan.carbs)} g · Gordura ${formatNumber(plan.fat)} g`}
          icon={<Utensils className="h-5 w-5" />}
          tone="violet"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">Calorias por dia</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Últimos {windowDays} dias até {formatShortDate(selectedDate)} · mínimo, ideal,
                  consumido e saldo
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-white/10 bg-ink-900/60 p-1">
                  {([7, 14, 30] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setWindowDays(days)}
                      className={cn(
                        'focus-ring rounded-lg px-3 py-1.5 text-xs font-medium transition',
                        windowDays === days
                          ? 'bg-lime-450 text-ink-950'
                          : 'text-zinc-400 hover:text-zinc-100',
                      )}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
                <Button
                  variant={showBalance ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setShowBalance((current) => !current)}
                  aria-pressed={showBalance}
                >
                  Saldo
                </Button>
              </div>
            </div>

            <CalorieChart data={series} height={320} showBalance={showBalance} />

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-white/[0.05] pt-4 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-lime-450" /> Consumido (barras)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-emerald-400" /> Ideal (linha cheia)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-400" /> Mínimo (linha tracejada)
              </span>
              {showBalance ? (
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 border-t-2 border-dotted border-sky-400" /> Saldo = consumido − ideal (negativo = falta)
                </span>
              ) : null}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">Diário do dia</h2>
                <p className="mt-0.5 text-xs text-zinc-500">{dateLabel}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => shiftDate(-1)}
                  aria-label="Dia anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="w-[150px]">
                  <Input
                    type="date"
                    aria-label="Selecionar data do diário"
                    value={selectedDate}
                    max={today}
                    onChange={(event) => changeDate(event.target.value)}
                  />
                </div>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => shiftDate(1)}
                  disabled={!canGoNext}
                  aria-label="Próximo dia"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                {selectedDate !== today ? (
                  <Button variant="ghost" size="sm" onClick={() => changeDate(today)}>
                    Hoje
                  </Button>
                ) : null}
              </div>
            </div>

            <div className={cn('mt-4 rounded-2xl border p-4', STATUS_BADGE[status.tone])}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider opacity-70">
                    Consumido
                  </div>
                  <div className="mt-0.5 text-2xl font-semibold tracking-tight">
                    {formatNumber(totals.calories)}
                    <span className="ml-1 text-sm font-normal opacity-70">kcal</span>
                  </div>
                </div>
                <div className="text-right text-xs leading-relaxed opacity-80">
                  <div>Mínimo {formatNumber(plan.minimum)} kcal</div>
                  <div>Ideal {formatNumber(plan.ideal)} kcal</div>
                </div>
              </div>
              <ProgressBar
                className="mt-3"
                value={totals.calories}
                max={plan.ideal}
                tone={statusBarTone}
              />
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="rounded-full bg-black/20 px-2 py-0.5 text-[11px] font-semibold">
                  {status.label}
                </span>
                <span className="opacity-90">{status.message}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-black/10 pt-2.5 text-[11px] opacity-85">
                <span>
                  Falta para o mínimo:{' '}
                  <strong>{formatNumber(balance.remainingToMinimum)} kcal</strong>
                </span>
                <span>
                  Falta para o ideal:{' '}
                  <strong>{formatNumber(balance.remainingToIdeal)} kcal</strong>
                </span>
                {balance.surplus > 0 ? (
                  <span>
                    Superávit: <strong>{formatNumber(balance.surplus)} kcal</strong>
                  </span>
                ) : null}
              </div>
            </div>

            <div
              ref={foodFormRef}
              className="mt-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {editingFood ? `Editar: ${editingFood.name}` : 'Adicionar alimento'}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    {editingFood
                      ? 'Altere os campos e salve para recalcular na hora.'
                      : `O item entra no dia ${formatShortDate(selectedDate)}.`}
                  </p>
                </div>
                {editingFood ? (
                  <Button variant="ghost" size="sm" onClick={() => resetFoodForm()}>
                    <X className="h-3.5 w-3.5" />
                    Cancelar edição
                  </Button>
                ) : null}
              </div>

              <form onSubmit={handleFoodSubmit} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="Alimento" htmlFor="food-name" className="col-span-2">
                  <Input
                    id="food-name"
                    value={foodForm.name}
                    onChange={updateFoodField('name')}
                    placeholder="Ex.: Frango grelhado"
                    required
                  />
                </Field>
                <Field label="Refeição" htmlFor="food-meal">
                  <Select id="food-meal" value={foodForm.meal} onChange={updateFoodField('meal')}>
                    {mealOptions.map((meal) => (
                      <option key={meal} value={meal}>
                        {meal}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Horário" htmlFor="food-time">
                  <Input
                    id="food-time"
                    type="time"
                    value={foodForm.time}
                    onChange={updateFoodField('time')}
                  />
                </Field>
                <Field label="Quantidade" htmlFor="food-quantity">
                  <Input
                    id="food-quantity"
                    value={foodForm.quantity}
                    onChange={updateFoodField('quantity')}
                    placeholder="Ex.: 150 g"
                  />
                </Field>
                <Field label="Calorias (kcal)" htmlFor="food-calories">
                  <Input
                    id="food-calories"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={foodForm.calories}
                    onChange={updateFoodField('calories')}
                  />
                </Field>
                <Field label="Proteína (g)" htmlFor="food-protein">
                  <Input
                    id="food-protein"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    placeholder="0"
                    value={foodForm.protein}
                    onChange={updateFoodField('protein')}
                  />
                </Field>
                <Field label="Carboidratos (g)" htmlFor="food-carbs">
                  <Input
                    id="food-carbs"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    placeholder="0"
                    value={foodForm.carbs}
                    onChange={updateFoodField('carbs')}
                  />
                </Field>
                <Field label="Gordura (g)" htmlFor="food-fat">
                  <Input
                    id="food-fat"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    placeholder="0"
                    value={foodForm.fat}
                    onChange={updateFoodField('fat')}
                  />
                </Field>
                <p className="col-span-1 flex items-end pb-2 text-[11px] leading-snug text-zinc-500 sm:col-span-3">
                  Se deixar as calorias em branco, calculamos por 4×P + 4×C + 9×G. Editar ou remover
                  atualiza o gráfico imediatamente.
                </p>

                <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-4">
                  <Button type="submit" disabled={isSavingFood} className="flex-1 sm:flex-none sm:px-6">
                    {editingFood ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {isSavingFood
                      ? 'Salvando...'
                      : editingFood
                        ? 'Salvar alterações'
                        : 'Adicionar alimento'}
                  </Button>
                  {editingFood ? (
                    <Button variant="secondary" onClick={() => resetFoodForm()}>
                      Cancelar
                    </Button>
                  ) : null}
                </div>

                {foodError ? (
                  <p className="col-span-2 rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-300 sm:col-span-4">
                    {foodError}
                  </p>
                ) : null}
              </form>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-white">
                  Itens de {formatShortDate(selectedDate)}
                </h3>
                <span className="text-[11px] text-zinc-500">{dayFoods.length} item(ns)</span>
              </div>

              {groupedFoods.size ? (
                <div className="space-y-4">
                  {Array.from(groupedFoods.entries()).map(([meal, items]) => {
                    const mealCalories = items.reduce((total, item) => total + item.calories, 0)
                    return (
                      <div key={meal} className="overflow-hidden rounded-2xl border border-white/[0.06]">
                        <div className="flex items-center justify-between gap-3 border-b border-white/[0.05] bg-white/[0.025] px-3.5 py-2.5">
                          <span className="text-xs font-semibold text-zinc-200">{meal}</span>
                          <span className="text-[11px] font-medium text-zinc-400">
                            {formatNumber(mealCalories)} kcal
                          </span>
                        </div>
                        <div className="divide-y divide-white/[0.04]">
                          {items.map((food) => (
                            <div
                              key={food.id}
                              className={cn(
                                'flex items-start gap-2 px-3.5 py-2.5 transition sm:gap-3',
                                editingFood?.id === food.id ? 'bg-lime-400/[0.05]' : 'hover:bg-white/[0.02]',
                              )}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="text-sm font-medium text-zinc-100">{food.name}</span>
                                  {food.quantity ? (
                                    <span className="text-[11px] text-zinc-500">{food.quantity}</span>
                                  ) : null}
                                  {food.time ? (
                                    <span className="text-[11px] text-zinc-600">{food.time}</span>
                                  ) : null}
                                </div>
                                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-500">
                                  <span>
                                    P <span className="text-sky-300">{formatNumber(food.protein, 1)}g</span>
                                  </span>
                                  <span>
                                    C <span className="text-amber-300">{formatNumber(food.carbs, 1)}g</span>
                                  </span>
                                  <span>
                                    G <span className="text-violet-300">{formatNumber(food.fat, 1)}g</span>
                                  </span>
                                </div>
                              </div>
                              <div className="shrink-0 pt-0.5 text-right text-sm font-semibold text-zinc-100">
                                {formatNumber(food.calories)}
                                <span className="ml-0.5 text-[10px] font-normal text-zinc-500">kcal</span>
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleEditFood(food)}
                                  aria-label={`Editar ${food.name}`}
                                  className="focus-ring rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-100"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFood(food)}
                                  aria-label={`Remover ${food.name}`}
                                  className="focus-ring rounded-lg p-1.5 text-zinc-500 transition hover:bg-red-500/10 hover:text-red-300"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={<Utensils className="h-6 w-6" />}
                  title="Nenhum alimento registrado neste dia"
                  description="Use o formulário acima ou importe o resumo do Gemini para preencher o diário."
                />
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">Macros do dia</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {selectedDate === today ? 'Hoje' : formatShortDate(selectedDate)} · consumido vs. meta
                </p>
              </div>
              <span className={cn('chip', STATUS_BADGE[status.tone])}>{status.label}</span>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Calorias</span>
                  <span className="text-zinc-300">
                    <span className="font-semibold text-white">{formatNumber(totals.calories)}</span>
                    <span className="text-zinc-500"> / {formatNumber(plan.ideal)} kcal</span>
                  </span>
                </div>
                <ProgressBar value={totals.calories} max={plan.ideal} tone={statusBarTone} />
                <div className="mt-1.5 flex justify-between text-[10px] text-zinc-500">
                  <span>Mín. {formatNumber(plan.minimum)}</span>
                  <span>
                    {balance.surplus > 0
                      ? `Superávit de ${formatNumber(balance.surplus)} kcal`
                      : `Faltam ${formatNumber(balance.remainingToIdeal)} kcal p/ ideal`}
                  </span>
                </div>
              </div>
              <MacroProgress
                label="Proteína"
                consumed={totals.protein}
                target={plan.protein}
                unit="g"
                tone="sky"
              />
              <MacroProgress
                label="Carboidratos"
                consumed={totals.carbs}
                target={plan.carbs}
                unit="g"
                tone="amber"
              />
              <MacroProgress
                label="Gorduras"
                consumed={totals.fat}
                target={plan.fat}
                unit="g"
                tone="violet"
              />
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-[11px] leading-relaxed text-zinc-500">
              Sugestão diária: <span className="text-sky-300">{formatNumber(plan.protein)} g</span> de
              proteína, <span className="text-amber-300">{formatNumber(plan.carbs)} g</span> de
              carboidratos e <span className="text-violet-300">{formatNumber(plan.fat)} g</span> de
              gorduras para {formatNumber(plan.ideal)} kcal.
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-white">Perfil &amp; objetivo</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                TMB, gasto e metas são recalculados ao salvar. Alterações valem para todos os dias.
              </p>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Sexo" htmlFor="profile-sex">
                  <Select
                    id="profile-sex"
                    value={profileForm.sex}
                    onChange={(event) => updateProfile('sex', event.target.value as Sex)}
                  >
                    <option value="male">Masculino</option>
                    <option value="female">Feminino</option>
                  </Select>
                </Field>
                <Field label="Idade (anos)" htmlFor="profile-age">
                  <Input
                    id="profile-age"
                    type="number"
                    inputMode="numeric"
                    min="10"
                    max="110"
                    value={profileForm.age}
                    onChange={(event) => updateProfile('age', event.target.value)}
                  />
                </Field>
                <Field label="Peso (kg)" htmlFor="profile-weight">
                  <Input
                    id="profile-weight"
                    type="number"
                    inputMode="decimal"
                    min="30"
                    max="350"
                    step="0.1"
                    value={profileForm.weightKg}
                    onChange={(event) => updateProfile('weightKg', event.target.value)}
                  />
                </Field>
                <Field label="Altura (cm)" htmlFor="profile-height">
                  <Input
                    id="profile-height"
                    type="number"
                    inputMode="numeric"
                    min="100"
                    max="250"
                    step="1"
                    value={profileForm.heightCm}
                    onChange={(event) => updateProfile('heightCm', event.target.value)}
                  />
                </Field>
              </div>

              <Field label="Nível de atividade diária" htmlFor="profile-activity">
                <Select
                  id="profile-activity"
                  value={profileForm.activityLevel}
                  onChange={(event) =>
                    updateProfile('activityLevel', event.target.value as ActivityLevel)
                  }
                >
                  {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((level) => (
                    <option key={level} value={level}>
                      {ACTIVITY_LABELS[level]}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label="Objetivo"
                htmlFor="profile-goal"
                hint={GOAL_DESCRIPTIONS[profileForm.goal]}
              >
                <Select
                  id="profile-goal"
                  value={profileForm.goal}
                  onChange={(event) => updateProfile('goal', event.target.value as Goal)}
                >
                  {(Object.keys(GOAL_LABELS) as Goal[]).map((goal) => (
                    <option key={goal} value={goal}>
                      {GOAL_LABELS[goal]}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Piso mínimo (kcal)"
                  htmlFor="profile-min"
                  hint="Opcional. Vazio = automático (maior entre TMB e piso seguro)."
                >
                  <Input
                    id="profile-min"
                    type="number"
                    inputMode="numeric"
                    min="800"
                    max="6000"
                    placeholder="Automático"
                    value={profileForm.customMinCalories}
                    onChange={(event) => updateProfile('customMinCalories', event.target.value)}
                  />
                </Field>
                <Field
                  label="Proteína (g/kg)"
                  htmlFor="profile-protein"
                  hint="Opcional. Vazio = padrão do objetivo."
                >
                  <Input
                    id="profile-protein"
                    type="number"
                    inputMode="decimal"
                    min="0.5"
                    max="4"
                    step="0.1"
                    placeholder={`${plan.proteinPerKg}`}
                    value={profileForm.proteinPerKg}
                    onChange={(event) => updateProfile('proteinPerKg', event.target.value)}
                  />
                </Field>
              </div>

              <Button type="submit" className="w-full" disabled={actions.saveProfile.isPending}>
                <Save className="h-4 w-4" />
                {actions.saveProfile.isPending ? 'Salvando...' : 'Salvar perfil e recalcular'}
              </Button>
            </form>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-4 text-center">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">TMB</div>
                <div className="mt-0.5 text-sm font-semibold text-white">{formatNumber(plan.bmr)}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">TDEE</div>
                <div className="mt-0.5 text-sm font-semibold text-white">{formatNumber(plan.tdee)}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">Peso ref.</div>
                <div className="mt-0.5 text-sm font-semibold text-white">
                  {formatNumber(data.profile.weightKg, 1)} kg
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
