import { CalendarClock } from 'lucide-react'
import { lockedFieldClass, profileFieldClass } from '@/components/profile/fields'
import { cn } from '@/lib/cn'

/** Prazo de conclusão em dias úteis (segunda a sexta). */
export function BusinessDaysField({
  value,
  onChange,
  readOnly,
}: {
  value: string
  onChange: (value: string) => void
  readOnly?: boolean
}) {
  return (
    <label className={cn('flex items-center gap-2', readOnly && 'cursor-not-allowed')}>
      <CalendarClock size={15} className="text-muted" />
      <span className="text-xs font-semibold text-ink">Dias úteis</span>
      <input
        type="number"
        min={1}
        max={365}
        step={1}
        value={value}
        disabled={readOnly}
        onChange={(event) => onChange(event.target.value)}
        className={cn(profileFieldClass, 'w-24', readOnly && lockedFieldClass)}
        aria-label="Prazo em dias úteis"
      />
    </label>
  )
}
