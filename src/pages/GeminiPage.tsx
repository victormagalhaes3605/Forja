import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  Check,
  ClipboardList,
  Copy,
  Download,
  Dumbbell,
  FileJson,
  Flame,
  KeyRound,
  Plus,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Badge, Button, Modal, Textarea } from '../components/ui'
import { useToast } from '../components/Toast'
import { useAuth } from '../auth/AuthProvider'
import { useDbActions } from '../hooks/useData'
import { setVolume } from '../lib/calculations'
import { FALLBACK_MUSCLE_STYLE, MUSCLE_STYLES } from '../lib/constants'
import { formatLongDate, todayISO } from '../lib/dates'
import { askGemini, type GeminiChatMessage } from '../lib/gemini'
import {
  buildImportPreview,
  parseGeminiInput,
  type GeminiParseResult,
  type ImportPreview,
} from '../lib/geminiParser'
import { buildGeminiExample, buildGeminiPrompt } from '../lib/prompt'
import { isSupabaseConfigured } from '../lib/supabase'
import { cn, formatNumber } from '../lib/utils'
import type { DataSnapshot } from '../types'

const SUGGESTIONS = [
  {
    icon: Sparkles,
    label: 'Atualizar meu dia',
    hint: 'Treino, refeições, sono e passos',
    prompt: 'Quero atualizar meus dados de hoje. Pode fazer as perguntas.',
  },
  {
    icon: Dumbbell,
    label: 'Registrar treino',
    hint: 'Exercícios, cargas e repetições',
    prompt:
      'Quero registrar o treino de hoje. Pode me perguntar os exercícios, cargas, séries e repetições?',
  },
  {
    icon: Flame,
    label: 'Registrar refeições',
    hint: 'Almoço, jantar e lanches',
    prompt: 'Quero registrar minhas refeições de hoje. Pode me perguntar o que eu comi?',
  },
  {
    icon: ShieldCheck,
    label: 'Check-in do dia',
    hint: 'Peso, sono e passos',
    prompt: 'Quero fazer o check-in de hoje (peso, sono, passos e observações).',
  },
]

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="mt-0.5 text-base font-semibold text-white">{value}</div>
    </div>
  )
}

