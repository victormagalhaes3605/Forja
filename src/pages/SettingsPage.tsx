import {
  Calculator,
  Cloud,
  Database,
  Download,
  HardDrive,
  Info,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { useToast } from '../components/Toast'
import { Badge, Button, Card, PageHeader } from '../components/ui'
import { useDbActions } from '../hooks/useData'
import { GOAL_LABELS } from '../lib/constants'
import { todayISO } from '../lib/dates'
import { backendLabel } from '../lib/repository'
import { isSupabaseConfigured } from '../lib/supabase'
import { cn, formatNumber } from '../lib/utils'
import type { DataSnapshot } from '../types'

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

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      ...data,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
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
        subtitle="Gerencie a fonte de dados, carregue ou limpe os dados de exemplo e exporte um backup completo."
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
                Baixe um JSON com todas as sessões, séries, alimentos, check-ins e o perfil
                nutricional atual.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Exportar backup JSON
            </Button>
            <span className="text-[11px] text-zinc-500">Arquivo: forja-backup-{todayISO()}.json</span>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-[11px] leading-relaxed text-zinc-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-400" />
            No modo Supabase, o backup é um retrato do que está carregado no dashboard. Para
            restauração completa, use os recursos de backup do próprio Supabase.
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
    </div>
  )
}
