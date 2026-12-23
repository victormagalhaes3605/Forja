import type { ReactNode } from 'react'
import {
  CalendarDays,
  Database,
  Dumbbell,
  Flame,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
  TrendingUp,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { cn } from '../lib/utils'

export type TabId = 'overview' | 'calendar' | 'load' | 'nutrition' | 'gemini' | 'settings'

export interface NavItem {
  id: TabId
  label: string
  shortLabel: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Visão geral', shortLabel: 'Início', icon: LayoutDashboard },
  { id: 'calendar', label: 'Frequência', shortLabel: 'Treinos', icon: CalendarDays },
  { id: 'load', label: 'Progressão de carga', shortLabel: 'Cargas', icon: TrendingUp },
  { id: 'nutrition', label: 'Nutrição diária', shortLabel: 'Nutri', icon: Flame },
  { id: 'gemini', label: 'Atualizar via Gemini', shortLabel: 'Gemini', icon: Sparkles },
  { id: 'settings', label: 'Dados & ajustes', shortLabel: 'Ajustes', icon: Settings },
]

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-lime-450 text-ink-950 shadow-glow">
        <Dumbbell className="h-5 w-5" strokeWidth={2.4} />
      </span>
      <div className="leading-none">
        <div className="text-lg font-bold tracking-[0.18em] text-white">FORJA</div>
        {!compact ? (
          <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-zinc-500">
            Treino &amp; Nutrição
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function AppShell({
  activeTab,
  onNavigate,
  streak,
  backend,
  children,
}: {
  activeTab: TabId
  onNavigate: (tab: TabId) => void
  streak: number
  backend: string
  children: ReactNode
}) {
  const { user, authRequired, signOut } = useAuth()
  const fullBleed = activeTab === 'gemini'
  const email = user?.email ?? ''
  const metaName = (user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? '') as string
  const displayName = metaName || email.split('@')[0] || 'Conta'
  const initials =
    displayName
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U'

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/[0.06] bg-ink-900/70 backdrop-blur-xl lg:flex">
        <div className="px-6 pb-6 pt-7">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'focus-ring group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition',
                  active
                    ? 'border border-lime-400/20 bg-lime-400/10 font-medium text-lime-300'
                    : 'border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100',
                )}
              >
                <Icon
                  className={cn(
                    'h-[18px] w-[18px] shrink-0 transition',
                    active ? 'text-lime-300' : 'text-zinc-500 group-hover:text-zinc-300',
                  )}
                />
                <span className="truncate">{item.label}</span>
              </button>
            )
          })}
        </nav>
        <div className="space-y-3 p-4">
          {authRequired && user ? (
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-400/15 text-[11px] font-semibold text-lime-300">
                  {initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-zinc-100">{displayName}</div>
                  <div className="truncate text-[10px] text-zinc-500">{email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  aria-label="Sair da conta"
                  title="Sair da conta"
                  className="focus-ring shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs text-zinc-400">
                <Zap className="h-3.5 w-3.5 text-amber-400" />
                Sequência atual
              </span>
              <span className="text-sm font-semibold text-white">{streak} dias</span>
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-white/[0.05] pt-3 text-[11px] text-zinc-500">
              <Database className="h-3.5 w-3.5" />
              Fonte: <span className="text-zinc-300">{backend}</span>
            </div>
          </div>
          <p className="px-1 text-[10px] leading-relaxed text-zinc-600">
            Seus dados ficam no seu navegador ou no seu projeto Supabase.
          </p>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/[0.06] bg-ink-950/85 px-4 py-3 backdrop-blur-xl lg:hidden">
          <Logo compact />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('gemini')}
              className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-lime-400/25 bg-lime-400/10 px-3 py-2 text-xs font-medium text-lime-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Gemini
            </button>
            {authRequired && user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Sair da conta"
                title={`Sair (${email})`}
                className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-400 transition hover:border-red-400/30 hover:text-red-300"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </header>

        <main
          className={cn(
            'flex-1',
            fullBleed
              ? 'min-h-0'
              : 'px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-10 lg:pt-8',
          )}
        >
          <div
            className={cn(
              fullBleed
                ? 'h-[calc(100dvh-4rem-4rem)] w-full lg:h-[100dvh]'
                : 'mx-auto w-full max-w-[1400px]',
            )}
          >
            {children}
          </div>
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-white/[0.08] bg-ink-900/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-xl lg:hidden"
        aria-label="Navegação principal"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'focus-ring flex flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[10px] font-medium transition',
                active ? 'text-lime-300' : 'text-zinc-500 hover:text-zinc-300',
              )}
            >
              <Icon className="h-[19px] w-[19px]" />
              <span>{item.shortLabel}</span>
            </button>
          )
        })}
      </nav>

      <button
        type="button"
        onClick={() => onNavigate(activeTab === 'gemini' ? 'overview' : 'gemini')}
        aria-label={activeTab === 'gemini' ? 'Voltar ao início' : 'Abrir o Gemini'}
        title={activeTab === 'gemini' ? 'Voltar ao início' : 'Abrir o Gemini'}
        className={cn(
          'focus-ring fixed z-50 inline-flex items-center gap-2 rounded-full border border-lime-300/40 bg-lime-450 px-3.5 py-3 text-xs font-semibold text-ink-950 shadow-[0_14px_36px_-10px_rgba(183,240,74,0.75)] transition hover:-translate-y-0.5 hover:bg-lime-300 active:translate-y-0 active:scale-95',
          activeTab === 'gemini'
            ? 'bottom-[14rem] right-4 lg:bottom-44 lg:right-6'
            : 'bottom-20 right-4 lg:bottom-6 lg:right-6',
        )}
      >
        {activeTab === 'gemini' ? (
          <LayoutDashboard className="h-[18px] w-[18px]" strokeWidth={2.3} />
        ) : (
          <Sparkles className="h-[18px] w-[18px]" strokeWidth={2.3} />
        )}
        <span className="hidden sm:inline">{activeTab === 'gemini' ? 'Início' : 'Gemini'}</span>
      </button>
    </div>
  )
}
