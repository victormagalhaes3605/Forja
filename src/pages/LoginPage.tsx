import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Dumbbell,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { Button, Card, Field, Input } from '../components/ui'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type AuthMode = 'signin' | 'signup' | 'reset'
type BusyKind = 'email' | 'google' | null

function redirectUrl(): string {
  return `${window.location.origin}${window.location.pathname}`
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) return 'E-mail ou senha inválidos.'
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.'
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Este e-mail já está cadastrado. Faça login.'
  }
  if (lower.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 6 caracteres.'
  }
  if (lower.includes('for security purposes')) {
    return 'Muitas tentativas em pouco tempo. Aguarde alguns segundos e tente novamente.'
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Este provedor de login ainda não está habilitado no Supabase.'
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return 'Informe um e-mail válido.'
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Muitas solicitações. Aguarde um pouco e tente novamente.'
  }
  return message
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  )
}


function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime-450 text-ink-950 shadow-glow">
        <Dumbbell className="h-5 w-5" strokeWidth={2.4} />
      </span>
      <div className="leading-none">
        <div className="text-xl font-bold tracking-[0.18em] text-white">FORJA</div>
        <div className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.24em] text-zinc-500">
          Treino &amp; Nutrição
        </div>
      </div>
    </div>
  )
}

const FEATURES = [
  { icon: Sparkles, text: 'Importe treino e refeições do dia via Gemini' },
  { icon: ShieldCheck, text: 'Seus dados isolados por conta com RLS no Supabase' },
  { icon: CheckCircle2, text: 'Frequência, progressão de carga e metas nutricionais' },
]

