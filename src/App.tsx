import { useEffect, useState } from 'react'
import { AlertTriangle, Dumbbell, RefreshCw } from 'lucide-react'
import { useAuth } from './auth/AuthProvider'
import { AppShell, type TabId } from './components/AppShell'
import { Button, Card, Spinner } from './components/ui'
import { useDb } from './hooks/useData'
import { currentStreak } from './lib/analytics'
import { backendLabel } from './lib/repository'
import { CalendarPage } from './pages/CalendarPage'
import { GeminiPage } from './pages/GeminiPage'
import { LoadPage } from './pages/LoadPage'
import { LoginPage } from './pages/LoginPage'
import { NutritionPage } from './pages/NutritionPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { OverviewPage } from './pages/OverviewPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { SettingsPage } from './pages/SettingsPage'

const TAB_IDS: TabId[] = ['overview', 'calendar', 'load', 'nutrition', 'gemini', 'settings']

function tabFromHash(): TabId {
  if (typeof window === 'undefined') return 'overview'
  const hash = window.location.hash.replace(/^#\/?/, '')
  return (TAB_IDS as string[]).includes(hash) ? (hash as TabId) : 'overview'
}

function LoadingScreen({ label = 'Carregando seu treino e sua nutrição...' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-450 text-ink-950 shadow-glow">
        <Dumbbell className="h-7 w-7" strokeWidth={2.4} />
      </span>
      <div>
        <div className="text-xl font-bold tracking-[0.22em] text-white">FORJA</div>
        <div className="mt-1 text-xs text-zinc-500">{label}</div>
      </div>
      <Spinner />
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState<TabId>(() => tabFromHash())
  const { user, loading: authLoading, authRequired, recovery } = useAuth()
  const { data, isLoading, isError, error, refetch } = useDb()

  useEffect(() => {
    const onHashChange = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [tab])

  const navigate = (next: TabId) => {
    setTab(next)
    if (window.location.hash !== `#/${next}`) {
      window.history.replaceState(null, '', `#/${next}`)
    }
  }

  if (authRequired && authLoading) {
    return <LoadingScreen label="Verificando sua sessão..." />
  }

  if (authRequired && user && recovery) {
    return <ResetPasswordPage />
  }

  if (authRequired && !user) {
    return <LoginPage />
  }

  if (isLoading || (!data && !isError)) {
    return <LoadingScreen />
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <Card className="w-full max-w-lg p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-red-400/25 bg-red-500/10 text-red-300">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-lg font-semibold text-white">Não foi possível carregar os dados</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            {error instanceof Error ? error.message : 'Erro desconhecido ao carregar o dashboard.'}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            Se estiver usando Supabase, confira as variáveis de ambiente, se o schema SQL foi
            aplicado e se o seu usuário está autenticado. Sem Supabase, o dashboard usa o
            localStorage automaticamente.
          </p>
          <Button className="mt-5" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
            Tentar novamente
          </Button>
        </Card>
      </div>
    )
  }

  const onboardingDone = Boolean(user?.user_metadata?.onboarding_completed)
  const hasUserData =
    data.sessions.length > 0 || data.foods.length > 0 || data.checkins.length > 0
  if (authRequired && user && !onboardingDone && !hasUserData) {
    return <OnboardingPage />
  }

  return (
    <AppShell
      activeTab={tab}
      onNavigate={navigate}
      streak={currentStreak(data.sessions)}
      backend={backendLabel}
    >
      {tab === 'overview' ? <OverviewPage data={data} onNavigate={navigate} /> : null}
      {tab === 'calendar' ? <CalendarPage data={data} onNavigate={navigate} /> : null}
      {tab === 'load' ? <LoadPage data={data} /> : null}
      {tab === 'nutrition' ? <NutritionPage data={data} /> : null}
      {tab === 'gemini' ? <GeminiPage data={data} /> : null}
      {tab === 'settings' ? <SettingsPage data={data} /> : null}
    </AppShell>
  )
}
