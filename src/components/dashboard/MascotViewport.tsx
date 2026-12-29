import { AmigacoPose } from '@/components/ui/AmigacoPose'
import { useCourseSummary } from '@/context/CatalogContext'
import { progressStatusLabel } from '@/lib/courseStats'
import { cn } from '@/lib/cn'

export function MascotViewport({ className }: { className?: string }) {
  const percent = useCourseSummary().averageProgress

  return (
    <div
      className={cn(
        'relative z-10 -mb-6 w-max max-w-full shrink-0 sm:-mb-8 lg:-mr-2',
        className,
      )}
    >
      <AmigacoPose
        pose="boas-vindas"
        className="h-[250px] max-w-full object-bottom sm:h-[300px] lg:h-[340px]"
      />
      <div className="pointer-events-none absolute right-2 bottom-8">
        <span className="rounded-full border border-line bg-elevated/85 px-3 py-1 font-display text-[11px] font-semibold text-ink shadow-sm backdrop-blur-md">
          {percent}% · {progressStatusLabel(percent)}
        </span>
      </div>
    </div>
  )
}
