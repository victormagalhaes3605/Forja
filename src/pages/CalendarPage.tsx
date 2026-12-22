import { useMemo, useState } from 'react'
import { addMonths, format, startOfMonth, subMonths } from 'date-fns'
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  Moon,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react'
import type { TabId } from '../components/AppShell'
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  PageHeader,
  Select,
  StatCard,
} from '../components/ui'
import { useDbActions } from '../hooks/useData'
import {
  checkinForDate,
  currentStreak,
  monthStats,
  sessionsInMonth,
  sessionsOnDate,
  withSets,
  type SessionWithSets,
} from '../lib/analytics'
import { setVolume } from '../lib/calculations'
import {
  FALLBACK_MUSCLE_STYLE,
  MUSCLE_GROUPS,
  MUSCLE_STYLES,
} from '../lib/constants'
import {
  buildMonthGrid,
  formatLongDate,
  formatMonthYear,
  fromISODate,
  ptBR,
  toISODate,
  todayISO,
} from '../lib/dates'
import { cn, formatKg, formatNumber } from '../lib/utils'
import type { DataSnapshot } from '../types'

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function SessionDetail({
  session,
  onDelete,
  deleting,
}: {
  session: SessionWithSets
  onDelete: () => void
  deleting: boolean
}) {
  const style = MUSCLE_STYLES[session.muscleGroup] ?? FALLBACK_MUSCLE_STYLE
  const totalSets = session.sets.reduce((total, item) => total + item.sets, 0)

  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.05] px-4 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <span className={cn('h-2 w-2 rounded-full', style.dot)} />
            <span className="text-sm font-semibold text-white">{session.muscleGroup}</span>
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            {session.sets.length} exercício(s) · {totalSets} séries
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm font-semibold text-lime-300">{formatKg(session.volume)}</div>
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">volume total</div>
        </div>
      </div>

      {session.notes ? (
        <p className="border-b border-white/[0.05] px-4 py-2.5 text-xs leading-relaxed text-zinc-400">
          “{session.notes}”
        </p>
      ) : null}

      <div className="overflow-x-auto px-4 py-2">
        <table className="w-full min-w-[430px] text-left text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-zinc-500">
              <th className="py-2 pr-2 font-medium">Exercício</th>
              <th className="px-2 py-2 font-medium">Carga</th>
              <th className="px-2 py-2 font-medium">Reps</th>
              <th className="px-2 py-2 font-medium">Séries</th>
              <th className="px-2 py-2 font-medium">RPE</th>
              <th className="py-2 pl-2 text-right font-medium">Volume</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {session.sets.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 pr-2 font-medium text-zinc-200">{item.exercise}</td>
                <td className="px-2 py-2.5 text-zinc-300">{formatNumber(item.weight, item.weight % 1 ? 1 : 0)} kg</td>
                <td className="px-2 py-2.5 text-zinc-300">{item.reps}</td>
                <td className="px-2 py-2.5 text-zinc-300">{item.sets}</td>
                <td className="px-2 py-2.5 text-zinc-300">
                  {item.rpe != null ? formatNumber(item.rpe, 1) : '—'}
                </td>
                <td className="py-2.5 pl-2 text-right font-medium text-zinc-200">
                  {formatNumber(setVolume(item.weight, item.reps, item.sets))} kg
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-white/[0.05] px-4 py-3">
        <span className="text-[11px] text-zinc-500">Volume = peso × reps × séries</span>
        <Button variant="danger" size="sm" onClick={onDelete} disabled={deleting}>
          <Trash2 className="h-3.5 w-3.5" />
          {deleting ? 'Removendo...' : 'Remover sessão'}
        </Button>
      </div>
    </div>
  )
}

