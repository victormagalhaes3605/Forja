import { useRef, useState, type ChangeEvent } from 'react'
import {
  AlertTriangle,
  Calculator,
  Cloud,
  Database,
  Download,
  FileJson,
  HardDrive,
  Info,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { useToast } from '../components/Toast'
import { Badge, Button, Card, Modal, PageHeader } from '../components/ui'
import { useDbActions } from '../hooks/useData'
import {
  createBackup,
  MAX_BACKUP_BYTES,
  parseBackup,
  serializeBackup,
  type ParsedBackup,
} from '../lib/backup'
import { GOAL_LABELS } from '../lib/constants'
import { todayISO } from '../lib/dates'
import { backendLabel } from '../lib/repository'
import { isSupabaseConfigured } from '../lib/supabase'
import { cn, formatNumber } from '../lib/utils'
import type { DataSnapshot } from '../types'

interface PendingBackup extends ParsedBackup {
  fileName: string
}

function formatExportedAt(value: string | null): string {
  if (!value) return 'data não informada'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString('pt-BR')
}

function CountBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="mt-0.5 text-lg font-semibold text-white">{formatNumber(value)}</div>
    </div>
  )
}

export function SettingsPage({ data }: { data: DataSnapshot }) {
  const actions = useDbActions()
  const { user, authRequired, signOut } = useAuth()
  const { addToast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingBackup, setPendingBackup] = useState<PendingBackup | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const provider = String(user?.app_metadata?.provider ?? 'email')
  const trainingSplit =
    typeof user?.user_metadata?.training_split === 'string'
      ? user.user_metadata.training_split
      : ''
  const providerLabel =
    provider === 'google'
      ? 'Google'
      : provider === 'email'
        ? 'E-mail e senha'
        : provider
  const restoreError = actions.restoreBackup.error
  const restoreErrorText = restoreError
    ? restoreError instanceof Error
      ? restoreError.message
      : 'Erro ao restaurar backup.'
    : null

  const handleExport = () => {
    const blob = new Blob([serializeBackup(createBackup(data))], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `forja-backup-${todayISO()}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    addToast('Backup JSON exportado.')
  }

  const openBackupPicker = () => {
    setImportError(null)
    actions.restoreBackup.reset()
    fileInputRef.current?.click()
  }

  const handleBackupFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImportError(null)
    actions.restoreBackup.reset()
    if (file.size > MAX_BACKUP_BYTES) {
      setImportError('O arquivo excede o limite de 5 MB.')
      return
    }
    try {
      const parsed = parseBackup(await file.text())
      setPendingBackup({ ...parsed, fileName: file.name })
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : 'Não foi possível ler o backup selecionado.',
      )
    }
  }

  const closeBackupPreview = () => {
    if (actions.restoreBackup.isPending) return
    setPendingBackup(null)
    actions.restoreBackup.reset()
  }

  const handleRestore = () => {
    if (!pendingBackup) return
    actions.restoreBackup.mutate(pendingBackup.snapshot, {
      onSuccess: () => setPendingBackup(null),
    })
  }

  const handleSeed = () => {
    const confirmed = window.confirm(
      'Isso substitui todos os dados atuais (treinos, séries, refeições, check-ins e perfil) pelos dados de exemplo dos últimos 30 dias. Deseja continuar?',
    )
    if (!confirmed) return
    actions.seed.mutate()
  }

  const handleClear = () => {
    const confirmed = window.confirm(
      'Remover todos os treinos, séries, refeições e check-ins? O perfil nutricional será mantido. Essa ação não pode ser desfeita.',
    )
    if (!confirmed) return
    actions.clear.mutate()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configurações"
        title="Dados & ajustes"
        subtitle="Gerencie a fonte de dados, carregue ou limpe os dados de exemplo e exporte ou restaure um backup completo."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {authRequired && user ? (
          <Card className="p-5 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-400/20 bg-lime-400/10 text-lime-300">
                  <UserRound className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-white">Conta</h2>
                  <p className="mt-0.5 break-all text-xs text-zinc-500">
                    <span className="text-zinc-300">{user.email}</span> · login via {providerLabel}
                  </p>
                  {trainingSplit ? (
                    <p className="mt-1 text-xs text-zinc-500">
                      Tipo de treino: <span className="text-lime-300">{trainingSplit}</span>
                    </p>
                  ) : null}
                </div>
              </div>
              <Button variant="secondary" onClick={() => void signOut()}>
                <LogOut className="h-4 w-4" />
                Sair da conta
              </Button>
            </div>
          </Card>
        ) : null}

        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                  isSupabaseConfigured
                    ? 'border-lime-400/20 bg-lime-400/10 text-lime-300'
                    : 'border-sky-400/20 bg-sky-400/10 text-sky-300',
                )}
              >
                {isSupabaseConfigured ? <Cloud className="h-5 w-5" /> : <HardDrive className="h-5 w-5" />}
              </span>
              <div>
                <h2 className="text-base font-semibold text-white">Fonte de dados</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Backend ativo: <span className="text-zinc-300">{backendLabel}</span>
                </p>
              </div>
            </div>
            <Badge
              className={
                isSupabaseConfigured
                  ? 'border-lime-400/25 bg-lime-400/10 text-lime-300'
                  : 'border-sky-400/25 bg-sky-400/10 text-sky-300'
              }
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isSupabaseConfigured ? 'bg-lime-400' : 'bg-sky-400',
                )}
              />
              {isSupabaseConfigured ? 'Supabase conectado' : 'Fallback local ativo'}
            </Badge>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-zinc-400">
            {isSupabaseConfigured
              ? 'Os dados são lidos e gravados nas tabelas workout_sessions, exercise_sets, nutrition_profiles, food_entries e daily_checkins do seu projeto Supabase, isolados por usuário via RLS.'
              : 'As variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não foram configuradas. O dashboard está salvando tudo no localStorage deste navegador, com seed automático no primeiro acesso.'}
          </p>

          {!isSupabaseConfigured ? (
            <div className="mt-3 rounded-xl border border-white/[0.06] bg-ink-950/60 p-3.5 font-mono text-[11px] leading-relaxed text-zinc-400">
              <div className="mb-1.5 font-sans text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                .env.local
              </div>
              VITE_SUPABASE_URL=https://seu-projeto.supabase.co
              <br />
              VITE_SUPABASE_ANON_KEY=sua-chave-anon
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <CountBox label="Sessões" value={data.sessions.length} />
            <CountBox label="Exercícios" value={data.sets.length} />
            <CountBox label="Alimentos" value={data.foods.length} />
            <CountBox label="Check-ins" value={data.checkins.length} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4 text-[11px] text-zinc-500">
            <Database className="h-3.5 w-3.5" />
            Perfil atual: {GOAL_LABELS[data.profile.goal]} · {formatNumber(data.profile.weightKg, 1)} kg ·{' '}
            {data.profile.heightCm} cm
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-amber-300">
              <RefreshCw className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Dados de exemplo</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                Seed realista dos últimos 30 dias: treinos em 5 dias por semana com progressão de
                carga, refeições variadas e check-ins corporais.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-xs leading-relaxed text-zinc-400">
            <p className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
              No modo local, o seed é aplicado automaticamente no primeiro acesso quando não há
              dados salvos.
            </p>
            <p className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
              “Recarregar exemplo” substitui os dados atuais. “Limpar” remove tudo e mantém o perfil
              nutricional.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleSeed} disabled={actions.seed.isPending || actions.clear.isPending}>
              <RefreshCw className={cn('h-4 w-4', actions.seed.isPending && 'animate-spin')} />
              {actions.seed.isPending ? 'Carregando exemplo...' : 'Recarregar dados de exemplo'}
            </Button>
            <Button variant="danger" onClick={handleClear} disabled={actions.clear.isPending || actions.seed.isPending}>
              <Trash2 className="h-4 w-4" />
              {actions.clear.isPending ? 'Limpando...' : 'Limpar todos os dados'}
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/10 text-sky-300">
              <Download className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Backup</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                Baixe ou restaure um JSON com todas as sessões, séries, alimentos, check-ins,
                perfil nutricional e plano de treino atuais.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Exportar backup JSON
            </Button>
            <Button
              variant="secondary"
              onClick={openBackupPicker}
              disabled={actions.restoreBackup.isPending || actions.seed.isPending || actions.clear.isPending}
            >
              <Upload className="h-4 w-4" />
              Importar backup
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Selecionar backup JSON"
              onChange={(event) => void handleBackupFile(event)}
            />
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">
            Exportação: forja-backup-{todayISO()}.json · limite de importação: 5 MB.
          </p>
          {importError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-500/10 p-3.5 text-xs leading-relaxed text-red-300"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{importError}</span>
            </div>
          ) : null}
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-[11px] leading-relaxed text-zinc-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-400" />
            O backup é validado antes de qualquer alteração. A restauração substitui os dados
            atuais da sua conta pelos dados do arquivo.
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-400/10 text-violet-300">
              <Calculator className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Como os cálculos funcionam</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Funções puras em <code className="text-zinc-400">src/lib/calculations.ts</code>, cobertas por testes Vitest.
              </p>
            </div>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-zinc-400">
            <li>
              <strong className="text-zinc-200">TMB:</strong> Mifflin-St Jeor — 10×peso + 6,25×altura −
              5×idade + 5 (homens) ou −161 (mulheres).
            </li>
            <li>
              <strong className="text-zinc-200">TDEE:</strong> TMB × multiplicador de atividade
              (1,2 a 1,9).
            </li>
            <li>
              <strong className="text-zinc-200">Ideal:</strong> TDEE ajustado pelo objetivo (cutting
              −20%, recomposição −10%, manutenção 0%, hipertrofia +10%).
            </li>
            <li>
              <strong className="text-zinc-200">Mínimo:</strong> piso personalizado, se informado; caso
              contrário, o maior valor entre TMB e piso seguro (1.500 kcal homens / 1.200 kcal
              mulheres).
            </li>
            <li>
              <strong className="text-zinc-200">Macros:</strong> proteína em g/kg pelo objetivo,
              gordura 25% das calorias e carboidratos no restante.
            </li>
            <li>
              <strong className="text-zinc-200">1RM:</strong> Epley — peso × (1 + reps/30). Volume =
              peso × reps × séries.
            </li>
          </ul>
        </Card>
      </div>

      {pendingBackup ? (
        <Modal
          open
          onClose={closeBackupPreview}
          title="Restaurar backup"
          subtitle={<span className="break-all">{pendingBackup.fileName}</span>}
          size="md"
          footer={
            <>
              <Button
                variant="secondary"
                onClick={closeBackupPreview}
                disabled={actions.restoreBackup.isPending}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={handleRestore}
                disabled={actions.restoreBackup.isPending}
              >
                {actions.restoreBackup.isPending ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {actions.restoreBackup.isPending ? 'Restaurando...' : 'Substituir e restaurar'}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-xs leading-relaxed text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="font-semibold text-amber-100">Esta ação substitui os dados atuais</p>
                <p className="mt-1 text-amber-200/80">
                  Treinos, séries, refeições, check-ins, perfil nutricional e plano de treino serão
                  trocados pelos dados do arquivo. Não é possível desfazer.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <CountBox label="Sessões" value={pendingBackup.summary.sessions} />
              <CountBox label="Exercícios" value={pendingBackup.summary.exercises} />
              <CountBox label="Refeições" value={pendingBackup.summary.foods} />
              <CountBox label="Check-ins" value={pendingBackup.summary.checkins} />
            </div>

            <div className="space-y-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs leading-relaxed text-zinc-400">
              <p className="flex items-start gap-2">
                <FileJson className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <span>
                  Exportado em: <span className="text-zinc-200">{formatExportedAt(pendingBackup.exportedAt)}</span>
                </span>
              </p>
              <p>
                Plano: <span className="text-zinc-200">{pendingBackup.snapshot.plan.name}</span> ·{' '}
                {pendingBackup.summary.planWorkouts} treino(s)
              </p>
              <p>
                Perfil: {GOAL_LABELS[pendingBackup.snapshot.profile.goal]} ·{' '}
                {formatNumber(pendingBackup.snapshot.profile.weightKg, 1)} kg ·{' '}
                {pendingBackup.snapshot.profile.heightCm} cm
              </p>
            </div>

            {restoreErrorText ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-500/10 p-3.5 text-xs leading-relaxed text-red-300"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{restoreErrorText}</span>
              </div>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
