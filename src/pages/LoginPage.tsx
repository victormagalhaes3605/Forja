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
import { ForgeHero } from '../components/ForgeHero'
import { Button, Card, Field, Input } from '../components/ui'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type AuthMode = 'signin' | 'signup' | 'reset'
type BusyKind = 'email' | null

function redirectUrl(): string {
  return `${window.location.origin}${window.location.pathname}`
}

function translateAuthError(message: string, code?: string): string {
  const lower = message.toLowerCase()
  if (
    code === 'over_email_send_rate_limit' ||
    lower.includes('email rate limit') ||
    lower.includes('email sending') ||
    lower.includes('over_email_send_rate_limit')
  ) {
    return 'Limite de envio de e-mails atingido (o Supabase envia poucos e-mails por hora no SMTP padrão). Aguarde alguns minutos ou entre com uma conta já criada. O administrador pode configurar um SMTP próprio (Resend/Brevo) ou desativar a confirmação de e-mail no Supabase.'
  }
  if (
    code === 'over_request_rate_limit' ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('too many attempts')
  ) {
    return 'Muitas solicitações em pouco tempo. Aguarde alguns minutos e tente novamente.'
  }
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
  return message
}

function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime-450 text-ink-950 shadow-glow">
        <Dumbbell className="h-5 w-5" strokeWidth={2.4} />
      </span>
      <div className="leading-none">
        <div className="text-xl font-bold tracking-[0.18em] text-white">FORJA</div>
        <div className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.24em] text-zinc-400">
          Treino &amp; Nutrição
        </div>
      </div>
    </div>
  )
}

const FEATURES = [
  { icon: Sparkles, text: 'Importe treino e refeições do dia via Coach' },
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
        setError(translateAuthError(resetError.message, resetError.code))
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
          setError(translateAuthError(signInError.message, signInError.code))
          return
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: redirectUrl() },
        })
        if (signUpError) {
          setError(translateAuthError(signUpError.message, signUpError.code))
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
    <div className="relative min-h-screen overflow-hidden bg-ink-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-lime-400/[0.07] blur-3xl lg:hidden"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-52 right-[-120px] h-[420px] w-[420px] rounded-full bg-sky-400/[0.05] blur-3xl lg:hidden"
      />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden bg-ink-950 lg:block">
        <div
          className="absolute inset-y-0 left-0 w-[64%]"
          style={{
            WebkitMaskImage: 'linear-gradient(to right, #000 0%, #000 76%, transparent 100%)',
            maskImage: 'linear-gradient(to right, #000 0%, #000 76%, transparent 100%)',
          }}
        >
          <ForgeHero className="h-full w-full" objectPosition="50% 54%" focusY="65%" />
        </div>
        <div
          className="absolute inset-0"
          style={{
            background: [
              'linear-gradient(90deg, rgba(8, 11, 15, 0.86) 0%, rgba(8, 11, 15, 0.68) 15%, rgba(8, 11, 15, 0.42) 28%, rgba(8, 11, 15, 0.18) 40%, rgba(8, 11, 15, 0.14) 50%, rgba(8, 11, 15, 0.4) 56%, rgba(8, 11, 15, 0.82) 61%, rgba(8, 11, 15, 0.95) 68%, rgba(8, 11, 15, 0.99) 82%, #080b0f 100%)',
              'linear-gradient(180deg, rgba(8, 11, 15, 0.72) 0%, rgba(8, 11, 15, 0.1) 24%, rgba(8, 11, 15, 0) 58%, rgba(8, 11, 15, 0.9) 100%)',
            ].join(', '),
          }}
        />
      </div>

      <div className="relative z-10 flex min-h-screen w-full items-center justify-center lg:px-4 lg:py-10">
        <div className="grid w-full max-w-5xl items-center lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
          <section className="min-w-0">
            <div className="relative mx-auto h-[52vh] min-h-[360px] max-h-[500px] w-full overflow-hidden bg-ink-950 lg:hidden">
              <ForgeHero className="h-full w-full" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-ink-950 via-ink-950/60 to-transparent px-5 pb-5 pt-24">
                <BrandMark />
              </div>
            </div>

            <div className="hidden lg:block">
              <BrandMark />
              <h1 className="mt-10 max-w-md text-4xl font-semibold leading-tight tracking-tight text-white">
                Seu treino, sua nutrição,
                <span className="block text-lime-300">tudo em um só painel.</span>
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-300/85">
                Entre para acompanhar a frequência na academia, a evolução de cargas e as metas diárias.
                Sua conta mantém os dados sincronizados entre celular e computador.
              </p>
              <ul className="mt-8 space-y-3">
                {FEATURES.map((feature) => {
                  const Icon = feature.icon
                  return (
                    <li key={feature.text} className="flex items-start gap-3 text-sm text-zinc-200/90">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-lime-400/25 bg-ink-950/50 text-lime-300 backdrop-blur-sm">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      {feature.text}
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>

          <Card className="mx-auto w-full max-w-md border-0 bg-transparent px-5 pb-12 pt-7 shadow-none backdrop-blur-none lg:mx-0 lg:max-w-none lg:p-0">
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
                    ? 'Crie sua conta com e-mail e senha.'
                    : 'Use seu e-mail e senha para continuar.'}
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
    </div>
  )
}
