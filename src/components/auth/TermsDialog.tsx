import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { Spinner } from '@/components/ui/Spinner'
import { TERMOS_ATUALIZADOS_EM, TERMOS_SECOES } from '@/data/termos'
import { cn } from '@/lib/cn'

type TermsDialogProps = {
  open: boolean
  /** Leitura no login. No aceite obrigatório o modal não fecha até a confirmação. */
  mode: 'read' | 'accept'
  accepting?: boolean
  error?: string | null
  onClose?: () => void
  onAccept?: () => void
  onLogout?: () => void
}

function reachedBottom(element: HTMLElement) {
  return element.scrollTop + element.clientHeight >= element.scrollHeight - 16
}

export function TermsDialog({
  open,
  mode,
  accepting = false,
  error = null,
  onClose,
  onAccept,
  onLogout,
}: TermsDialogProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [present, setPresent] = useState(open)
  const [entered, setEntered] = useState(false)
  const [readToEnd, setReadToEnd] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const mandatory = mode === 'accept'

  useEffect(() => {
    if (open) {
      setPresent(true)
      setReadToEnd(false)
      setConfirmed(false)
      return
    }
    setEntered(false)
    const timer = window.setTimeout(() => setPresent(false), 320)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!present || !open) return
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setEntered(true))
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open, present])

  useEffect(() => {
    if (!present) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.classList.add('soaco-modal-open')

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !mandatory) onClose?.()
    }
    document.addEventListener('keydown', onKey)

    return () => {
      document.body.style.overflow = previous
      document.documentElement.classList.remove('soaco-modal-open')
      document.removeEventListener('keydown', onKey)
    }
  }, [mandatory, onClose, present])

  useEffect(() => {
    if (!open || !present) return
    const element = scrollRef.current
    if (!element) return
    const frame = window.requestAnimationFrame(() => {
      if (reachedBottom(element)) setReadToEnd(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open, present])

  if (!present) return null

  const canAccept = readToEnd && confirmed && !accepting

  return createPortal(
    <div className={cn('soaco-modal', entered && 'is-open')} role="presentation">
      {mandatory ? (
        <div className="soaco-modal-scrim" />
      ) : (
        <button type="button" aria-label="Fechar" className="soaco-modal-scrim" onClick={onClose} />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="termos-title"
        className="soaco-modal-panel flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col rounded-[28px] border border-line bg-elevated p-5 shadow-float sm:p-6"
      >
        <div className="mb-4 flex shrink-0 items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">Universidade Só Aço</p>
            <h2 id="termos-title" className="mt-1 text-lg font-bold tracking-tight text-ink sm:text-xl">
              Termos de uso e política de privacidade
            </h2>
            <p className="mt-1 text-xs text-muted">Atualizado em {TERMOS_ATUALIZADOS_EM}</p>
          </div>
          {!mandatory && (
            <IconButton label="Fechar" onClick={onClose} className="-mr-1 -mt-1">
              <X size={18} />
            </IconButton>
          )}
        </div>

        <div
          ref={scrollRef}
          onScroll={(event) => {
            if (reachedBottom(event.currentTarget)) setReadToEnd(true)
          }}
          className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-line bg-fill/60 px-4 py-4 sm:px-5"
        >
          <div className="flex flex-col gap-5">
            {TERMOS_SECOES.map((secao) => (
              <section key={secao.titulo}>
                <h3 className="text-sm font-bold text-ink">{secao.titulo}</h3>
                {secao.paragrafos.map((paragrafo) => (
                  <p key={paragrafo} className="mt-2 text-sm leading-relaxed text-muted">
                    {paragrafo}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </div>

        <div className="mt-4 flex shrink-0 flex-col gap-3">
          <p className="text-xs text-muted">
            {readToEnd
              ? 'Leitura concluída. Marque a confirmação para liberar o aceite.'
              : 'Arraste o texto até o final para liberar a confirmação.'}
          </p>
          <label
            className={cn(
              'flex items-start gap-3 rounded-xl border px-3 py-3 text-sm',
              readToEnd ? 'border-line bg-fill text-ink' : 'border-line/70 bg-fill/50 text-muted',
            )}
          >
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--soaco-accent)] max-sm:h-5 max-sm:w-5"
              checked={confirmed}
              disabled={!readToEnd || accepting}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>Li e aceito os termos de uso e a política de privacidade.</span>
          </label>
          {error && (
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-xs font-medium text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            {mandatory ? (
              <button type="button" onClick={onLogout} className="text-xs font-medium text-muted hover:text-ink max-sm:-mb-2 max-sm:min-h-11">
                Sair
              </button>
            ) : (
              <Button variant="secondary" onClick={onClose}>
                Fechar
              </Button>
            )}
            <Button
              size="lg"
              disabled={!canAccept}
              icon={accepting ? <Spinner className="h-4 w-4" /> : <Check size={18} />}
              onClick={onAccept}
              className="w-full justify-center sm:w-auto"
            >
              {mandatory ? 'Aceitar e entrar' : 'Aceitar termos'}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
