import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { KeyRound, LogIn, Mail } from 'lucide-react'
import { AuthError, AuthShell, authFieldClass } from '@/components/auth/AuthShell'
import { TermsDialog } from '@/components/auth/TermsDialog'
import { markTermsAcceptedOnLogin } from '@/lib/termosAceite'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/context/AuthContext'

export function LoginPage() {
  const { status, error: sessionError, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [termsOpen, setTermsOpen] = useState(false)

  if (status === 'authenticated') return <Navigate to={from} replace />

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Informe e-mail e senha.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await login(email.trim(), password)
      navigate(from, { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível entrar.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell title="Acesse sua conta" subtitle="Entre com o e-mail ou o usuário e a sua senha.">
      <form onSubmit={(event) => void onSubmit(event)} className="mt-6 flex flex-col gap-4 sm:mt-8" noValidate>
        <label className="relative block">
          <span className="sr-only">E-mail ou usuário</span>
          <Mail size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            placeholder="E-mail ou usuário"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={authFieldClass}
            autoFocus
          />
        </label>
        <label className="relative block">
          <span className="sr-only">Senha</span>
          <KeyRound size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Senha"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={authFieldClass}
          />
        </label>

        <button
          type="button"
          onClick={() => setTermsOpen(true)}
          className="self-start py-1.5 text-left text-xs sm:py-0 sm:text-[11px] font-medium text-muted underline decoration-muted/40 underline-offset-2 hover:text-ink"
        >
          Política de privacidade e termos de uso
        </button>

        <AuthError message={error ?? sessionError} />

        <Button
          type="submit"
          size="lg"
          disabled={submitting || status === 'loading'}
          icon={submitting ? <Spinner className="h-4 w-4" /> : <LogIn size={18} />}
          className="mt-2 w-full justify-center"
        >
          Entrar
        </Button>
      </form>
      <TermsDialog
        open={termsOpen}
        mode="read"
        onClose={() => setTermsOpen(false)}
        onAccept={() => {
          markTermsAcceptedOnLogin()
          setTermsOpen(false)
        }}
      />
    </AuthShell>
  )
}
