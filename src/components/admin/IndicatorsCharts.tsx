import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { PillTabs } from '@/components/ui/PillTabs'
import { useTheme } from '@/context/ThemeContext'
import type { AdminIndicators } from '@/lib/adminApi'

type Breakdown = 'curso' | 'setor'

const breakdownOptions: { value: Breakdown; label: string }[] = [
  { value: 'curso', label: 'Curso' },
  { value: 'setor', label: 'Setor' },
]

function truncate(value: string, size = 22) {
  return value.length > size ? `${value.slice(0, size - 1)}…` : value
}

export function IndicatorsCharts({ data }: { data: AdminIndicators }) {
  const { isDark } = useTheme()
  const [breakdown, setBreakdown] = useState<Breakdown>('curso')
  const accent = isDark ? '#3b82f6' : '#1e22aa'
  const success = isDark ? '#34d399' : '#0f8a5f'
  const warning = isDark ? '#fbbf24' : '#c2410c'
  const total = data.status.completed + data.status.inProgress + data.status.notStarted

  const statusData = [
    { name: 'Concluído', value: data.status.completed, color: success },
    { name: 'Em andamento', value: data.status.inProgress, color: accent },
    { name: 'Sem início', value: data.status.notStarted, color: warning },
  ].map((item) => ({
    ...item,
    percentage: total === 0 ? 0 : Math.round((item.value / total) * 100),
  }))

  const rows = useMemo(() => {
    if (breakdown === 'setor') {
      return [...data.bySector]
        .sort((a, b) => a.completionRate - b.completionRate || b.assigned - a.assigned)
        .slice(0, 5)
        .map((item) => ({
          name: truncate(item.name, 16),
          fullName: item.name,
          rate: item.completionRate,
          label: `${item.completionRate}%`,
        }))
    }
    return [...data.byCourse]
      .sort((a, b) => a.completionRate - b.completionRate || b.assigned - a.assigned)
      .slice(0, 5)
      .map((item) => ({
        name: truncate(item.title, 18),
        fullName: item.title,
        rate: item.completionRate,
        label: `${item.completionRate}%`,
      }))
  }, [breakdown, data.byCourse, data.bySector])

  return (
    <div data-tour="indicators-charts" className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="p-4 lg:col-span-4">
        <h2 className="font-display text-base font-semibold text-ink">Distribuição atual</h2>
        <p className="mt-1 text-xs text-muted">{total} {total === 1 ? 'destinação' : 'destinações'} no recorte</p>

        <div className="mt-6 space-y-4">
          {statusData.map((item) => (
            <div key={item.name}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
                  <span className="truncate text-muted">{item.name}</span>
                </span>
                <span className="shrink-0 font-display font-semibold text-ink">
                  {item.value} <span className="font-normal text-muted">· {item.percentage}%</span>
                </span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-fill"
                role="progressbar"
                aria-label={`${item.name}: ${item.value} de ${total}, ${item.percentage}%`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={item.percentage}
              >
                {item.percentage > 0 ? (
                  <div className="h-full rounded-full" style={{ width: `${item.percentage}%`, background: item.color }} />
                ) : null}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 border-t border-line pt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted">Taxa de conclusão</span>
            <span className="font-display text-base font-bold text-ink">{data.cards.completionRate ?? 0}%</span>
          </div>
        </div>
      </Card>

      <Card className="p-4 lg:col-span-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">Menores taxas de conclusão</h2>
            <p className="mt-1 text-xs text-muted">Até 5 itens que mais precisam de acompanhamento</p>
          </div>
          <PillTabs value={breakdown} options={breakdownOptions} onChange={setBreakdown} />
        </div>
        <div className="mt-5 space-y-4">
          {rows.map((row) => (
            <div key={row.fullName} title={row.fullName}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="truncate text-muted">{row.name}</span>
                <span className="shrink-0 font-display font-semibold text-ink">{row.label}</span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-fill"
                role="progressbar"
                aria-label={`${row.fullName}: ${row.label} de conclusão`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={row.rate}
              >
                {row.rate > 0 ? (
                  <div className="h-full rounded-full" style={{ width: `${row.rate}%`, background: accent }} />
                ) : null}
              </div>
            </div>
          ))}
          {rows.length === 0 ? <p className="py-8 text-center text-sm text-muted">Sem dados neste recorte.</p> : null}
        </div>
        {rows.length > 0 ? (
          <div className="mt-3 flex justify-between text-[10px] text-muted" aria-hidden="true">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        ) : null}
      </Card>
    </div>
  )
}