export function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState<BusyKind>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    const url = new URL(window.location.href)
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''))
    const errorCode = url.searchParams.get('error') ?? hashParams.get('error')
    const errorDescription =
      url.searchParams.get('error_description') ?? hashParams.get('error_description')
    if (!errorCode && !errorDescription) return

    const message = decodeURIComponent((errorDescription || errorCode || '').replace(/\+/g, ' '))
    setError(translateAuthError(message))
    url.searchParams.delete('error')
    url.searchParams.delete('error_description')
    url.searchParams.delete('error_code')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [])

  const switchMode = (next: AuthMode) => {
    setMode(next)
    setError(null)
    setNotice(null)
    setPassword('')
    setConfirm('')
  }

  const handleEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) return
    setError(null)
    setNotice(null)

    const cleanEmail = email.trim()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Informe um e-mail válido.')
      return
    }

    if (mode === 'reset') {
      setBusy('email')
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: redirectUrl(),
      })
      setBusy(null)
      if (resetError) {
        setError(translateAuthError(resetError.message))
        return
      }
      setNotice(
        'Se existir uma conta com esse e-mail, enviamos um link para redefinir a senha. Verifique também o spam.',
      )
      return
    }

    if (password.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.')
      return
    }

    if (mode === 'signup' && password !== confirm) {
      setError('As senhas não coincidem.')
      return
    }

    setBusy('email')
    try {
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (signInError) {
          setError(translateAuthError(signInError.message))
          return
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: redirectUrl() },
        })
        if (signUpError) {
          setError(translateAuthError(signUpError.message))
          return
        }
        if (data.user && !data.session) {
          setNotice(
            'Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme para entrar.',
          )
          setPassword('')
          setConfirm('')
        }
      }
    } finally {
      setBusy(null)
    }
  }

  const handleOAuth = async (provider: 'google') => {
    if (!supabase) return
    setError(null)
    setNotice(null)
    setBusy(provider)
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectUrl(),
        queryParams: { prompt: 'select_account' },
      },
    })
    if (oauthError) {
      setBusy(null)
      setError(translateAuthError(oauthError.message))
    }
  }

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <Card className="w-full max-w-md p-6 text-center">
          <h1 className="text-lg font-semibold text-white">Supabase não configurado</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.local para habilitar
            o login.
          </p>
        </Card>
      </div>
    )
  }

  const isReset = mode === 'reset'
  const isSignUp = mode === 'signup'

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-lime-400/[0.07] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-52 right-[-120px] h-[420px] w-[420px] rounded-full bg-sky-400/[0.05] blur-3xl"
      />

      <div className="relative grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="hidden lg:block">
          <BrandMark />
          <h1 className="mt-10 max-w-md text-4xl font-semibold leading-tight tracking-tight text-white">
            Seu treino, sua nutrição,
            <span className="block text-lime-300">tudo em um só painel.</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-400">
            Entre para acompanhar a frequência na academia, a evolução de cargas e as metas diárias.
            Sua conta mantém os dados sincronizados entre celular e computador.
          </p>
          <ul className="mt-8 space-y-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon
              return (
                <li key={feature.text} className="flex items-start gap-3 text-sm text-zinc-300">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-lime-400/20 bg-lime-400/10 text-lime-300">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  {feature.text}
                </li>
              )
            })}
          </ul>
        </section>

        <Card className="p-6 sm:p-7">
          <div className="mb-6 lg:hidden">
            <BrandMark />
          </div>

          <div className="mb-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-400/90">
              {isReset ? 'Recuperar acesso' : isSignUp ? 'Criar conta' : 'Acesso'}
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
              {isReset ? 'Redefinir senha' : isSignUp ? 'Comece agora' : 'Entrar no FORJA'}
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              {isReset
                ? 'Informe o e-mail da sua conta para receber o link de redefinição.'
                : isSignUp
                  ? 'Crie sua conta com e-mail e senha ou use uma conta Google.'
                  : 'Use seu e-mail e senha ou uma conta Google para continuar.'}
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-200"
            >
              {error}
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="mb-4 flex items-start gap-2 rounded-xl border border-lime-400/25 bg-lime-400/10 px-3.5 py-3 text-xs leading-relaxed text-lime-200"
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{notice}</span>
            </div>
          ) : null}

          {!isReset ? (
            <>
              <div className="grid gap-2.5">
                <Button
                  variant="secondary"
                  className="h-11 w-full"
                  onClick={() => handleOAuth('google')}
                  disabled={busy !== null}
                >
                  {busy === 'google' ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  ) : (
                    <GoogleIcon />
                  )}
                  Continuar com Google
                </Button>
              </div>

              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-white/[0.08]" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  ou com e-mail
                </span>
                <span className="h-px flex-1 bg-white/[0.08]" />
              </div>
            </>
          ) : null}

          <form className="space-y-4" onSubmit={handleEmail} noValidate>
            <Field label="E-mail" htmlFor="auth-email">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <Input
                  id="auth-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="voce@exemplo.com"
                  className="pl-9"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={busy !== null}
                  required
                />
              </div>
            </Field>

            {!isReset ? (
              <Field
                label="Senha"
                htmlFor="auth-password"
                hint={isSignUp ? 'Mínimo de 6 caracteres.' : undefined}
              >
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    placeholder="••••••••"
                    className="pl-9 pr-10"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={busy !== null}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="focus-ring absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-500 transition hover:text-zinc-200"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>
            ) : null}

            {isSignUp ? (
              <Field label="Confirmar senha" htmlFor="auth-confirm">
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <Input
                    id="auth-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    className="pl-9"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    disabled={busy !== null}
                    required
                  />
                </div>
              </Field>
            ) : null}

            {!isReset && !isSignUp ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="focus-ring rounded text-xs text-zinc-400 transition hover:text-lime-300"
                >
                  Esqueci minha senha
                </button>
              </div>
            ) : null}

            <Button type="submit" className="h-11 w-full" disabled={busy !== null}>
              {busy === 'email' ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-950/30 border-t-ink-950" />
              ) : isReset ? (
                <KeyRound className="h-4 w-4" />
              ) : isSignUp ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {isReset
                ? 'Enviar link de redefinição'
                : isSignUp
                  ? 'Criar conta'
                  : 'Entrar'}
            </Button>
          </form>

          <div className="mt-5 border-t border-white/[0.06] pt-4 text-center text-xs text-zinc-400">
            {isReset ? (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="focus-ring inline-flex items-center gap-1.5 rounded font-medium text-zinc-300 transition hover:text-lime-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar para o login
              </button>
            ) : isSignUp ? (
              <>
                Já tem uma conta?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="focus-ring rounded font-medium text-lime-300 transition hover:text-lime-200"
                >
                  Entrar
                </button>
              </>
            ) : (
              <>
                Ainda não tem conta?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="focus-ring rounded font-medium text-lime-300 transition hover:text-lime-200"
                >
                  Criar conta
                </button>
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
