import { Card } from '@/components/ui/Card'
import { Avatar } from '@/components/ui/Avatar'
import { useTheme } from '@/context/ThemeContext'
import type { AdminIndicators } from '@/lib/adminApi'
import type { IndicatorCardKey } from '@/components/admin/IndicatorCardModal'
import { formatDate, formatPercent, initialsFrom } from '@/lib/format'

type StatusKey = Extract<IndicatorCardKey, 'concluido' | 'emAndamento' | 'semInicio'>

export function IndicatorsCharts({
  data,
  onStatusSelect,
  onStudentSelect,
}: {
  data: AdminIndicators
  onStatusSelect: (status: StatusKey) => void
  onStudentSelect: (studentId: string) => void
}) {
  const { isDark } = useTheme()
  const accent = isDark ? '#3b82f6' : '#1e22aa'
  const success = isDark ? '#34d399' : '#0f8a5f'
  const warning = isDark ? '#fbbf24' : '#c2410c'
  const total = data.status.completed + data.status.inProgress + data.status.notStarted
  const engaged = data.engaged.slice(0, 5)

  const statusData = [
    { key: 'concluido' as const, name: 'Concluído', value: data.status.completed, color: success },
    { key: 'emAndamento' as const, name: 'Em andamento', value: data.status.inProgress, color: accent },
    { key: 'semInicio' as const, name: 'Sem início', value: data.status.notStarted, color: warning },
  ].map((item) => ({
    ...item,
    percentage: total === 0 ? 0 : Math.round((item.value / total) * 100),
  }))

  return (
    <div data-tour="indicators-charts" className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="p-4 lg:col-span-4">
        <h2 className="font-display text-base font-semibold text-ink">Distribuição atual</h2>
        <p className="mt-1 text-xs text-muted">{total} {total === 1 ? 'destinação' : 'destinações'} no recorte</p>

        <div className="mt-6 space-y-2">
          {statusData.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onStatusSelect(item.key)}
              className="soaco-press w-full rounded-xl px-2 py-2 text-left transition-colors hover:bg-fill"
              aria-label={`Ver origem de ${item.name}: ${item.value} de ${total}, ${item.percentage}%`}
            >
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
                aria-hidden="true"
              >
                {item.percentage > 0 ? (
                  <div className="h-full rounded-full" style={{ width: `${item.percentage}%`, background: item.color }} />
                ) : null}
              </div>
            </button>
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
        <h2 className="font-display text-base font-semibold text-ink">Alunos mais engajados</h2>
        <p className="mt-1 text-xs text-muted">Os 5 com maior progresso médio nos cursos destinados.</p>
        {engaged.length === 0 ? (
          <p className="flex h-52 items-center justify-center text-sm text-muted">Nenhum aluno iniciou curso neste recorte.</p>
        ) : (
          <ol className="mt-5 space-y-4">
            {engaged.map((item, index) => {
              const metric = formatPercent(item.averageProgress)
              const detail = `${item.startedCount} de ${item.assignedCount} ${item.assignedCount === 1 ? 'curso iniciado' : 'cursos iniciados'}`
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onStudentSelect(item.id)}
                    className="soaco-press w-full rounded-xl px-2 py-2 text-left transition-colors hover:bg-fill"
                    aria-label={`Ver origem de ${item.userName}: ${metric}, ${detail}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="w-4 shrink-0 font-display text-xs font-semibold text-muted">{index + 1}</span>
                        <Avatar name={item.userName} initials={initialsFrom(item.userName)} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-ink">{item.userName}</span>
                          <span className="block truncate text-[11px] text-muted">
                            {detail}
                            {item.lastAccessAt ? ` · acesso ${formatDate(item.lastAccessAt)}` : ''}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 font-display text-sm font-semibold text-ink">{metric}</span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-fill"
                      role="progressbar"
                      aria-hidden="true"
                    >
                      {item.averageProgress > 0 ? (
                        <div className="h-full rounded-full" style={{ width: `${item.averageProgress}%`, background: accent }} />
                      ) : null}
                    </div>
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </Card>
    </div>
  )
}
