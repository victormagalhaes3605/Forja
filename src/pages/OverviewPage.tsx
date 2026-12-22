import { useMemo } from 'react'
import { format, parseISO } from 'date-fns'
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Flame,
  Moon,
  Plus,
  Scale,
  Sparkles,
  TrendingUp,
  Utensils,
} from 'lucide-react'
import type { TabId } from '../components/AppShell'
import { CalorieChart } from '../components/CalorieChart'
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, StatCard } from '../components/ui'
import {
  checkinForDate,
  currentStreak,
  foodsForDate,
  latestCheckin,
  monthStats,
  nutritionSeries,
  nutritionTotalsForDate,
  withSets,
} from '../lib/analytics'
import { calculateNutritionPlan } from '../lib/calculations'
import {
  ACTIVITY_LABELS,
  FALLBACK_MUSCLE_STYLE,
  GOAL_LABELS,
  MUSCLE_STYLES,
} from '../lib/constants'
import { formatLongDate, ptBR, todayISO } from '../lib/dates'
import { getCalorieStatus, STATUS_BADGE } from '../lib/status'
import { cn, formatKcal, formatKg, formatNumber } from '../lib/utils'
import type { DataSnapshot } from '../types'

function MacroRow({
  label,
  consumed,
  target,
  tone,
}: {
  label: string
  consumed: number
  target: number
  tone: 'sky' | 'amber' | 'violet'
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="text-zinc-400">{label}</span>
        <span className="text-zinc-300">
          <span className="font-semibold text-white">{formatNumber(consumed, 0)}</span>
          <span className="text-zinc-500"> / {formatNumber(target, 0)} g</span>
        </span>
      </div>
      <ProgressBar value={consumed} max={target} tone={tone} />
    </div>
  )
}

