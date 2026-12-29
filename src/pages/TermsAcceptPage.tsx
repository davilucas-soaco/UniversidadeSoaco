import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { TermsDialog } from '@/components/auth/TermsDialog'
import { AuthShell } from '@/components/auth/AuthShell'
import { FIRST_ACCESS_PATH } from '@/components/auth/RequireAuth'
import { useAuth, useSessionUser } from '@/context/AuthContext'

/** Aceite obrigatório dos termos no primeiro acesso, antes de liberar a plataforma. */
export function TermsAcceptPage() {
  const user = useSessionUser()
  const { acceptTerms, logout } = useAuth()
  const navigate = useNavigate()
  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (user.mustChangePassword) return <Navigate to={FIRST_ACCESS_PATH} replace />
  if (!user.mustAcceptTerms) return <Navigate to="/" replace />

  const onAccept = async () => {
    setAccepting(true)
    setError(null)
    try {
      await acceptTerms()
      navigate('/', { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível registrar o aceite.')
    } finally {
      setAccepting(false)
    }
  }

  return (
    <>
      <AuthShell
        title="Aceite obrigatório"
        subtitle="Leia os termos de uso e a política de privacidade até o final para continuar."
      >
        <p className="mt-8 text-center text-sm text-muted">
          O acesso à plataforma só é liberado depois da leitura e da confirmação.
        </p>
      </AuthShell>
      <TermsDialog
        open
        mode="accept"
        accepting={accepting}
        error={error}
        onAccept={() => void onAccept()}
        onLogout={() => void logout().then(() => navigate('/login', { replace: true }))}
      />
    </>
  )
}
