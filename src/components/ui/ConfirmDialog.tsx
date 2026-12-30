import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { confirmPassword } from '@/lib/api'
import { cn } from '@/lib/cn'
import { Button } from './Button'
import { Modal } from './Modal'
import { Spinner } from './Spinner'

type ConfirmDialogProps = {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  confirmIcon?: ReactNode
  /** danger = ação destrutiva (botão vermelho). */
  tone?: 'danger' | 'primary'
  /** Depois de confirmar, pede a senha de login antes de executar a ação. */
  requirePassword?: boolean
  /** Abre direto no pedido de senha. */
  startAtPassword?: boolean
  /** Vincula a autorização à edição deste curso. */
  passwordCourseId?: string
  onCancel: () => void
  /** Recebe a autorização emitida pela confirmação de senha (vazia quando ela não é exigida). */
  onConfirm: (confirmation: string) => Promise<void> | void
}

/** Modal de confirmação padrão do sistema. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  confirmIcon,
  tone = 'danger',
  requirePassword = false,
  startAtPassword = false,
  passwordCourseId,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false)
  const [askingPassword, setAskingPassword] = useState(startAtPassword)
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wasOpen, setWasOpen] = useState(open)
  const inputRef = useRef<HTMLInputElement>(null)
  const fieldId = useId()

  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setAskingPassword(startAtPassword)
      setPassword('')
      setVisible(false)
      setError(null)
    }
  }

  const passwordStep = requirePassword && askingPassword

  const confirm = async (event: FormEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (busy) return
    if (requirePassword && !askingPassword) {
      setAskingPassword(true)
      return
    }
    if (passwordStep && !password) {
      setError('Informe a sua senha de login.')
      inputRef.current?.focus()
      return
    }

    setBusy(true)
    setError(null)
    try {
      let confirmation = ''
      if (passwordStep) {
        try {
          confirmation = await confirmPassword(password, passwordCourseId)
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : 'Não foi possível confirmar a senha.')
          setPassword('')
          inputRef.current?.focus()
          return
        }
        setPassword('')
      }
      await onConfirm(confirmation)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} title={title} onClose={busy ? () => undefined : onCancel}>
      <form onSubmit={(event) => void confirm(event)} noValidate>
        <div className="text-sm leading-6 text-muted">{children}</div>
        {passwordStep ? (
          <div className="mt-4">
            <label htmlFor={fieldId} className="mb-1.5 block text-xs font-semibold text-ink">
              Digite sua senha de login para confirmar
            </label>
            <div className="relative">
              <LockKeyhole size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input
                ref={inputRef}
                id={fieldId}
                type={visible ? 'text' : 'password'}
                autoComplete="current-password"
                autoFocus
                maxLength={200}
                readOnly={busy}
                placeholder="Sua senha"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setError(null)
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${fieldId}-error` : undefined}
                className={cn(
                  'h-11 w-full rounded-xl border bg-surface pr-11 pl-10 text-sm text-ink outline-none transition placeholder:text-muted focus:ring-4',
                  error ? 'border-danger/60 focus:ring-danger/10' : 'border-line focus:border-accent/50 focus:ring-accent/10',
                )}
              />
              <button
                type="button"
                aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={visible}
                onClick={() => setVisible((current) => !current)}
                className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-fill hover:text-ink"
              >
                {visible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {error ? (
              <p id={`${fieldId}-error`} role="alert" className="mt-1.5 text-xs font-medium text-danger">
                {error}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="soaco-actions mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onCancel} disabled={busy} className="px-4 sm:px-5">
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={busy || (passwordStep && !password)}
            icon={busy ? <Spinner className="h-4 w-4" /> : confirmIcon}
            className={cn('px-4 sm:px-5', tone === 'danger' && 'bg-danger text-white hover:bg-danger/90')}
          >
            {passwordStep ? 'Confirmar exclusão' : confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
