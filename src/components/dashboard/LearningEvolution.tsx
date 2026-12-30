import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { PerformanceSourceModal } from '@/components/dashboard/PerformanceSourceModal'
import { PillTabs } from '@/components/ui/PillTabs'
import { useDashboardData } from '@/context/DashboardContext'
import { useTheme } from '@/context/ThemeContext'
import type { PerformancePoint, PeriodKey } from '@/types'

const options: { value: PeriodKey; label: string }[] = [
  { value: '30d', label: '30 dias' },
  { value: '6m', label: '6 meses' },
  { value: '12m', label: '12 meses' },
]

type SourceView = { point: PerformancePoint; series: 'you' | 'team' }

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ value: number; dataKey?: string; color?: string }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-elevated px-3 py-2 shadow-panel">
      <p className="font-display text-[11px] font-semibold tracking-wide text-muted uppercase">{label}</p>
      {payload.map((entry) => (
        <p key={String(entry.dataKey)} className="mt-1 text-sm font-semibold text-ink">
          <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: entry.color }} />
          {entry.dataKey === 'average' ? 'Equipe' : 'Você'}: {entry.value} pts
        </p>
      ))}
      <p className="mt-1 text-[11px] text-muted">Selecione o ponto para ver a origem</p>
    </div>
  )
}

function ScoreDot({
  cx,
  cy,
  payload,
  fill,
  stroke,
  radius,
  onSelect,
}: {
  cx?: number
  cy?: number
  payload?: PerformancePoint
  fill: string
  stroke: string
  radius: number
  onSelect: (point: PerformancePoint) => void
}) {
  if (cx == null || cy == null || !payload) return null
  return (
    <g
      className="cursor-pointer"
      onClick={(event) => {
        event.stopPropagation()
        onSelect(payload)
      }}
    >
      <circle cx={cx} cy={cy} r={18} fill="transparent" />
      <circle cx={cx} cy={cy} r={radius} fill={fill} stroke={stroke} strokeWidth={2.5} />
    </g>
  )
}

export function LearningEvolution() {
  const [period, setPeriod] = useState<PeriodKey>('30d')
  const [source, setSource] = useState<SourceView | null>(null)
  const { isDark } = useTheme()
  const { performance } = useDashboardData()
  const data = performance[period]
  const total = useMemo(() => data.reduce((sum, item) => sum + item.points, 0), [data])
  const you = isDark ? '#3b82f6' : '#1e22aa'
  const team = isDark ? '#6b7280' : '#4a5562'
  const grid = isDark ? '#2c3038' : '#e2e2e4'
  const dotFill = isDark ? '#1a1d24' : '#ffffff'

  return (
    <section id="tour-performance" className="flex flex-col rounded-2xl border border-line bg-elevated p-4 shadow-md sm:p-8">
      <div className="flex flex-col justify-between gap-3 border-b border-line/80 pb-4 sm:pb-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl leading-7 font-semibold tracking-tight text-ink">
            Evolução do aprendizado
          </h2>
          <p className="text-xs text-muted">
            Pontos por período · {total} pts · Selecione um ponto para ver a origem
          </p>
        </div>
        <PillTabs value={period} options={options} onChange={setPeriod} />
      </div>

      <div className="relative mt-4 flex h-60 w-full flex-col justify-end overflow-hidden rounded-xl border border-line bg-surface/90 p-2.5 sm:mt-6 sm:p-4">
        <div className="absolute top-3 right-4 z-10 flex items-center gap-4 text-xs text-muted">
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full" style={{ background: you }} />
            <span>Você</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full" style={{ background: team }} />
            <span>Equipe</span>
          </div>
        </div>
        <div className="h-full w-full pt-5">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 6, left: 6, bottom: 0 }}>
              <defs>
                <linearGradient id="evolutionFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={you} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={you} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={grid} strokeDasharray="4 4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: isDark ? '#94a3b8' : '#4a5562', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: you, strokeWidth: 1, strokeDasharray: '3 3' }} />
              <Area
                type="monotone"
                dataKey="average"
                stroke={team}
                strokeWidth={2}
                strokeDasharray="5 5"
                strokeOpacity={0.7}
                fill="transparent"
                dot={(props) => (
                  <ScoreDot
                    cx={props.cx}
                    cy={props.cy}
                    payload={props.payload as PerformancePoint}
                    fill={dotFill}
                    stroke={team}
                    radius={3.5}
                    onSelect={(point) => setSource({ point, series: 'team' })}
                  />
                )}
                activeDot={(props) => (
                  <ScoreDot
                    cx={props.cx}
                    cy={props.cy}
                    payload={props.payload as PerformancePoint}
                    fill={team}
                    stroke={dotFill}
                    radius={5}
                    onSelect={(point) => setSource({ point, series: 'team' })}
                  />
                )}
              />
              <Area
                type="monotone"
                dataKey="points"
                stroke={you}
                strokeWidth={3}
                fill="url(#evolutionFill)"
                dot={(props) => (
                  <ScoreDot
                    cx={props.cx}
                    cy={props.cy}
                    payload={props.payload as PerformancePoint}
                    fill={dotFill}
                    stroke={you}
                    radius={4.5}
                    onSelect={(point) => setSource({ point, series: 'you' })}
                  />
                )}
                activeDot={(props) => (
                  <ScoreDot
                    cx={props.cx}
                    cy={props.cy}
                    payload={props.payload as PerformancePoint}
                    fill={isDark ? '#60a5fa' : you}
                    stroke={dotFill}
                    radius={6}
                    onSelect={(point) => setSource({ point, series: 'you' })}
                  />
                )}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <PerformanceSourceModal
        open={Boolean(source)}
        title={
          source
            ? source.series === 'team'
              ? `Origem da média da equipe · ${source.point.label}`
              : `Origem dos seus pontos · ${source.point.label}`
            : 'Origem dos pontos'
        }
        rows={source ? (source.series === 'team' ? source.point.teamSources : source.point.sources) : []}
        showUser={source?.series === 'team'}
        onClose={() => setSource(null)}
      />
    </section>
  )
}
