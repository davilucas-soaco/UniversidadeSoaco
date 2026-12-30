import { useState } from 'react'
import { Award, BookOpenText, Medal, RefreshCw, TrendingUp } from 'lucide-react'
import { useCourseOpener } from '@/components/certificates/useCourseOpener'
import { DashboardKpiOriginModal, type DashboardKpiKey } from '@/components/dashboard/DashboardKpiOriginModal'
import { useCatalog, useCourseSummary } from '@/context/CatalogContext'
import { useDashboardData } from '@/context/DashboardContext'
import type { CourseSummary } from '@/lib/courseStats'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { DashboardData } from '@/types'

type IndicatorMetric = {
  key: 'points' | 'completed' | 'progress' | 'pending'
  label: string
  value: number | null
  unit: string
  detail: string
  trend: 'up' | 'neutral' | 'sync'
}

function buildMetrics(summary: CourseSummary, dashboard: DashboardData): IndicatorMetric[] {
  return [
    {
      key: 'points',
      label: 'Pontuação',
      value: dashboard.points,
      unit: 'pts',
      detail: `+${dashboard.monthPoints} pts no mês`,
      trend: 'up',
    },
    {
      key: 'completed',
      label: 'Cursos concluídos',
      value: summary.completed.length,
      unit: 'cursos',
      detail: `Meta: ${summary.total}`,
      trend: 'neutral',
    },
    {
      key: 'progress',
      label: 'Em andamento',
      value: summary.inProgress.length,
      unit: 'cursos',
      detail: `${summary.mandatoryOpen.length} obrigatórios em aberto`,
      trend: 'sync',
    },
    {
      key: 'pending',
      label: 'Não iniciados',
      value: summary.pending.length,
      unit: 'cursos',
      detail: 'Destinados e ainda não começados',
      trend: 'neutral',
    },
  ]
}

const icons: Record<IndicatorMetric['key'], typeof Award> = {
  points: Medal,
  completed: Award,
  progress: BookOpenText,
  pending: BookOpenText,
}

const tone: Record<IndicatorMetric['key'], 'gold' | 'cyan' | 'neutral'> = {
  points: 'gold',
  completed: 'neutral',
  progress: 'cyan',
  pending: 'neutral',
}

const iconBox = {
  gold: 'bg-accent/15 border-accent/30 text-accent',
  cyan: 'bg-accent-2/15 border-accent-2/30 text-accent-2',
  neutral: 'bg-fill border-line text-accent',
}

function formatValue(value: number | null) {
  if (value == null) return '—'
  return Number.isInteger(value) ? formatNumber(value) : value.toFixed(1).replace('.', ',')
}

export function KpiCards() {
  const { courses } = useCatalog()
  const summary = useCourseSummary()
  const dashboard = useDashboardData()
  const metrics = buildMetrics(summary, dashboard)
  const [openCard, setOpenCard] = useState<DashboardKpiKey | null>(null)
  const { openCourse, element: courseOpener } = useCourseOpener()

  return (
    <section id="tour-indicators" className="soaco-shelf mb-5 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-6 xl:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = icons[metric.key]
        const kind = tone[metric.key]
        return (
          <button
            key={metric.key}
            type="button"
            onClick={() => setOpenCard(metric.key)}
            aria-label={`Ver origem de ${metric.label}`}
            className={cn(
              'flex min-w-0 flex-col justify-between rounded-2xl border border-line bg-elevated p-3.5 text-left active:bg-fill sm:p-6 shadow-md transition-all',
              kind === 'gold' ? 'hover:border-accent/40' : 'hover:border-accent-2/30',
            )}
          >
            <div className="mb-2 flex items-start justify-between gap-2 sm:mb-3 sm:items-center">
              <span className="font-display text-xs font-semibold tracking-[0.04em] text-muted">{metric.label}</span>
              <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border sm:h-10 sm:w-10 sm:rounded-xl', iconBox[kind])}>
                <Icon strokeWidth={1.8} className="h-[17px] w-[17px] sm:h-[21px] sm:w-[21px]" />
              </div>
            </div>
            <div>
              <div className="font-display text-[26px] leading-8 font-bold tracking-tight sm:text-[32px] sm:leading-10 text-ink">
                {formatValue(metric.value)}
                {metric.value == null ? null : metric.unit === '%' ? (
                  <span className="text-base font-semibold text-accent">%</span>
                ) : (
                  <span
                    className={cn(
                      'ml-1 text-xs sm:ml-1.5 sm:text-base',
                      kind === 'gold' ? 'font-semibold text-accent' : 'font-normal text-muted',
                    )}
                  >
                    {metric.unit}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 font-display text-[11px] leading-4 font-semibold sm:text-xs">
                {metric.trend === 'up' ? (
                  <span className="inline-flex items-center gap-1 text-accent">
                    <TrendingUp size={15} className="shrink-0" />
                    {metric.detail}
                  </span>
                ) : metric.trend === 'sync' ? (
                  <span className="inline-flex items-center gap-1 text-accent-2">
                    <RefreshCw size={14} className="shrink-0" />
                    {metric.detail}
                  </span>
                ) : (
                  <span
                    className={cn(
                      'rounded-lg border px-2 py-0.5 text-[11px] sm:rounded-full',
                      kind === 'gold'
                        ? 'border-accent/30 bg-accent/20 text-accent'
                        : 'border-line bg-fill font-medium text-muted',
                    )}
                  >
                    {metric.detail}
                  </span>
                )}
              </div>
            </div>
          </button>
        )
      })}
      <DashboardKpiOriginModal
        card={openCard}
        courses={courses}
        summary={summary}
        dashboard={dashboard}
        onClose={() => setOpenCard(null)}
        onOpenCourse={openCourse}
      />
      {courseOpener}
    </section>
  )
}
