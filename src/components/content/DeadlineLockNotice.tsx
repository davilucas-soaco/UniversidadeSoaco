import { Lock } from 'lucide-react'
import { deadlineMessage } from '@/lib/deadline'

export function DeadlineLockNotice({ businessDays }: { businessDays: number }) {
  return (
    <div className="flex flex-col items-center gap-4 py-8 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-elevated text-accent shadow-card">
        <Lock size={28} />
      </span>
      <p className="max-w-md text-sm leading-relaxed text-muted">{deadlineMessage(businessDays)}</p>
    </div>
  )
}