function PreviewDetails({
  parsed,
  preview,
}: {
  parsed: GeminiParseResult
  preview: ImportPreview
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <MiniStat label="Sessões novas" value={preview.newSessions} />
        <MiniStat label="Sessões mescladas" value={preview.mergedSessions} />
        <MiniStat label="Exercícios" value={preview.totalExercises} />
        <MiniStat label="Séries somadas" value={preview.totalSets} />
        <MiniStat label="Alimentos" value={preview.totalMeals} />
        <MiniStat label="Calorias" value={`${formatNumber(preview.totalCalories)} kcal`} />
      </div>

      {parsed.warnings.length ? (
        <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.07] px-3.5 py-3 text-xs text-amber-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            {parsed.warnings.length} aviso(s) do parser
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-amber-200/80">
            {parsed.warnings.map((warning, index) => (
              <li key={`${warning}-${index}`}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-lime-400/20 bg-lime-400/[0.06] px-3.5 py-2.5 text-xs text-lime-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          Todos os registros passaram na validação Zod sem avisos.
        </div>
      )}

      <div className="space-y-3">
        {parsed.payload.days.map((day, dayIndex) => {
          const dayPreview = preview.days[dayIndex]
          const style = MUSCLE_STYLES[day.muscleGroup] ?? FALLBACK_MUSCLE_STYLE
          return (
            <div
              key={`${day.date}-${dayIndex}`}
              className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] px-4 py-3">
                <div>
                  <div className="text-sm font-semibold capitalize text-white">
                    {formatLongDate(day.date)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500">{day.date}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {dayPreview?.exerciseCount ? (
                    <Badge className={cn(style.border, style.bg, style.text)}>
                      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
                      {day.muscleGroup}
                    </Badge>
                  ) : null}
                  {dayPreview?.exerciseCount ? (
                    <Badge
                      className={
                        dayPreview.existingSession
                          ? 'border-amber-400/25 bg-amber-400/10 text-amber-300'
                          : 'border-lime-400/25 bg-lime-400/10 text-lime-300'
                      }
                    >
                      {dayPreview.existingSession ? 'Mescla à sessão existente' : 'Novo treino'}
                    </Badge>
                  ) : null}
                  {dayPreview?.mealCount ? (
                    <Badge className="border-rose-400/20 bg-rose-400/[0.07] text-rose-200">
                      {dayPreview.mealCount} refeição(ões) · {formatNumber(dayPreview.calories)} kcal
                    </Badge>
                  ) : null}
                  {day.checkin ? (
                    <Badge className="border-sky-400/20 bg-sky-400/[0.07] text-sky-200">
                      Check-in
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div className="space-y-3 p-4">
                {day.exercises.length ? (
                  <div>
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Treino · {day.exercises.length} exercício(s)
                    </div>
                    <div className="overflow-hidden rounded-xl border border-white/[0.05]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-white/[0.02] text-[10px] uppercase tracking-wider text-zinc-500">
                          <tr>
                            <th className="px-3 py-2 font-medium">Exercício</th>
                            <th className="px-2 py-2 font-medium">Carga</th>
                            <th className="px-2 py-2 font-medium">Reps</th>
                            <th className="px-2 py-2 font-medium">Séries</th>
                            <th className="px-2 py-2 font-medium">RPE</th>
                            <th className="px-3 py-2 text-right font-medium">Volume</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.04]">
                          {day.exercises.map((exercise, index) => (
                            <tr key={`${exercise.exercise}-${index}`}>
                              <td className="px-3 py-2 font-medium text-zinc-200">
                                {exercise.exercise}
                              </td>
                              <td className="px-2 py-2 text-zinc-300">
                                {formatNumber(exercise.weight, exercise.weight % 1 ? 1 : 0)} kg
                              </td>
                              <td className="px-2 py-2 text-zinc-300">{exercise.reps}</td>
                              <td className="px-2 py-2 text-zinc-300">{exercise.sets}</td>
                              <td className="px-2 py-2 text-zinc-300">
                                {exercise.rpe != null ? formatNumber(exercise.rpe, 1) : '—'}
                              </td>
                              <td className="px-3 py-2 text-right text-zinc-300">
                                {formatNumber(
                                  setVolume(exercise.weight, exercise.reps, exercise.sets),
                                )}{' '}
                                kg
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {day.notes ? (
                      <p className="mt-1.5 text-[11px] text-zinc-500">
                        Observações: “{day.notes}”
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {day.meals.length ? (
                  <div>
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Refeições · {day.meals.length} item(ns)
                    </div>
                    <div className="divide-y divide-white/[0.04] overflow-hidden rounded-xl border border-white/[0.05]">
                      {day.meals.map((meal, index) => (
                        <div
                          key={`${meal.name}-${index}`}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-zinc-200">
                              {meal.name}
                              {meal.quantity ? (
                                <span className="ml-1.5 font-normal text-zinc-500">
                                  {meal.quantity}
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-zinc-500">
                              {meal.meal}
                              {meal.time ? ` · ${meal.time}` : ''} · P{' '}
                              {formatNumber(meal.protein, 1)}g · C {formatNumber(meal.carbs, 1)}g ·
                              G {formatNumber(meal.fat, 1)}g
                            </div>
                          </div>
                          <div className="shrink-0 font-semibold text-zinc-200">
                            {formatNumber(meal.calories)} kcal
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {day.checkin ? (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-xl border border-sky-400/15 bg-sky-400/[0.04] px-3 py-2.5 text-[11px] text-sky-200/90">
                    <span className="font-semibold text-sky-200">Check-in:</span>
                    {day.checkin.weightKg != null ? (
                      <span>Peso {formatNumber(day.checkin.weightKg, 1)} kg</span>
                    ) : null}
                    {day.checkin.sleepHours != null ? (
                      <span>Sono {formatNumber(day.checkin.sleepHours, 1)} h</span>
                    ) : null}
                    {day.checkin.steps != null ? (
                      <span>Passos {formatNumber(day.checkin.steps)}</span>
                    ) : null}
                    {day.checkin.notes ? <span>“{day.checkin.notes}”</span> : null}
                  </div>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function GeminiPage({ data }: { data: DataSnapshot }) {
  const actions = useDbActions()
  const { user } = useAuth()
  const { addToast } = useToast()
  const today = todayISO()

  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<GeminiParseResult | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)

  const [chatMessages, setChatMessages] = useState<GeminiChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const chatLockRef = useRef(false)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const awaitingReply =
    chatMessages.length > 0 && chatMessages[chatMessages.length - 1].role === 'user'

  const trainingSplit =
    typeof user?.user_metadata?.training_split === 'string'
      ? user.user_metadata.training_split
      : ''
  const prompt = useMemo(
    () =>
      buildGeminiPrompt(today, {
        profile: data.profile,
        trainingSplit,
        trainingPlan: data.plan,
      }),
    [today, data.profile, data.plan, trainingSplit],
  )
  const exampleJson = useMemo(() => JSON.stringify(buildGeminiExample(today), null, 2), [today])
  const preview = useMemo(
    () => (parsed ? buildImportPreview(parsed.payload, data) : null),
    [parsed, data],
  )

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chatMessages, chatBusy, chatError])

  useEffect(() => {
    const el = composerRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [chatInput])

  const env = import.meta.env as Record<string, string | undefined>
  const syncUrl =
    env.VITE_GEMINI_SYNC_URL ||
    (env.VITE_SUPABASE_URL
      ? `${env.VITE_SUPABASE_URL.replace(/\/$/, '')}/functions/v1/sync-gemini`
      : '')
  const endpointDisplay = syncUrl || 'Configure VITE_SUPABASE_URL ou VITE_GEMINI_SYNC_URL'
  const curlExample = `curl -X POST "${syncUrl || 'https://SEU-PROJETO.supabase.co/functions/v1/sync-gemini'}" \\
  -H "Authorization: Bearer $GEMINI_SYNC_TOKEN" \\
  -H "Content-Type: application/json" \\
  --data-binary @resumo-gemini.json`

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      addToast(`${label} copiado para a área de transferência.`)
    } catch {
      addToast('Não foi possível copiar automaticamente. Selecione o texto manualmente.', 'error')
    }
  }

  const handleAnalyze = () => {
    if (!text.trim()) {
      setParsed(null)
      setParseError('Cole o resumo ou JSON gerado pelo Gemini antes de analisar.')
      return
    }
    try {
      const result = parseGeminiInput(text)
      setParsed(result)
      setParseError(null)
      setManualOpen(false)
      setPreviewOpen(true)
    } catch (error) {
      setParsed(null)
      setParseError(
        error instanceof Error ? error.message : 'Não foi possível interpretar o conteúdo colado.',
      )
    }
  }

  const handleExample = () => {
    setText(exampleJson)
    setParsed(null)
    setParseError(null)
    addToast('Exemplo preenchido. Clique em “Analisar e pré-visualizar”.', 'info')
  }

  const applyReply = (reply: string): boolean => {
    if (!reply.includes('"days"')) return false
    try {
      const result = parseGeminiInput(reply)
      const cleaned = reply
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim()
      setText(cleaned)
      setParsed(result)
      setParseError(null)
      setPreviewOpen(true)
      return true
    } catch {
      return false
    }
  }

  const runChat = async (messages: GeminiChatMessage[]): Promise<string | null> => {
    if (chatLockRef.current) return null
    if (!isSupabaseConfigured) {
      setChatError('O assistente precisa do Supabase configurado e da Edge Function gemini publicada.')
      return null
    }
    chatLockRef.current = true
    setChatBusy(true)
    setChatError(null)
    try {
      const reply = await askGemini(messages, { system: prompt })
      const handled = applyReply(reply.text)
      const displayText = handled
        ? 'Relatório pronto! Revise a pré-visualização e confirme para atualizar seu dashboard.'
        : reply.text
      setChatMessages([...messages, { role: 'model', text: displayText }])
      return reply.text
    } catch (error) {
      setChatError(error instanceof Error ? error.message : 'Não foi possível falar com o Gemini.')
      return null
    } finally {
      chatLockRef.current = false
      setChatBusy(false)
    }
  }

  const launchChat = (value: string) => {
    const clean = value.trim()
    if (!clean || chatLockRef.current || chatBusy || awaitingReply) return
    const next: GeminiChatMessage[] = [...chatMessages, { role: 'user', text: clean }]
    setChatMessages(next)
    setChatInput('')
    setParsed(null)
    setParseError(null)
    setPreviewOpen(false)
    setText('')
    void runChat(next)
  }

  const retryChat = () => {
    if (chatLockRef.current || chatBusy || !awaitingReply) return
    void runChat(chatMessages)
  }

  const resetChat = () => {
    if (chatLockRef.current || chatBusy) return
    setChatMessages([])
    setChatInput('')
    setChatError(null)
    setParsed(null)
    setParseError(null)
    setPreviewOpen(false)
    setText('')
  }

  const dismissUpdate = () => {
    setPreviewOpen(false)
    setParsed(null)
    setParseError(null)
    setText('')
  }

  const handleSave = () => {
    if (!parsed) return
    actions.importGemini.mutate(parsed.payload, {
      onSuccess: () => {
        setText('')
        setParsed(null)
        setParseError(null)
        setPreviewOpen(false)
        setChatMessages([])
        setChatInput('')
        setChatError(null)
      },
    })
  }

  const handleDownloadExample = () => {
    const blob = new Blob([exampleJson], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `gemini-exemplo-${today}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    addToast('JSON de exemplo baixado.')
  }

  const handleComposerSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    launchChat(chatInput)
  }

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      launchChat(chatInput)
    }
  }

  const composerDisabled = chatBusy || awaitingReply || !isSupabaseConfigured
  const showPendingPreview = Boolean(parsed && preview && !previewOpen)
  const canReset = Boolean(chatMessages.length || parsed)

  const composer = (
    <form onSubmit={handleComposerSubmit} className="w-full">
      {showPendingPreview ? (
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="focus-ring mb-2 flex w-full items-center justify-between gap-2 rounded-2xl border border-lime-400/25 bg-lime-400/[0.08] px-4 py-2.5 text-left text-xs text-lime-200 transition hover:bg-lime-400/[0.12]"
        >
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-lime-300" />
            Pré-visualização pronta — revise antes de salvar
          </span>
          <span className="shrink-0 font-semibold text-lime-300">Revisar</span>
        </button>
      ) : null}
      <div
        className={cn(
          'flex items-end gap-2 rounded-[28px] border bg-ink-850/95 p-2 pl-3 shadow-panel backdrop-blur transition sm:pl-4',
          composerDisabled
            ? 'border-white/[0.06] opacity-85'
            : 'border-white/10 focus-within:border-lime-400/40 focus-within:shadow-glow',
        )}
      >
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          title="Colar JSON manualmente"
          aria-label="Colar JSON manualmente"
          className="focus-ring mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-white/[0.06] hover:text-lime-300"
        >
          <ClipboardList className="h-4 w-4" />
        </button>
        <label htmlFor="gemini-composer" className="sr-only">
          Mensagem para o Gemini
        </label>
        <textarea
          ref={composerRef}
          id="gemini-composer"
          rows={1}
          value={chatInput}
          onChange={(event) => setChatInput(event.target.value)}
          onKeyDown={handleComposerKeyDown}
          placeholder={
            awaitingReply
              ? chatBusy
                ? 'Aguardando resposta do Gemini...'
                : 'Resposta não chegou. Use Tentar novamente ou Nova conversa.'
              : 'Pergunte ou conte o que você fez hoje...'
          }
          disabled={composerDisabled}
          className="max-h-40 min-h-[28px] flex-1 resize-none bg-transparent py-2 text-sm leading-relaxed text-zinc-100 outline-none placeholder:text-zinc-600 disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={composerDisabled || !chatInput.trim()}
          aria-label="Enviar mensagem"
          className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-450 text-ink-950 transition hover:bg-lime-300 active:scale-95 disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-zinc-600"
        >
          {chatBusy ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-950/30 border-t-ink-950" />
          ) : (
            <ArrowUp className="h-4 w-4" strokeWidth={2.6} />
          )}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-2 text-[11px] text-zinc-600">
        <span>
          {awaitingReply && !chatBusy
            ? 'Última mensagem sem resposta. Use Tentar novamente ou Nova conversa.'
            : chatBusy
              ? 'Gemini está pensando...'
              : 'Enter envia · Shift+Enter quebra linha'}
        </span>
        <span className="hidden sm:inline">Nada é salvo sem sua confirmação</span>
      </div>
    </form>
  )

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-ink-950 text-zinc-100">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-[38%] h-[520px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime-400/[0.07] blur-[120px]" />
        <div className="absolute bottom-[-220px] left-[-120px] h-[420px] w-[420px] rounded-full bg-teal-400/[0.05] blur-[110px]" />
        <div className="absolute right-[-160px] top-[-160px] h-[380px] w-[380px] rounded-full bg-sky-400/[0.04] blur-[110px]" />
      </div>

      <header className="relative z-10 flex items-center justify-between gap-3 border-b border-white/[0.05] px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-lime-450 text-ink-950 shadow-glow">
            <Sparkles className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 leading-none">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              Gemini
              <span className="rounded-full border border-lime-400/20 bg-lime-400/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-lime-300">
                FORJA
              </span>
            </div>
            <div className="mt-1 truncate text-[10px] text-zinc-500">
              Seu assistente de treino e nutrição
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setManualOpen(true)}
            title="Colar JSON manualmente"
          >
            <ClipboardList className="h-4 w-4" />
            <span className="hidden sm:inline">Colar JSON</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={resetChat}
            disabled={chatBusy || !canReset}
            title="Nova conversa"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Nova conversa</span>
          </Button>
        </div>
      </header>

      {!chatMessages.length ? (
        <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8">
          <div className="w-full max-w-3xl text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-lime-400/20 bg-lime-400/10 text-lime-300 shadow-glow">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="mt-5 text-3xl font-medium tracking-tight text-white sm:text-5xl">
              Por onde{' '}
              <span className="bg-gradient-to-r from-lime-200 via-lime-300 to-teal-300 bg-clip-text text-transparent">
                começamos?
              </span>
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-500">
              Conte o treino, as refeições, o sono ou os passos de hoje. O Gemini monta o resumo e
              você revisa a pré-visualização antes de salvar.
            </p>

            <div className="mx-auto mt-7 max-w-2xl text-left">{composer}</div>

            {!isSupabaseConfigured ? (
              <div className="mx-auto mt-4 max-w-2xl rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] px-4 py-3 text-left text-xs leading-relaxed text-amber-200">
                O chat usa a Edge Function <code className="text-amber-100">gemini</code>. Configure o
                Supabase, publique a função e defina o secret{' '}
                <code className="text-amber-100">GEMINI_API_KEY</code> para habilitar. O botão de
                colar JSON manual continua funcionando.
              </div>
            ) : (
              <>
                <div className="mx-auto mt-5 flex max-w-2xl flex-wrap items-center justify-center gap-2 text-[11px] text-zinc-500">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-1">
                    <ShieldCheck className="h-3 w-3 text-lime-400" />
                    Perfil e plano {data.plan.split} carregados
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-1">
                    <Check className="h-3 w-3 text-lime-400" />
                    Pré-visualização antes de salvar
                  </span>
                </div>

                <div className="mx-auto mt-5 grid max-w-2xl gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((suggestion) => {
                    const Icon = suggestion.icon
                    return (
                      <button
                        key={suggestion.label}
                        type="button"
                        onClick={() => launchChat(suggestion.prompt)}
                        disabled={composerDisabled}
                        className="focus-ring group flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-left transition hover:border-lime-400/25 hover:bg-lime-400/[0.05] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.03] text-zinc-400 transition group-hover:border-lime-400/20 group-hover:text-lime-300">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-zinc-200">
                            {suggestion.label}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-zinc-500">
                            {suggestion.hint}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="relative z-10 min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
              {chatMessages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={cn(
                    'flex gap-3',
                    message.role === 'user' ? 'justify-end' : 'justify-start',
                  )}
                >
                  {message.role === 'model' ? (
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-lime-400/20 bg-lime-400/10 text-lime-300">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                  <div
                    className={cn(
                      'max-w-[85%] whitespace-pre-wrap text-sm leading-relaxed',
                      message.role === 'user'
                        ? 'rounded-3xl rounded-br-lg border border-lime-400/15 bg-lime-400/10 px-4 py-2.5 text-lime-50'
                        : 'pt-0.5 text-zinc-200',
                    )}
                  >
                    {message.role === 'model' ? (
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Gemini
                      </div>
                    ) : null}
                    {message.text}
                  </div>
                </div>
              ))}

              {chatBusy ? (
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-lime-400/20 bg-lime-400/10 text-lime-300">
                    <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                  </span>
                  <div className="pt-1">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Gemini
                    </div>
                    <div className="flex items-center gap-1.5 py-1 text-xs text-zinc-500">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-lime-400/80" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-lime-400/60 [animation-delay:150ms]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-lime-400/40 [animation-delay:300ms]" />
                      <span className="ml-1">Gemini está pensando...</span>
                    </div>
                  </div>
                </div>
              ) : null}

              {chatError ? (
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-400/20 bg-red-500/10 text-red-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-300">
                    <div className="font-semibold text-red-200">Erro no assistente</div>
                    <div className="mt-0.5 opacity-90">{chatError}</div>
                    {/Edge Function|GEMINI_API_KEY|Supabase|secret/i.test(chatError) ? (
                      <div className="mt-1.5 text-red-300/70">
                        Confira se a Edge Function <code>gemini</code> foi publicada e se o secret{' '}
                        <code>GEMINI_API_KEY</code> está definido.
                      </div>
                    ) : null}
                    {awaitingReply && !chatBusy ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={retryChat}>
                          <RotateCcw className="h-3.5 w-3.5" />
                          Tentar novamente
                        </Button>
                        <Button size="sm" variant="ghost" onClick={resetChat}>
                          Nova conversa
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div ref={chatEndRef} />
            </div>
          </div>

          <footer className="relative z-10 border-t border-white/[0.05] bg-ink-950/70 px-4 py-3 backdrop-blur-xl sm:px-6">
            <div className="mx-auto w-full max-w-3xl">{composer}</div>
          </footer>
        </>
      )}

      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        size="lg"
        title="Colar JSON manualmente"
        subtitle="Aceita JSON puro, bloco ```json ou texto com JSON no meio. Chaves em português também são normalizadas."
        footer={
          <>
            <Button variant="secondary" onClick={() => setManualOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAnalyze}>
              <Sparkles className="h-4 w-4" />
              Analisar e pré-visualizar
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="gemini-input" className="sr-only">
              Resumo ou JSON gerado pelo Gemini
            </label>
            <Textarea
              id="gemini-input"
              rows={10}
              value={text}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
              placeholder={`Cole aqui o JSON do Gemini. Exemplo:\n{\n  "version": 1,\n  "days": [\n    {\n      "date": "${today}",\n      "muscleGroup": "Peito & Tríceps",\n      "exercises": [{ "exercise": "Supino Reto", "weight": 80, "reps": 8, "sets": 4, "rpe": 8.5 }],\n      "meals": [{ "name": "Frango grelhado", "meal": "Almoço", "calories": 300, "protein": 55, "carbs": 0, "fat": 7 }]\n    }\n  ]\n}`}
              className="min-h-[220px] font-mono text-xs leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={handleExample}>
              <FileJson className="h-3.5 w-3.5" />
              Colar exemplo
            </Button>
            <Button variant="ghost" size="sm" onClick={() => copy(exampleJson, 'JSON de exemplo')}>
              <Copy className="h-3.5 w-3.5" />
              Copiar exemplo
            </Button>
          </div>

          {parseError ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-semibold">Não foi possível interpretar</div>
                <div className="mt-0.5 opacity-90">{parseError}</div>
                <div className="mt-1.5 text-red-300/70">
                  Dica: copie o prompt modelo abaixo e peça ao Gemini para responder somente com JSON
                  válido.
                </div>
              </div>
            </div>
          ) : null}

          <details className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs text-zinc-400">
            <summary className="cursor-pointer select-none font-medium text-zinc-200">
              Prompt modelo (alternativa manual)
            </summary>
            <p className="mt-2 leading-relaxed text-zinc-500">
              Copie o prompt e use em outra conversa do Gemini; depois cole a resposta aqui. O prompt
              já inclui seu perfil, tipo de treino e plano.
            </p>
            <pre className="mt-3 max-h-[260px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/[0.06] bg-ink-950/70 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
              {prompt}
            </pre>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copy(prompt, 'Prompt modelo')}
              >
                <Copy className="h-3.5 w-3.5" />
                Copiar prompt
              </Button>
              <Button variant="ghost" size="sm" onClick={handleDownloadExample}>
                <Download className="h-3.5 w-3.5" />
                Baixar JSON de exemplo
              </Button>
            </div>
          </details>

          <details className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs text-zinc-400">
            <summary className="cursor-pointer select-none font-medium text-zinc-200">
              API / Webhook (opcional)
            </summary>
            <div className="mt-3 space-y-3">
              <div>
                <div className="label">Endpoint</div>
                <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-ink-950/70 px-3 py-2.5">
                  <code className="min-w-0 flex-1 break-all font-mono text-[11px] text-zinc-300">
                    {endpointDisplay}
                  </code>
                  <button
                    type="button"
                    onClick={() => copy(syncUrl || endpointDisplay, 'Endpoint')}
                    className="focus-ring shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-100"
                    aria-label="Copiar endpoint"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 leading-relaxed text-zinc-400">
                <div className="flex items-center gap-2 font-semibold text-zinc-200">
                  <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                  Autenticação
                </div>
                <p className="mt-1.5">
                  Envie o header{' '}
                  <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[10px] text-zinc-200">
                    Authorization: Bearer &lt;GEMINI_SYNC_TOKEN&gt;
                  </code>
                  . O token fica somente nos secrets da Edge Function e nunca no frontend.
                </p>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="label mb-0">Exemplo com curl</span>
                  <button
                    type="button"
                    onClick={() => copy(curlExample, 'Comando curl')}
                    className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100"
                  >
                    <Copy className="h-3 w-3" /> Copiar
                  </button>
                </div>
                <pre className="overflow-auto whitespace-pre-wrap break-all rounded-xl border border-white/[0.06] bg-ink-950/70 p-3 font-mono text-[10.5px] leading-relaxed text-zinc-300">
                  {curlExample}
                </pre>
              </div>
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-zinc-500">
                <Server className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                O corpo é o mesmo JSON do importador (contrato versionado em{' '}
                <code>days[]</code>). A função valida o token, aplica o parser e grava em{' '}
                <code>workout_sessions</code>, <code>exercise_sets</code>,{' '}
                <code>food_entries</code> e <code>daily_checkins</code>.
              </p>
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-zinc-500">
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-400" />
                O passo a passo de deploy está no README.
              </p>
            </div>
          </details>
        </div>
      </Modal>

      {parsed && preview ? (
        <Modal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          size="xl"
          title="Pré-visualizar alterações"
          subtitle="Nada foi salvo ainda. Confira treinos, refeições e check-in antes de confirmar."
          footer={
            <>
              <span className="mr-auto hidden text-[11px] text-zinc-500 sm:inline">
                A confirmação grava treino, refeições e check-in no seu dashboard.
              </span>
              <Button
                variant="secondary"
                onClick={dismissUpdate}
                disabled={actions.importGemini.isPending}
              >
                Descartar
              </Button>
              <Button onClick={handleSave} disabled={actions.importGemini.isPending}>
                <Check className="h-4 w-4" />
                {actions.importGemini.isPending ? 'Salvando...' : 'Salvar no dashboard'}
              </Button>
            </>
          }
        >
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-lime-400/25 bg-lime-400/[0.06] px-4 py-3 text-xs leading-relaxed text-lime-100/90">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lime-300" />
            <div>
              <div className="font-semibold text-lime-200">
                {preview.newSessions + preview.mergedSessions} treino(s) · {preview.totalExercises}{' '}
                exercício(s) · {preview.totalMeals} alimento(s) ·{' '}
                {formatNumber(preview.totalCalories)} kcal
              </div>
              <div className="mt-0.5 text-lime-100/70">
                Revise os detalhes abaixo e clique em <strong>Salvar no dashboard</strong> para
                aplicar.
              </div>
            </div>
          </div>
          <PreviewDetails parsed={parsed} preview={preview} />
        </Modal>
      ) : null}
    </div>
  )
}