export function CalendarPage({
  data,
  onNavigate,
}: {
  data: DataSnapshot
  onNavigate?: (tab: TabId) => void
}) {
  const actions = useDbActions()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [filter, setFilter] = useState('all')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const sessionsWithSets = useMemo(() => withSets(data.sessions, data.sets), [data.sessions, data.sets])
  const groupOptions = useMemo(
    () => [...new Set([...MUSCLE_GROUPS, ...data.sessions.map((session) => session.muscleGroup)])],
    [data.sessions],
  )
  const filteredSessions = useMemo(
    () =>
      filter === 'all'
        ? sessionsWithSets
        : sessionsWithSets.filter((session) => session.muscleGroup === filter),
    [sessionsWithSets, filter],
  )
  const stats = useMemo(() => monthStats(filteredSessions, month), [filteredSessions, month])
  const streak = useMemo(
    () => currentStreak(filter === 'all' ? data.sessions : filteredSessions),
    [data.sessions, filteredSessions, filter],
  )

  const monthSessions = useMemo(
    () =>
      sessionsInMonth(filteredSessions, month).sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
      ),
    [filteredSessions, month],
  )
  const sessionsByDate = useMemo(() => {
    const map = new Map<string, SessionWithSets[]>()
    for (const session of monthSessions) {
      const list = map.get(session.date)
      if (list) list.push(session)
      else map.set(session.date, [session])
    }
    return map
  }, [monthSessions])
  const legendGroups = useMemo(
    () => [...new Set(monthSessions.map((session) => session.muscleGroup))],
    [monthSessions],
  )
  const grid = useMemo(() => buildMonthGrid(month), [month])

  const today = todayISO()
  const selectedSessions = selectedDate ? sessionsOnDate(sessionsWithSets, selectedDate) : []
  const selectedCheckin = selectedDate ? checkinForDate(data.checkins, selectedDate) : null

  const handleDelete = (session: SessionWithSets) => {
    const confirmed = window.confirm(
      `Remover a sessão de ${session.muscleGroup} de ${format(fromISODate(session.date), 'dd/MM/yyyy')}? Essa ação não pode ser desfeita.`,
    )
    if (!confirmed) return
    actions.deleteSession.mutate(session.id)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Frequência"
        title="Calendário de treinos"
        subtitle="Acompanhe os dias treinados, a sequência atual e abra cada dia para ver séries, cargas, RPE e volume."
        actions={
          <>
            <Select
              aria-label="Filtrar por grupo muscular ou ficha"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="w-[220px]"
            >
              <option value="all">Todos os grupos / fichas</option>
              {groupOptions.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </Select>
            {onNavigate ? (
              <Button variant="secondary" onClick={() => onNavigate('load')}>
                <Plus className="h-4 w-4" />
                Novo treino
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Treinos no mês"
          value={stats.sessions}
          hint={capitalize(formatMonthYear(month))}
          icon={<CalendarDays className="h-5 w-5" />}
          tone="lime"
        />
        <StatCard
          label="Dias treinados"
          value={stats.trainingDays}
          hint="Dias distintos com pelo menos um treino"
          icon={<BarChart3 className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="Volume no mês"
          value={formatKg(stats.volume)}
          hint="Soma de peso × reps × séries"
          icon={<Dumbbell className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label="Sequência atual"
          value={`${streak} ${streak === 1 ? 'dia' : 'dias'}`}
          hint={filter === 'all' ? 'Dias consecutivos com treino' : `Filtro: ${filter}`}
          icon={<Flame className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="p-4 sm:p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="icon"
                onClick={() => setMonth((current) => subMonths(current, 1))}
                aria-label="Mês anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <h2 className="min-w-[170px] text-center text-base font-semibold capitalize text-white">
                {formatMonthYear(month)}
              </h2>
              <Button
                variant="secondary"
                size="icon"
                onClick={() => setMonth((current) => addMonths(current, 1))}
                aria-label="Próximo mês"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMonth(startOfMonth(new Date()))}
            >
              Hoje
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {WEEKDAYS.map((day, index) => (
              <div
                key={`${day}-${index}`}
                className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
              >
                {day}
              </div>
            ))}
            {grid.map((date) => {
              const dateISO = toISODate(date)
              const inMonth = date.getMonth() === month.getMonth() && date.getFullYear() === month.getFullYear()
              const daySessions = sessionsByDate.get(dateISO) ?? []
              const isToday = dateISO === today
              const isSelected = dateISO === selectedDate
              const dayVolume = daySessions.reduce((total, item) => total + item.volume, 0)

              return (
                <button
                  key={dateISO}
                  type="button"
                  disabled={!inMonth}
                  onClick={() => setSelectedDate(dateISO)}
                  className={cn(
                    'focus-ring relative flex min-h-[74px] flex-col rounded-xl border p-1.5 text-left transition sm:min-h-[104px] sm:p-2.5',
                    inMonth
                      ? 'border-white/[0.05] bg-white/[0.015] hover:border-white/15 hover:bg-white/[0.04]'
                      : 'cursor-default border-transparent opacity-25',
                    isToday && 'border-lime-400/40 bg-lime-400/[0.04]',
                    isSelected && 'ring-2 ring-lime-400/60',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-lg text-xs font-semibold',
                      isToday ? 'bg-lime-450 text-ink-950' : 'text-zinc-300',
                    )}
                  >
                    {format(date, 'd')}
                  </span>
                  {daySessions.length > 0 ? (
                    <div className="mt-auto space-y-1">
                      <div className="flex flex-wrap items-center gap-1">
                        {daySessions.slice(0, 4).map((session) => {
                          const style = MUSCLE_STYLES[session.muscleGroup] ?? FALLBACK_MUSCLE_STYLE
                          return (
                            <span
                              key={session.id}
                              className={cn('h-2 w-2 rounded-full', style.dot)}
                              title={session.muscleGroup}
                            />
                          )
                        })}
                        {daySessions.length > 4 ? (
                          <span className="text-[9px] text-zinc-500">+{daySessions.length - 4}</span>
                        ) : null}
                      </div>
                      <div className="hidden truncate text-[10px] text-zinc-500 sm:block">
                        {formatNumber(dayVolume)} kg
                      </div>
                    </div>
                  ) : null}
                </button>
              )
            })}
          </div>

          {legendGroups.length ? (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.05] pt-4">
              {legendGroups.map((group) => {
                const style = MUSCLE_STYLES[group] ?? FALLBACK_MUSCLE_STYLE
                return (
                  <span key={group} className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <span className={cn('h-2 w-2 rounded-full', style.dot)} />
                    {group}
                  </span>
                )
              })}
            </div>
          ) : null}
        </Card>

        <Card className="flex flex-col p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Sessões do mês</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                {monthSessions.length} sessão(ões) · clique para abrir o dia
              </p>
            </div>
            <Badge>{monthSessions.length}</Badge>
          </div>

          {monthSessions.length ? (
            <div className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
              {monthSessions.map((session) => {
                const style = MUSCLE_STYLES[session.muscleGroup] ?? FALLBACK_MUSCLE_STYLE
                const date = fromISODate(session.date)
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => setSelectedDate(session.date)}
                    className="focus-ring flex w-full items-center gap-3 rounded-xl border border-transparent px-2 py-2.5 text-left transition hover:border-white/[0.06] hover:bg-white/[0.03]"
                  >
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.03]">
                      <span className="text-xs font-semibold leading-none text-white">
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
                      <div className="mt-0.5 text-[11px] text-zinc-500">
                        {session.sets.length} exercício(s) · {formatKg(session.volume)}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-600" />
                  </button>
                )
              })}
            </div>
          ) : (
            <EmptyState
              className="flex-1"
              icon={<CalendarDays className="h-6 w-6" />}
              title="Nenhum treino neste mês"
              description="Registre um treino ou importe pelo Gemini para preencher o calendário."
              action={
                onNavigate ? (
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('load')}>
                    <Plus className="h-3.5 w-3.5" />
                    Registrar treino
                  </Button>
                ) : undefined
              }
            />
          )}
        </Card>
      </div>

      <Drawer
        open={Boolean(selectedDate)}
        onClose={() => setSelectedDate(null)}
        title={selectedDate ? capitalize(formatLongDate(selectedDate)) : ''}
        subtitle={
          selectedSessions.length
            ? `${selectedSessions.length} sessão(ões) · ${formatKg(selectedSessions.reduce((total, item) => total + item.volume, 0))} de volume`
            : 'Nenhum treino registrado neste dia'
        }
      >
        {selectedCheckin ? (
          <div className="mb-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
                <Scale className="h-3 w-3" /> Peso
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {selectedCheckin.weightKg != null ? `${formatNumber(selectedCheckin.weightKg, 1)} kg` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
                <Moon className="h-3 w-3" /> Sono
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {selectedCheckin.sleepHours != null ? `${formatNumber(selectedCheckin.sleepHours, 1)} h` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500">
                <Footprints className="h-3 w-3" /> Passos
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {selectedCheckin.steps != null ? formatNumber(selectedCheckin.steps) : '—'}
              </div>
            </div>
          </div>
        ) : null}

        {selectedSessions.length ? (
          selectedSessions.map((session) => (
            <SessionDetail
              key={session.id}
              session={session}
              deleting={actions.deleteSession.isPending}
              onDelete={() => handleDelete(session)}
            />
          ))
        ) : (
          <EmptyState
            icon={<Dumbbell className="h-6 w-6" />}
            title="Dia de descanso"
            description="Nenhuma sessão registrada nesta data. Aproveite para recuperar ou registre um treino."
            action={
              onNavigate ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setSelectedDate(null)
                    onNavigate('load')
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Registrar treino
                </Button>
              ) : undefined
            }
          />
        )}
      </Drawer>
    </div>
  )
}
