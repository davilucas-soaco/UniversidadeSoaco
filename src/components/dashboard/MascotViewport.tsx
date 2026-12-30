import { AmigacoPose } from '@/components/ui/AmigacoPose'
import { useCourseSummary } from '@/context/CatalogContext'
import { progressStatusLabel } from '@/lib/courseStats'
import { cn } from '@/lib/cn'

export function MascotViewport({ className }: { className?: string }) {
  const percent = useCourseSummary().averageProgress

  return (
    <div
      className={cn(
        'relative z-10 w-max max-w-full shrink-0 max-sm:absolute max-sm:-right-2 max-sm:-bottom-5 sm:-mb-8 lg:-mr-2',
        className,
      )}
    >
      <AmigacoPose
        pose="boas-vindas"
        className="h-[158px] max-w-full object-bottom max-[359px]:h-[104px] sm:h-[250px] lg:h-[340px]"
      />
      <div className="pointer-events-none absolute right-2 bottom-7 max-[359px]:hidden sm:bottom-8">
        <span className="rounded-full border border-line bg-elevated/85 px-2.5 py-1 font-display text-[10px] whitespace-nowrap sm:px-3 sm:text-[11px] font-semibold text-ink shadow-sm backdrop-blur-md">
          {percent}% · {progressStatusLabel(percent)}
        </span>
      </div>
    </div>
  )
}
