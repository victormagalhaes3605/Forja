import { useState, type FormEvent } from 'react'
import { CheckCircle2, Dumbbell, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { useToast } from '../components/Toast'
import { Button, Card, Field, Input } from '../components/ui'
import { supabase } from '../lib/supabase'

export function ResetPasswordPage() {
  const { clearRecovery, signOut } = useAuth()
  const { addToast } = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) return
    setError(null)

    if (password.length < 6) {
      setError('A nova senha precisa ter pelo menos 6 caracteres.')
      return
    }
    if (password !== confirm) {
      setError('As senhas não coincidem.')
      return
    }

    setBusy(true)
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (updateError) {
      setError(updateError.message)
      return
    }
    addToast('Senha atualizada. Bem-vindo de volta!')
    clearRecovery()
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-lime-400/[0.07] blur-3xl"
      />
      <Card className="relative w-full max-w-md p-6 sm:p-7">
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

        <div className="mt-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-400/90">
            Segurança
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
            Defina uma nova senha
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
            Você abriu o link de redefinição. Escolha uma nova senha para acessar sua conta.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-3 text-xs leading-relaxed text-red-200"
          >
            {error}
          </div>
        ) : null}

        <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
          <Field label="Nova senha" htmlFor="reset-password" hint="Mínimo de 6 caracteres.">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="••••••••"
                className="pl-9 pr-10"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={busy}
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

          <Field label="Confirmar nova senha" htmlFor="reset-confirm">
            <div className="relative">
              <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input
                id="reset-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="••••••••"
                className="pl-9"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                disabled={busy}
                required
              />
            </div>
          </Field>

          <Button type="submit" className="h-11 w-full" disabled={busy}>
            {busy ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-950/30 border-t-ink-950" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {busy ? 'Salvando...' : 'Salvar nova senha'}
          </Button>
        </form>

        <div className="mt-5 border-t border-white/[0.06] pt-4 text-center text-xs text-zinc-400">
          <button
            type="button"
            onClick={() => {
              void signOut()
            }}
            className="focus-ring rounded font-medium text-zinc-300 transition hover:text-lime-300"
          >
            Sair e voltar para o login
          </button>
        </div>
      </Card>
    </div>
  )
}
