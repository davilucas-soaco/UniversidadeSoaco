import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Volta para a tela anterior. Se a página foi aberta direto, usa o destino de reserva. */
export function BackButton({ fallback, className }: { fallback: string; className?: string }) {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <button
      type="button"
      onClick={() => {
        if (location.key !== 'default') navigate(-1)
        else navigate(fallback)
      }}
      className={cn(
        'inline-flex w-fit items-center gap-1.5 min-h-10 rounded-lg border border-line bg-elevated px-3 py-1.5 text-sm text-ink transition-colors hover:bg-fill',
        className,
      )}
    >
      <ArrowLeft size={16} className="text-muted" />
      Voltar
    </button>
  )
}
