import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useSheetDrag } from '@/hooks/useSheetDrag'
import { cn } from '@/lib/cn'
import { IconButton } from './IconButton'

type ModalProps = {
  open: boolean
  title: string
  children: ReactNode
  onClose: () => void
  width?: string
}

/** Modais abertos, do mais antigo ao mais recente: só o de cima responde ao Esc. */
const openModals: symbol[] = []

/** Janela centralizada; no celular vira um painel que sobe da base e fecha ao arrastar. */
export function Modal({ open, title, children, onClose, width = 'max-w-lg' }: ModalProps) {
  const [present, setPresent] = useState(open)
  const [entered, setEntered] = useState(false)
  const [cache, setCache] = useState({ title, children })
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  const { panelRef, handlers } = useSheetDrag(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (open) {
      setCache({ title, children })
      setPresent(true)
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
    const id = Symbol('modal')
    openModals.push(id)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.classList.add('soaco-modal-open')

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openModals[openModals.length - 1] === id) onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)

    return () => {
      openModals.splice(openModals.indexOf(id), 1)
      if (openModals.length === 0) {
        document.body.style.overflow = previous === 'hidden' ? '' : previous
        document.documentElement.classList.remove('soaco-modal-open')
      }
      document.removeEventListener('keydown', onKey)
    }
  }, [present])

  if (!present) return null

  // Portal no body: o layout aplica transform no conteúdo quando há modal aberto, e um
  // position: fixed dentro de elemento com transform deixaria o modal preso à página.
  return createPortal(
    <div className={cn('soaco-modal', entered && 'is-open')} role="presentation">
      <button type="button" aria-label="Fechar" className="soaco-modal-scrim" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'soaco-modal-panel flex max-h-[calc(100dvh-2rem)] w-full flex-col rounded-[28px] border border-line bg-elevated p-4 shadow-float sm:p-6',
          width,
        )}
      >
        <div className="soaco-sheet-handle mb-3 flex shrink-0 items-start justify-between gap-4 sm:mb-4" {...handlers}>
          <h2 id={titleId} className="line-clamp-3 min-w-0 pt-1 text-lg font-bold tracking-tight break-words text-ink sm:pt-0">
            {open ? title : cache.title}
          </h2>
          <IconButton label="Fechar" onClick={onClose} className="-mt-1 -mr-1 shrink-0">
            <X size={18} />
          </IconButton>
        </div>
        {/* Conteúdo maior que a tela rola dentro do modal (o título fica sempre visível). */}
        <div className="-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-1">{open ? children : cache.children}</div>
      </div>
    </div>,
    document.body,
  )
}
