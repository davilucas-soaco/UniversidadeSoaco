import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { BarChart3, ChevronDown, RefreshCw } from 'lucide-react'
import { IndicatorCardModal, type IndicatorCardKey } from '@/components/admin/IndicatorCardModal'
import { IndicatorsCharts } from '@/components/admin/IndicatorsCharts'
import { RatingCommentsChart } from '@/components/admin/RatingCommentsChart'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { indicatorsAdminApi, type AdminIndicators } from '@/lib/adminApi'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'

const NO_SECTOR = '(Sem setor)'

const selectClass =
  'w-full cursor-pointer appearance-none truncate rounded-xl border border-line bg-fill py-2.5 pr-8 pl-3 sm:py-2 sm:pr-9 font-display text-xs font-semibold text-ink shadow-sm transition-colors hover:border-accent/40 focus:outline-none'

const dateClass =
  'min-h-11 w-full min-w-0 rounded-xl border border-line bg-fill px-3 py-2 sm:min-h-0 font-display text-xs font-semibold text-ink shadow-sm transition-colors hover:border-accent/40 focus:outline-none'

const filterLabelClass = 'font-display text-[11px] font-semibold tracking-wider text-muted uppercase'

type Filters = {
  inicio: string
  fim: string
  setorId: string
  classeId: string
  cursoId: string
  trilhaId: string
}

function isoEmSaoPaulo(data = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(data)
}

