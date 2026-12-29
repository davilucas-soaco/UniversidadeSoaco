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
    <section id="tour-indicators" className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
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
              'flex flex-col justify-between rounded-2xl border border-line bg-elevated p-6 text-left shadow-md transition-all',
              kind === 'gold' ? 'hover:border-accent/40' : 'hover:border-accent-2/30',
            )}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-xs font-semibold tracking-[0.04em] text-muted">{metric.label}</span>
              <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl border', iconBox[kind])}>
                <Icon size={21} strokeWidth={1.8} />
              </div>
            </div>
            <div>
              <div className="font-display text-[32px] leading-10 font-bold tracking-tight text-ink">
                {formatValue(metric.value)}
                {metric.value == null ? null : metric.unit === '%' ? (
                  <span className="text-base font-semibold text-accent">%</span>
                ) : (
                  <span
                    className={cn(
                      'ml-1.5 text-base',
                      kind === 'gold' ? 'font-semibold text-accent' : 'font-normal text-muted',
                    )}
                  >
                    {metric.unit}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 font-display text-xs font-semibold">
                {metric.trend === 'up' ? (
                  <span className="inline-flex items-center gap-1 text-accent">
                    <TrendingUp size={15} />
                    {metric.detail}
                  </span>
                ) : metric.trend === 'sync' ? (
                  <span className="inline-flex items-center gap-1 text-accent-2">
                    <RefreshCw size={14} />
                    {metric.detail}
                  </span>
                ) : (
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-[11px]',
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