export function OverviewPage({
  data,
  onNavigate,
}: {
  data: DataSnapshot
  onNavigate: (tab: TabId) => void
}) {
  const today = todayISO()

  const sessionsWithSets = useMemo(
    () => withSets(data.sessions, data.sets),
    [data.sessions, data.sets],
  )
  const stats = useMemo(() => monthStats(sessionsWithSets, new Date()), [sessionsWithSets])
  const streak = useMemo(() => currentStreak(data.sessions), [data.sessions])
  const plan = useMemo(() => calculateNutritionPlan(data.profile), [data.profile])
  const totals = useMemo(() => nutritionTotalsForDate(data.foods, today), [data.foods, today])
  const status = getCalorieStatus(totals.calories, plan.minimum, plan.ideal)
  const series = useMemo(
    () => nutritionSeries(data.foods, 7, plan.minimum, plan.ideal),
    [data.foods, plan.minimum, plan.ideal],
  )
  const latest = latestCheckin(data.checkins)
  const todayCheckin = checkinForDate(data.checkins, today)
  const recentSessions = sessionsWithSets.slice(0, 5)
  const todayFoods = foodsForDate(data.foods, today)

  const dateLabel = formatLongDate(today)
  const dateLabelCap = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Painel"
        title="Visão geral"
        subtitle={`${dateLabelCap} · ${GOAL_LABELS[data.profile.goal]} · ${ACTIVITY_LABELS[data.profile.activityLevel]}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate('gemini')}>
              <Sparkles className="h-4 w-4 text-lime-300" />
              Atualizar via Gemini
            </Button>
            <Button onClick={() => onNavigate('load')}>
              <Plus className="h-4 w-4" />
              Registrar treino
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Treinos no mês"
          value={stats.sessions}
          hint={`${stats.trainingDays} dias ativos · ${formatKg(stats.volume)} de volume`}
          icon={<CalendarDays className="h-5 w-5" />}
          tone="lime"
        />
        <StatCard
          label="Sequência atual"
          value={`${streak} ${streak === 1 ? 'dia' : 'dias'}`}
          hint={
            streak > 0
              ? 'Dias consecutivos com treino concluído.'
              : 'Sem treinos consecutivos recentes. Bora treinar?'
          }
          icon={<Flame className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Consumo hoje"
          value={formatKcal(totals.calories)}
          hint={`Mínimo ${formatNumber(plan.minimum)} · Ideal ${formatNumber(plan.ideal)} kcal`}
          icon={<Utensils className="h-5 w-5" />}
          tone="rose"
        />
        <StatCard
          label="Peso atual"
          value={formatKg(latest?.weightKg ?? data.profile.weightKg)}
          hint={latest ? `Último check-in em ${format(parseISO(latest.date), 'dd/MM')}` : 'Peso informado no perfil'}
          icon={<Scale className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Calorias · últimos 7 dias</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Consumido x mínimo seguro x meta ideal
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('nutrition')}>
              Ver nutrição
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <CalorieChart data={series} height={250} compact showBalance={false} />
          <div
            className={cn(
              'mt-4 flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-3 text-xs',
              STATUS_BADGE[status.tone],
            )}
          >
            <span className="font-semibold">{status.label} hoje</span>
            <span className="opacity-80">{status.message}</span>
          </div>
        </Card>

        <Card className="flex flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Metas de hoje</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                {GOAL_LABELS[data.profile.goal]} · ajuste de {plan.adjustmentPct > 0 ? '+' : ''}
                {plan.adjustmentPct}%
              </p>
            </div>
            <Badge className={STATUS_BADGE[status.tone]}>{status.label}</Badge>
          </div>

          <div className="mt-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-3xl font-semibold tracking-tight text-white">
                  {formatNumber(totals.calories)}
                  <span className="ml-1 text-sm font-normal text-zinc-500">kcal</span>
                </div>
                <div className="mt-1 text-xs text-zinc-500">
                  Meta ideal: <span className="text-zinc-300">{formatNumber(plan.ideal)} kcal</span>
                </div>
              </div>
              <div className="text-right text-xs text-zinc-500">
                <div>Mínimo</div>
                <div className="font-medium text-amber-300">{formatNumber(plan.minimum)} kcal</div>
              </div>
            </div>
            <ProgressBar
              className="mt-3"
              value={totals.calories}
              max={plan.ideal}
              tone={status.tone === 'sky' ? 'sky' : status.tone === 'amber' ? 'amber' : 'lime'}
            />
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">{status.message}</p>
          </div>

          <div className="mt-5 space-y-4 border-t border-white/[0.06] pt-5">
            <MacroRow label="Proteína" consumed={totals.protein} target={plan.protein} tone="sky" />
            <MacroRow label="Carboidratos" consumed={totals.carbs} target={plan.carbs} tone="amber" />
            <MacroRow label="Gorduras" consumed={totals.fat} target={plan.fat} tone="violet" />
          </div>

          <div className="mt-auto pt-5">
            <Button className="w-full" variant="secondary" onClick={() => onNavigate('nutrition')}>
              <Plus className="h-4 w-4" />
              Registrar refeição
            </Button>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Últimos treinos</h2>
              <p className="mt-0.5 text-xs text-zinc-500">Sessões mais recentes e volume total</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('calendar')}>
              Calendário
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {recentSessions.length ? (
            <div className="divide-y divide-white/[0.04]">
              {recentSessions.map((session) => {
                const style = MUSCLE_STYLES[session.muscleGroup] ?? FALLBACK_MUSCLE_STYLE
                const date = parseISO(session.date)
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => onNavigate('calendar')}
                    className="focus-ring group flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-white/[0.03]"
                  >
                    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.03]">
                      <span className="text-sm font-semibold leading-none text-white">
                        {format(date, 'dd')}
                      </span>
                      <span className="mt-1 text-[9px] uppercase leading-none text-zinc-500">
                        {format(date, 'MMM', { locale: ptBR })}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', style.dot)} />
                        <span className="truncate text-sm font-medium text-zinc-100">
                          {session.muscleGroup}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-zinc-500">
                        {session.sets.length} exercício(s) · {session.sets.reduce((total, item) => total + item.sets, 0)} séries
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium text-zinc-200">
                        {formatNumber(session.volume)} kg
                      </div>
                      <div className="text-[10px] text-zinc-500">volume</div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-600 transition group-hover:text-zinc-300" />
                  </button>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={<TrendingUp className="h-6 w-6" />}
              title="Nenhum treino registrado ainda"
              description="Registre seu primeiro treino ou importe um resumo do Gemini para começar."
              action={
                <Button size="sm" onClick={() => onNavigate('load')}>
                  <Plus className="h-3.5 w-3.5" />
                  Registrar treino
                </Button>
              }
            />
          )}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">Refeições de hoje</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {todayFoods.length} item(ns) · {formatKcal(totals.calories)}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('nutrition')}>
                Abrir
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
            {todayFoods.length ? (
              <div className="space-y-1">
                {todayFoods.slice(0, 6).map((food) => (
                  <div
                    key={food.id}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-zinc-200">{food.name}</div>
                      <div className="truncate text-[11px] text-zinc-500">
                        {food.meal}
                        {food.time ? ` · ${food.time}` : ''}
                      </div>
                    </div>
                    <div className="shrink-0 text-xs font-medium text-zinc-300">
                      {formatNumber(food.calories)} kcal
                    </div>
                  </div>
                ))}
                {todayFoods.length > 6 ? (
                  <p className="px-2 pt-1 text-[11px] text-zinc-500">
                    + {todayFoods.length - 6} item(ns) no diário
                  </p>
                ) : null}
              </div>
            ) : (
              <EmptyState
                icon={<Utensils className="h-5 w-5" />}
                title="Nada registrado hoje"
                description="Adicione alimentos para ver o gráfico e o saldo do dia atualizarem na hora."
                action={
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('nutrition')}>
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar alimento
                  </Button>
                }
              />
            )}
          </Card>

          {todayCheckin ? (
            <Card className="p-5">
              <h2 className="text-base font-semibold text-white">Check-in de hoje</h2>
              <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Peso</div>
                  <div className="mt-1 text-sm font-semibold text-white">
                    {todayCheckin.weightKg != null ? `${formatNumber(todayCheckin.weightKg, 1)} kg` : '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
                    <Moon className="h-3 w-3" /> Sono
                  </div>
                  <div className="mt-1 text-sm font-semibold text-white">
                    {todayCheckin.sleepHours != null ? `${formatNumber(todayCheckin.sleepHours, 1)} h` : '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Passos</div>
                  <div className="mt-1 text-sm font-semibold text-white">
                    {todayCheckin.steps != null ? formatNumber(todayCheckin.steps) : '—'}
                  </div>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-5 py-4 text-xs leading-relaxed text-zinc-500">
        Dica: use a aba <span className="text-lime-300">Atualizar via Gemini</span> para colar o
        resumo do dia e importar treino + refeições de uma vez.
      </div>
    </div>
  )
}