function isoMenosDias(dias: number) {
  const [ano, mes, dia] = isoEmSaoPaulo().split('-').map(Number)
  const data = new Date(Date.UTC(ano, mes - 1, dia - dias))
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}-${String(data.getUTCDate()).padStart(2, '0')}`
}

type AttentionRow = {
  id: string
  userName: string
  sectorName: string | null
  courseTitle: string
  situation: 'Vencido' | 'Sem início'
  detail: string
  referenceAt: number
  sort: number
}

function referenceTimestamp(dateIso: string) {
  return dateIso.length === 10 ? new Date(`${dateIso}T12:00:00`).getTime() : new Date(dateIso).getTime()
}

function referenceLabel(row: AttentionRow) {
  if (row.detail === 'Sem prazo') return 'Sem prazo'
  return row.situation === 'Vencido' ? `Prazo ${row.detail}` : `Desde ${row.detail}`
}

function FilterDate({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: string
  min?: string
  max?: string
  onChange: (value: string) => void
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className={filterLabelClass}>{label}</span>
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
        className={dateClass}
        aria-label={label}
      />
    </label>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className={filterLabelClass}>{label}</span>
      <span className="relative block">
        <select value={value} onChange={(event) => onChange(event.target.value)} className={selectClass} aria-label={label}>
          {children}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted" />
      </span>
    </label>
  )
}

function percent(value: number | null) {
  return value == null ? '—' : `${value}%`
}

function ratingLabel(value: number | null) {
  return value == null ? '—' : value.toFixed(1).replace('.', ',')
}

function certificateDetail(cards: AdminIndicators['cards']) {
  if (cards.certificateCount === 0) return 'Nenhum emitido neste recorte'
  const parts = [
    cards.courseCertificateCount > 0
      ? `${cards.courseCertificateCount} de ${cards.courseCertificateCount === 1 ? 'curso' : 'cursos'}`
      : null,
    cards.trailCertificateCount > 0
      ? `${cards.trailCertificateCount} de ${cards.trailCertificateCount === 1 ? 'trilha' : 'trilhas'}`
      : null,
  ].filter(Boolean)
  return parts.join(' · ')
}

export function AdminIndicatorsPage() {
  const [filters, setFilters] = useState<Filters>({
    inicio: isoMenosDias(29),
    fim: isoEmSaoPaulo(),
    setorId: '',
    classeId: '',
    cursoId: '',
    trilhaId: '',
  })
  const [data, setData] = useState<AdminIndicators | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [openCard, setOpenCard] = useState<IndicatorCardKey | null>(null)
  const [openEngagedId, setOpenEngagedId] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(min-width: 640px)').matches)

  const load = useCallback(async () => {
    if (!filters.inicio || !filters.fim || filters.inicio > filters.fim) {
      setError('Informe um período válido, com a data de início até a data de fim.')
      setLoading(false)
      return
    }
    setError(null)
    setLoading(true)
    try {
      setData(
        await indicatorsAdminApi.get({
          inicio: filters.inicio,
          fim: filters.fim,
          setorId: filters.setorId ? Number(filters.setorId) : undefined,
          classeId: filters.classeId ? Number(filters.classeId) : undefined,
          cursoId: filters.cursoId || undefined,
          trilhaId: filters.trilhaId || undefined,
        }),
      )
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível carregar os indicadores.')
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    void load()
  }, [load])

  const attention = useMemo<AttentionRow[]>(() => {
    if (!data) return []
    const overdueIds = new Set(data.overdue.map((row) => row.id))
    return [
      ...data.overdue.map((row) => ({
        id: row.id,
        userName: row.userName,
        sectorName: row.sectorName,
        courseTitle: row.courseTitle,
        situation: 'Vencido' as const,
        detail: row.dueDate ? formatDate(row.dueDate) : 'Sem prazo',
        referenceAt: row.dueDate ? referenceTimestamp(row.dueDate) : 0,
        sort: 0,
      })),
      ...data.notStarted
        .filter((row) => !overdueIds.has(row.id))
        .map((row) => ({
          id: row.id,
          userName: row.userName,
          sectorName: row.sectorName,
          courseTitle: row.courseTitle,
          situation: 'Sem início' as const,
          detail: formatDate(row.assignedAt),
          referenceAt: referenceTimestamp(row.assignedAt),
          sort: 1,
        })),
    ]
  }, [data])

  const attentionColumns = useMemo<DataTableColumn<AttentionRow>[]>(
    () => [
      {
        key: 'userName',
        header: 'Colaborador',
        filterValues: (row) => [row.userName],
        render: (row) => <span className="font-medium text-ink">{row.userName}</span>,
      },
      {
        key: 'sectorName',
        header: 'Setor',
        filterValues: (row) => [row.sectorName ?? NO_SECTOR],
        emptyValues: [NO_SECTOR],
        render: (row) => row.sectorName ?? NO_SECTOR,
      },
      {
        key: 'courseTitle',
        header: 'Curso',
        filterValues: (row) => [row.courseTitle],
        render: (row) => row.courseTitle,
      },
      {
        key: 'situation',
        header: 'Situação',
        filterValues: (row) => [row.situation],
        sortValue: (row) => row.sort,
        sortLabels: { asc: 'Vencidos primeiro', desc: 'Sem início primeiro' },
        optionOrder: 'sort-asc',
        render: (row) => (
          <span className={cn('font-semibold', row.situation === 'Vencido' ? 'text-danger' : 'text-ink')}>{row.situation}</span>
        ),
      },
      {
        key: 'detail',
        header: 'Referência',
        filterValues: (row) => [referenceLabel(row)],
        sortValue: (row) => row.referenceAt,
        sortLabels: { asc: 'Mais antiga primeiro', desc: 'Mais recente primeiro' },
        optionOrder: 'sort-asc',
        emptyValues: ['Sem prazo'],
        className: 'whitespace-nowrap text-muted',
        render: (row) => referenceLabel(row),
      },
    ],
    [],
  )

  const cards = data
    ? [
        {
          key: 'provas' as const,
          label: 'Provas',
          value: percent(data.cards.examAverage),
          detail:
            data.cards.examApprovalRate == null ? 'Sem tentativas no período' : `${data.cards.examApprovalRate}% de aprovação`,
        },
        {
          key: 'avaliacao' as const,
          label: 'Avaliação',
          value: ratingLabel(data.cards.courseRating),
          detail:
            data.cards.ratingCount === 0
              ? 'Sem avaliações no período'
              : `${data.cards.ratingCount} ${data.cards.ratingCount === 1 ? 'avaliação' : 'avaliações'}`,
        },
        {
          key: 'certificados' as const,
          label: 'Certificados',
          value: String(data.cards.certificateCount),
          detail: certificateDetail(data.cards),
        },
      ]
    : []

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col pb-4 sm:pb-10">
      <div className="mb-5">
        <p className="font-display text-[11px] font-semibold tracking-widest text-accent uppercase">Governança</p>
        <h1 className="mt-1 font-display text-2xl leading-8 font-bold sm:text-[28px] sm:leading-9 tracking-tight text-ink">Indicadores</h1>
        <p className="mt-1 text-sm text-muted">Conclusão, avaliações e certificados da equipe.</p>
      </div>

      {error && !data ? (
        <Card className="flex flex-col items-center gap-4 p-8 text-center">
          <p className="text-sm text-muted">{error}</p>
          <Button variant="secondary" icon={<RefreshCw size={16} />} onClick={() => void load()}>
            Tentar novamente
          </Button>
        </Card>
      ) : !data ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <>
          <Card data-tour="indicators-filters" className="mb-4 p-4">
            <div className={cn('flex items-center justify-between gap-3', filtersOpen && 'mb-3')}>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-ink">Filtros</h2>
                <p className="truncate text-xs text-muted">
                  {filtersOpen
                    ? 'Período e recorte da equipe.'
                    : `${formatDate(filters.inicio)} a ${formatDate(filters.fim)}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {loading ? <Spinner className="h-5 w-5" /> : null}
                <Button
                  variant="secondary"
                  size="sm"
                  className="max-sm:h-11"
                  aria-expanded={filtersOpen}
                  aria-controls="indicators-filter-fields"
                  onClick={() => setFiltersOpen((open) => !open)}
                  icon={
                    <ChevronDown
                      size={16}
                      className={cn('transition-transform', filtersOpen && 'rotate-180')}
                    />
                  }
                >
                  {filtersOpen ? 'Recolher' : 'Expandir'}
                </Button>
              </div>
            </div>
            <div
              id="indicators-filter-fields"
              className={cn('grid-cols-2 gap-3 xl:grid-cols-6', filtersOpen ? 'grid' : 'hidden')}
            >
              <FilterDate
                label="Início"
                value={filters.inicio}
                max={filters.fim}
                onChange={(inicio) => setFilters((current) => ({ ...current, inicio }))}
              />
              <FilterDate
                label="Fim"
                value={filters.fim}
                min={filters.inicio}
                onChange={(fim) => setFilters((current) => ({ ...current, fim }))}
              />
              <FilterSelect
                label="Setor"
                value={filters.setorId}
                onChange={(setorId) => setFilters((current) => ({ ...current, setorId }))}
              >
                <option value="">Todos os setores</option>
                {data.filters.sectors.map((sector) => (
                  <option key={sector.id} value={sector.id}>
                    {sector.name}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Classe"
                value={filters.classeId}
                onChange={(classeId) => setFilters((current) => ({ ...current, classeId }))}
              >
                <option value="">Todas as classes</option>
                {data.filters.classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Curso"
                value={filters.cursoId}
                onChange={(cursoId) => setFilters((current) => ({ ...current, cursoId }))}
              >
                <option value="">Todos os cursos</option>
                {data.filters.courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Trilha"
                value={filters.trilhaId}
                onChange={(trilhaId) => setFilters((current) => ({ ...current, trilhaId }))}
              >
                <option value="">Todas as trilhas</option>
                {data.filters.trails.map((trail) => (
                  <option key={trail.id} value={trail.id}>
                    {trail.title}
                  </option>
                ))}
              </FilterSelect>
            </div>
          </Card>

          {error ? <p className="mb-4 text-sm text-danger">{error}</p> : null}

          {data.cards.assignedCount === 0 ? (
            <Card>
              <EmptyState
                icon={<BarChart3 size={24} />}
                title="Nenhuma destinação neste recorte"
                description="Ajuste os filtros ou destine cursos e trilhas para acompanhar o progresso da equipe."
              />
            </Card>
          ) : (
            <>
              <div data-tour="indicators-kpis" className="mb-4 grid grid-cols-2 gap-3 max-sm:[&>:last-child]:col-span-2 sm:grid-cols-3">
                {cards.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setOpenEngagedId(null)
                      setOpenCard(item.key)
                    }}
                    className="soaco-press rounded-2xl border border-line bg-elevated px-4 py-3 text-left shadow-card transition-colors hover:border-accent/40"
                    aria-label={`Ver detalhes de ${item.label}`}
                  >
                    <p className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">{item.label}</p>
                    <p className="mt-1 font-display text-2xl font-bold text-ink">{item.value}</p>
                    <p className="mt-0.5 text-xs text-muted">{item.detail}</p>
                  </button>
                ))}
              </div>

              <IndicatorCardModal
                card={openCard}
                engagedId={openEngagedId}
                data={data}
                onClose={() => {
                  setOpenCard(null)
                  setOpenEngagedId(null)
                }}
              />

              <IndicatorsCharts
                data={data}
                onStatusSelect={(status) => {
                  setOpenEngagedId(null)
                  setOpenCard(status)
                }}
                onStudentSelect={(studentId) => {
                  setOpenCard(null)
                  setOpenEngagedId(studentId)
                }}
              />

              <RatingCommentsChart data={data} />

              <section data-tour="indicators-attention">
                <h2 className="mb-2 font-display text-base font-semibold text-ink">Quem precisa de atenção</h2>
                <DataTable
                  rows={attention}
                  columns={attentionColumns}
                  rowKey={(row) => row.id}
                  search={{
                    placeholder: 'Buscar colaborador ou curso...',
                    text: (row) => `${row.userName} ${row.courseTitle} ${row.sectorName ?? ''}`,
                  }}
                  initialSort={{ key: 'situation', direction: 'asc' }}
                  emptyMessage="Ninguém pendente neste recorte."
                  itemLabel={{ singular: 'pendência', plural: 'pendências' }}
                  dense
                />
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
