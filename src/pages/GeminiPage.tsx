import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ClipboardList,
  Copy,
  Download,
  FileJson,
  KeyRound,
  MessageSquare,
  RotateCcw,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Textarea,
} from '../components/ui'
import { useToast } from '../components/Toast'
import { useAuth } from '../auth/AuthProvider'
import { useDbActions } from '../hooks/useData'
import { setVolume } from '../lib/calculations'
import {
  FALLBACK_MUSCLE_STYLE,
  MUSCLE_STYLES,
} from '../lib/constants'
import { formatLongDate, todayISO } from '../lib/dates'
import { askGemini, type GeminiChatMessage } from '../lib/gemini'
import {
  buildImportPreview,
  parseGeminiInput,
  type GeminiParseResult,
} from '../lib/geminiParser'
import { buildGeminiExample, buildGeminiPrompt } from '../lib/prompt'
import { isSupabaseConfigured } from '../lib/supabase'
import { cn, formatNumber } from '../lib/utils'
import type { DataSnapshot } from '../types'

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="mt-0.5 text-base font-semibold text-white">{value}</div>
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

  const [chatMessages, setChatMessages] = useState<GeminiChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const chatLockRef = useRef(false)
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
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [chatMessages, chatBusy])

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

  const handleClear = () => {
    setText('')
    setParsed(null)
    setParseError(null)
    setChatMessages([])
    setChatInput('')
    setChatError(null)
  }

  const applyReply = (reply: string) => {
    if (!reply.includes('"days"')) return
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
      addToast('Relatório gerado pelo Gemini. Confirme se posso atualizar o dashboard.')
    } catch {
      // resposta normal de perguntas; o JSON só aparece quando o Gemini terminar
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
      setChatMessages([...messages, { role: 'model', text: reply.text }])
      applyReply(reply.text)
      return reply.text
    } catch (error) {
      setChatError(error instanceof Error ? error.message : 'Não foi possível falar com o Gemini.')
      return null
    } finally {
      chatLockRef.current = false
      setChatBusy(false)
    }
  }

  const startChat = () => {
    if (chatLockRef.current || chatBusy || chatMessages.length) return
    const initial: GeminiChatMessage[] = [
      { role: 'user', text: 'Quero atualizar meus dados de hoje. Pode fazer as perguntas.' },
    ]
    setChatMessages(initial)
    setChatError(null)
    void runChat(initial)
  }

  const sendChat = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = chatInput.trim()
    if (!value || chatBusy || chatLockRef.current || awaitingReply) return
    const next: GeminiChatMessage[] = [...chatMessages, { role: 'user', text: value }]
    setChatMessages(next)
    setChatInput('')
    setParsed(null)
    setParseError(null)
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
    setText('')
  }

  const dismissUpdate = () => {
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Automação"
        title="Atualizar via Gemini"
        subtitle="Converse com o Gemini aqui mesmo — ele pergunta os dados do dia e monta o JSON — ou cole um resumo manualmente. Veja o diff antes de salvar."
        actions={
          <>
            <Button variant="secondary" onClick={() => copy(prompt, 'Prompt modelo')}>
              <Copy className="h-4 w-4" />
              Copiar prompt modelo
            </Button>
            <Button
              variant="ghost"
              onClick={handleClear}
              disabled={!text && !parsed && !parseError && !chatMessages.length}
            >
              <Trash2 className="h-4 w-4" />
              Limpar
            </Button>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-5">
        <div className="space-y-5 xl:col-span-3">
          <Card className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-400/20 bg-lime-400/10 text-lime-300">
                  <MessageSquare className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-white">1 · Converse com o Gemini</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                    O assistente já conhece seu perfil, tipo de treino e plano ABC. Responda às
                    perguntas e ele gera o relatório sozinho, perguntando se pode atualizar.
                  </p>
                </div>
              </div>
              <Badge
                className={
                  isSupabaseConfigured
                    ? 'border-lime-400/25 bg-lime-400/10 text-lime-300'
                    : 'border-white/10 bg-white/[0.04] text-zinc-400'
                }
              >
                {isSupabaseConfigured ? 'IA conectada' : 'Requer Supabase'}
              </Badge>
            </div>

            {!isSupabaseConfigured ? (
              <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.07] px-3.5 py-3 text-xs leading-relaxed text-amber-200">
                O chat usa a Edge Function <code className="text-amber-100">gemini</code>. Configure
                o Supabase, publique a função e defina o secret{' '}
                <code className="text-amber-100">GEMINI_API_KEY</code> para habilitar.
              </div>
            ) : null}

            {chatMessages.length ? (
              <div className="mt-4 max-h-[340px] space-y-3 overflow-y-auto pr-1">
                {chatMessages.map((message, index) => (
                  <div
                    key={`${message.role}-${index}`}
                    className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}
                  >
                    <div
                      className={cn(
                        'max-w-[88%] whitespace-pre-wrap rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed',
                        message.role === 'user'
                          ? 'border-lime-400/20 bg-lime-400/10 text-lime-100'
                          : 'border-white/[0.06] bg-white/[0.04] text-zinc-300',
                      )}
                    >
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        {message.role === 'user' ? 'Você' : 'Gemini'}
                      </div>
                      {message.text}
                    </div>
                  </div>
                ))}
                {chatBusy ? (
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-zinc-600 border-t-lime-300" />
                    Gemini está pensando...
                  </div>
                ) : null}
                <div ref={chatEndRef} />
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-4 text-xs leading-relaxed text-zinc-400">
                <p>
                  Clique em <strong className="text-zinc-200">Iniciar conversa</strong> e responda às
                  perguntas sobre treino, refeições, sono e passos de hoje. Quando você responder, o
                  Gemini monta o relatório e pergunta se pode atualizar o dashboard.
                </p>
                <Button
                  className="mt-3"
                  onClick={startChat}
                  disabled={chatBusy || !isSupabaseConfigured}
                >
                  <MessageSquare className="h-4 w-4" />
                  Iniciar conversa
                </Button>
              </div>
            )}

            {chatMessages.length ? (
              <form onSubmit={sendChat} className="mt-3 space-y-2">
                <label htmlFor="gemini-chat-input" className="sr-only">
                  Mensagem para o Gemini
                </label>
                <Textarea
                  id="gemini-chat-input"
                  rows={2}
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder={
                    awaitingReply
                      ? chatBusy
                        ? 'Aguardando resposta do Gemini...'
                        : 'Resposta não chegou. Use Tentar novamente ou Nova conversa.'
                      : 'Responda aqui (ex.: supino 80 kg, 4x8; almoço frango com arroz...)'
                  }
                  disabled={chatBusy || awaitingReply}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="submit"
                    disabled={chatBusy || awaitingReply || !chatInput.trim()}
                  >
                    <Send className="h-4 w-4" />
                    Enviar
                  </Button>
                  {awaitingReply && !chatBusy ? (
                    <Button type="button" variant="outline" onClick={retryChat}>
                      <RotateCcw className="h-4 w-4" />
                      Tentar novamente
                    </Button>
                  ) : null}
                  <Button type="button" variant="ghost" onClick={resetChat} disabled={chatBusy}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Nova conversa
                  </Button>
                </div>
              </form>
            ) : null}

            {parsed && preview ? (
              <div className="mt-3 rounded-xl border border-lime-400/25 bg-lime-400/[0.06] p-3.5 text-xs leading-relaxed">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lime-300" />
                  <div>
                    <div className="font-semibold text-lime-200">
                      Posso atualizar seu dashboard com esses dados?
                    </div>
                    <p className="mt-0.5 text-lime-100/80">
                      {preview.newSessions + preview.mergedSessions} treino(s) ·{' '}
                      {preview.totalExercises} exercício(s) · {preview.totalMeals} alimento(s) ·{' '}
                      {formatNumber(preview.totalCalories)} kcal. Confira a pré-visualização no passo
                      3 antes de confirmar.
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={actions.importGemini.isPending}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {actions.importGemini.isPending ? 'Atualizando...' : 'Sim, atualizar dashboard'}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={dismissUpdate}
                    disabled={actions.importGemini.isPending}
                  >
                    Não, quero ajustar
                  </Button>
                </div>
              </div>
            ) : null}

            {chatError ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-semibold">Erro no assistente</div>
                  <div className="mt-0.5 opacity-90">{chatError}</div>
                  {/Edge Function|GEMINI_API_KEY|Supabase|secret/i.test(chatError) ? (
                    <div className="mt-1.5 text-red-300/70">
                      Confira se a Edge Function <code>gemini</code> foi publicada e se o secret{' '}
                      <code>GEMINI_API_KEY</code> está definido.
                    </div>
                  ) : awaitingReply ? (
                    <div className="mt-1.5 text-red-300/70">
                      A mensagem não recebeu resposta. Use <strong>Tentar novamente</strong> ou
                      inicie uma nova conversa.
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-400/20 bg-lime-400/10 text-lime-300">
                  <ClipboardList className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-white">
                    2 · Cole o resumo ou JSON (manual)
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                    Aceita JSON puro, bloco <code className="text-zinc-400">```json</code> ou texto
                    com JSON no meio. Chaves em português (data, treino, exercícios, alimentos,
                    calorias...) também são normalizadas.
                  </p>
                </div>
              </div>
            </div>

            <label htmlFor="gemini-input" className="sr-only">
              Resumo ou JSON gerado pelo Gemini
            </label>
            <Textarea
              id="gemini-input"
              rows={13}
              value={text}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
              placeholder={`Cole aqui o JSON do Gemini. Exemplo:\n{\n  "version": 1,\n  "days": [\n    {\n      "date": "${today}",\n      "muscleGroup": "Peito & Tríceps",\n      "exercises": [{ "exercise": "Supino Reto", "weight": 80, "reps": 8, "sets": 4, "rpe": 8.5 }],\n      "meals": [{ "name": "Frango grelhado", "meal": "Almoço", "calories": 300, "protein": 55, "carbs": 0, "fat": 7 }]\n    }\n  ]\n}`}
              className="min-h-[260px] font-mono text-xs leading-relaxed"
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button onClick={handleAnalyze}>
                <Sparkles className="h-4 w-4" />
                Analisar e pré-visualizar
              </Button>
              <Button variant="secondary" onClick={handleExample}>
                <FileJson className="h-4 w-4" />
                Colar exemplo
              </Button>
              <Button variant="ghost" onClick={() => copy(exampleJson, 'JSON de exemplo')}>
                <Copy className="h-3.5 w-3.5" />
                Copiar exemplo
              </Button>
            </div>

            {parseError ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-semibold">Não foi possível interpretar</div>
                  <div className="mt-0.5 opacity-90">{parseError}</div>
                  <div className="mt-1.5 text-red-300/70">
                    Dica: use o prompt modelo ao lado e peça ao Gemini para responder somente com
                    JSON válido.
                  </div>
                </div>
              </div>
            ) : null}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/10 text-sky-300">
                  <Upload className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-white">
                    3 · Pré-visualize antes de salvar
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                    Confira o que será criado ou mesclado no banco. Treinos do mesmo dia e grupo
                    muscular são adicionados à sessão existente.
                  </p>
                </div>
              </div>
              {parsed ? <Badge className="border-lime-400/25 bg-lime-400/10 text-lime-300">JSON válido</Badge> : null}
            </div>

            {parsed && preview ? (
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
                                {dayPreview.existingSession
                                  ? 'Mescla à sessão existente'
                                  : 'Novo treino'}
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
                                          {formatNumber(setVolume(exercise.weight, exercise.reps, exercise.sets))} kg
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
                                        {meal.time ? ` · ${meal.time}` : ''} · P {formatNumber(meal.protein, 1)}g
                                        {' · '}C {formatNumber(meal.carbs, 1)}g · G {formatNumber(meal.fat, 1)}g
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

                <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                  <Button onClick={handleSave} disabled={actions.importGemini.isPending}>
                    <Check className="h-4 w-4" />
                    {actions.importGemini.isPending
                      ? 'Salvando no dashboard...'
                      : 'Salvar no dashboard'}
                  </Button>
                  <Button variant="secondary" onClick={() => setParsed(null)}>
                    Descartar pré-visualização
                  </Button>
                  <span className="text-[11px] text-zinc-500">
                    Nada foi salvo ainda. A confirmação grava treino, refeições e check-in.
                  </span>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={<FileJson className="h-6 w-6" />}
                title="Aguardando análise"
                description="Converse com o Gemini no passo 1 ou cole o resumo no passo 2 e clique em “Analisar e pré-visualizar”. O diff aparece aqui antes de qualquer gravação."
                action={
                  <Button variant="secondary" size="sm" onClick={handleExample}>
                    <Sparkles className="h-3.5 w-3.5" />
                    Testar com exemplo
                  </Button>
                }
              />
            )}
          </Card>
        </div>

        <div className="space-y-5 xl:col-span-2">
          <Card className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-400/10 text-violet-300">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-white">Prompt modelo</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                    Alternativa manual: copie o prompt e cole a resposta gerada pelo Gemini no passo
                    2. O prompt já inclui seu perfil e tipo de treino para não repetir perguntas.
                  </p>
                </div>
              </div>
            </div>

            <pre className="max-h-[380px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/[0.06] bg-ink-950/70 p-3.5 font-mono text-[11px] leading-relaxed text-zinc-300">
              {prompt}
            </pre>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => copy(prompt, 'Prompt modelo')}>
                <Copy className="h-3.5 w-3.5" />
                Copiar prompt
              </Button>
              <Button variant="ghost" size="sm" onClick={handleDownloadExample}>
                <Download className="h-3.5 w-3.5" />
                Baixar JSON de exemplo
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-amber-300">
                  <Server className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-white">API / Webhook (opcional)</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                    Estrutura pronta para automações: Edge Function <code className="text-zinc-400">sync-gemini</code>{' '}
                    autenticada por token.
                  </p>
                </div>
              </div>
              <Badge
                className={
                  isSupabaseConfigured
                    ? 'border-lime-400/25 bg-lime-400/10 text-lime-300'
                    : 'border-white/10 bg-white/[0.04] text-zinc-400'
                }
              >
                {isSupabaseConfigured ? 'Supabase ativo' : 'Modo local'}
              </Badge>
            </div>

            <div className="space-y-3 text-xs">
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
                <pre className="overflow-auto whitespace-pre-wrap break-all rounded-xl border border-white/[0.06] bg-ink-950/70 p-3.5 font-mono text-[10.5px] leading-relaxed text-zinc-300">
                  {curlExample}
                </pre>
              </div>

              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-zinc-500">
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-400" />
                O corpo é o mesmo JSON do importador (contrato versionado em <code>days[]</code>). A
                função valida o token, aplica o parser e grava em <code>workout_sessions</code>,{' '}
                <code>exercise_sets</code>, <code>food_entries</code> e <code>daily_checkins</code>.
                O passo a passo de deploy está no README.
              </p>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-white">Contrato JSON em resumo</h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
              <li>
                <code className="text-lime-300">days[]</code> — um item por dia; cada item tem{' '}
                <code className="text-zinc-300">date</code> (YYYY-MM-DD),{' '}
                <code className="text-zinc-300">muscleGroup</code>, <code className="text-zinc-300">notes</code>.
              </li>
              <li>
                <code className="text-lime-300">exercises[]</code> —{' '}
                <code className="text-zinc-300">exercise</code>, <code className="text-zinc-300">weight</code> (kg),{' '}
                <code className="text-zinc-300">reps</code>, <code className="text-zinc-300">sets</code>,{' '}
                <code className="text-zinc-300">rpe</code> (0–10 ou null).
              </li>
              <li>
                <code className="text-lime-300">meals[]</code> — <code className="text-zinc-300">name</code>,{' '}
                <code className="text-zinc-300">meal</code>, <code className="text-zinc-300">time</code>,{' '}
                <code className="text-zinc-300">quantity</code>, <code className="text-zinc-300">calories</code>,{' '}
                <code className="text-zinc-300">protein</code>, <code className="text-zinc-300">carbs</code>,{' '}
                <code className="text-zinc-300">fat</code>.
              </li>
              <li>
                <code className="text-lime-300">checkin</code> — opcional:{' '}
                <code className="text-zinc-300">weightKg</code>, <code className="text-zinc-300">sleepHours</code>,{' '}
                <code className="text-zinc-300">steps</code>, <code className="text-zinc-300">notes</code>.
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
