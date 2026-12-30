import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpDown,
  Award,
  BadgeCheck,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LayoutGrid,
  List,
  Route,
  Search,
  Timer,
  TrendingUp,
  X,
} from 'lucide-react'
import { useCourseOpener } from '@/components/certificates/useCourseOpener'
import { CourseCard } from '@/components/content/CourseCard'
import { TrailCard } from '@/components/content/TrailCard'
import { CourseKpiOriginModal, type CourseKpiKey } from '@/components/courses/CourseKpiOriginModal'
import { AmigacoPose } from '@/components/ui/AmigacoPose'
import { useCatalog, useCourseSummary } from '@/context/CatalogContext'
import { instructorById } from '@/data/instructors'
import { useTrails } from '@/hooks/useTrails'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { formatMinutes, formatNumber } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { CourseStatus } from '@/types'

type Filter = 'todos' | CourseStatus
type SortKey = 'recentes' | 'progresso' | 'duracao' | 'pontuacao'
type ViewMode = 'grid' | 'list'

const PAGE_SIZE = 16

/** Fileiras do celular, na ordem em que o aluno costuma precisar. */
const shelves: { status: CourseStatus; title: string }[] = [
  { status: 'em_andamento', title: 'Para continuar' },
  { status: 'pendente', title: 'Para começar' },
  { status: 'concluido', title: 'Concluídos' },
]

const selectClass =
  'w-full cursor-pointer appearance-none truncate rounded-xl border border-line bg-fill py-2.5 pr-8 pl-3 font-display text-xs font-semibold text-ink shadow-sm transition-colors hover:border-accent/40 focus:outline-none sm:pr-9 sm:pl-4'

const sortLabels: Record<SortKey, string> = {
  recentes: 'Mais recentes',
  progresso: 'Progresso',
  duracao: 'Duração',
  pontuacao: 'Pontuação',
}

function normalize(text: string) {
  return text
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function SectionHeader({ icon, title, subtitle, count }: { icon: ReactNode; title: string; subtitle: string; count: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5 sm:gap-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-fill text-accent">
          {icon}
        </span>
        <div>
          <h2 className="font-display text-lg leading-tight font-semibold text-ink">{title}</h2>
          <p className="text-xs text-muted max-sm:hidden">{subtitle}</p>
        </div>
      </div>
      <span className="shrink-0 rounded-full border border-line bg-fill px-2.5 py-1 text-xs font-medium text-muted tabular-nums">
        {count}
      </span>
    </div>
  )
}

export function CoursesPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const busca = params.get('busca') ?? ''
  const { courses } = useCatalog()
  const summary = useCourseSummary()
  const courseCategories = useMemo(
    () => Array.from(new Set(courses.map((course) => course.category))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [courses],
  )
  const [query, setQuery] = useState(busca)

  useEffect(() => {
    setQuery(busca)
    setPage(1)
  }, [busca])
  const [filter, setFilter] = useState<Filter>('todos')
  const [category, setCategory] = useState('Todas')
  const [sort, setSort] = useState<SortKey>('recentes')
  const [view, setView] = useState<ViewMode>('grid')
  const isPhone = useMediaQuery('(max-width: 639px)')
  const [requestedPage, setPage] = useState(1)
  const tabsRef = useRef<HTMLDivElement>(null)
  const [openKpi, setOpenKpi] = useState<CourseKpiKey | null>(null)
  const { openCourse, element: courseOpener } = useCourseOpener()
  const { trails } = useTrails()
  const certificatesCount =
    courses.filter((course) => course.certificate?.code).length +
    trails.filter((trail) => trail.certificate.code).length

  const counts = useMemo(
    () => ({
      todos: courses.length,
      em_andamento: courses.filter((c) => c.status === 'em_andamento').length,
      pendente: courses.filter((c) => c.status === 'pendente').length,
      concluido: courses.filter((c) => c.status === 'concluido').length,
    }),
    [courses],
  )

  const filtered = useMemo(() => {
    const value = normalize(query.trim())
    const list = courses.filter((course) => {
      const matchesFilter = filter === 'todos' || course.status === filter
      const matchesCategory = category === 'Todas' || course.category === category
      const matchesQuery =
        !value ||
        normalize(course.title).includes(value) ||
        normalize(course.category).includes(value) ||
        normalize(instructorById[course.instructorId]?.name ?? '').includes(value)
      return matchesFilter && matchesCategory && matchesQuery
    })

    const sorted = [...list]
    if (sort === 'progresso') sorted.sort((a, b) => b.progress - a.progress)
    if (sort === 'duracao') sorted.sort((a, b) => b.durationHours - a.durationHours)
    if (sort === 'pontuacao') sorted.sort((a, b) => b.points - a.points)
    return sorted
  }, [category, courses, filter, query, sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)

  // Com busca ou filtro o aluno procura algo específico: a grade mostra mais resultados que as fileiras.
  const asShelves = isPhone && view === 'grid' && filter === 'todos' && category === 'Todas' && !query.trim()

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const rangeStart = filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(filtered.length, page * PAGE_SIZE)

  // Qualquer mudança de filtro volta para a primeira página.
  const changeQuery = (value: string) => {
    setQuery(value)
    setPage(1)
  }
  const changeFilter = (value: Filter) => {
    setFilter(value)
    setPage(1)
  }
  const changeCategory = (value: string) => {
    setCategory(value)
    setPage(1)
  }
  const changeSort = (value: SortKey) => {
    setSort(value)
    setPage(1)
  }

  const inProgress = summary.inProgress
  const notStarted = summary.pending
  const remainingMinutes = Math.round(
    inProgress.reduce((sum, c) => sum + c.durationHours * 60 * (1 - c.progress / 100), 0),
  )
  const notStartedMinutes = Math.round(notStarted.reduce((sum, c) => sum + c.durationHours * 60, 0))
  const inProgressAverage = Math.round(
    inProgress.reduce((sum, c) => sum + c.progress, 0) / Math.max(1, inProgress.length),
  )
  const annualPercent = summary.goalPercent

  const tabs: { value: Filter; label: string }[] = [
    { value: 'todos', label: `Todos (${counts.todos})` },
    { value: 'em_andamento', label: `Em andamento (${counts.em_andamento})` },
    { value: 'pendente', label: `Não iniciados (${counts.pendente})` },
    { value: 'concluido', label: `Concluídos (${counts.concluido})` },
  ]

  // A linha de filtros rola para o lado: a situação escolhida (também pelo "Ver todos") precisa aparecer.
  useEffect(() => {
    const strip = tabsRef.current
    const active = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip || !active) return
    const offset = active.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft
    strip.scrollTo({ left: filter === 'todos' ? 0 : offset - 16, behavior: 'smooth' })
  }, [filter])

  const categorySelect = (
    <div className="relative inline-block shrink-0 text-left">
      <select
        aria-label="Categoria"
        value={category}
        onChange={(event) => changeCategory(event.target.value)}
        className={cn(selectClass, 'max-sm:max-w-44')}
      >
        <option value="Todas">{isPhone ? 'Categorias' : 'Todas'}</option>
        {courseCategories.map((item) => (
          <option key={item} value={item}>{item}</option>
        ))}
      </select>
      <ChevronDown size={18} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted max-sm:right-2" />
    </div>
  )

  const sortSelect = (
    <div className="relative inline-block shrink-0 text-left">
      <select
        aria-label="Ordenar por"
        value={sort}
        onChange={(event) => changeSort(event.target.value as SortKey)}
        className={selectClass}
      >
        {(Object.keys(sortLabels) as SortKey[]).map((key) => (
          <option key={key} value={key}>{sortLabels[key]}</option>
        ))}
      </select>
      <ArrowUpDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted max-sm:right-2" />
    </div>
  )

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col pb-4 sm:pb-12">
      <div className="mb-5 flex flex-col justify-between gap-4 sm:mb-8 md:flex-row md:items-end">
        <div className="flex max-w-3xl flex-col">
          <div className="mb-1 flex items-center gap-2">
            <span className="font-display text-[11px] font-semibold tracking-widest text-accent uppercase">
              Universidade Só Aço
            </span>
          </div>
          <h1 className="font-display text-2xl leading-8 font-bold sm:text-[32px] sm:leading-10 tracking-tight text-ink">Meus cursos</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Continue seus cursos, conclua os obrigatórios e explore novos conteúdos.
          </p>
        </div>
        <div data-tour="courses-actions" className="hidden items-center gap-3 self-start sm:flex md:self-auto">
          <button
            type="button"
            onClick={() => setOpenKpi('certificados')}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-elevated px-4 py-2.5 font-display text-xs font-medium text-ink shadow-sm transition-colors hover:border-accent/40 hover:bg-fill"
          >
            <Award size={18} className="text-accent" />
            Certificados
          </button>
        </div>
      </div>

      <div data-tour="courses-kpis" className="soaco-shelf mb-7 grid grid-cols-2 gap-3 sm:mb-12 sm:gap-4 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setOpenKpi('em_andamento')}
          aria-label="Ver origem de Em andamento"
          className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-elevated p-3.5 text-left active:bg-fill sm:p-4 shadow-lg transition-all hover:border-accent/40"
        >
          <div className="mb-2 flex items-center justify-between gap-2 sm:mb-3">
            <span className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">Em andamento</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-fill text-accent">
              <Timer size={18} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl leading-8 font-bold text-ink">{inProgress.length}</span>
              <span className="text-xs text-muted">iniciados</span>
            </div>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-accent">
              <Clock3 size={14} />~{formatMinutes(remainingMinutes)} restantes
            </p>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-canvas">
            <div className="h-full rounded-full bg-accent" style={{ width: `${inProgressAverage}%` }} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOpenKpi('nao_iniciados')}
          aria-label="Ver origem de Não iniciados"
          className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-elevated p-3.5 text-left active:bg-fill sm:p-4 shadow-lg transition-all hover:border-accent/40"
        >
          <div className="mb-2 flex items-center justify-between gap-2 sm:mb-3">
            <span className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">Não iniciados</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-fill text-accent">
              <BookOpen size={18} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl leading-8 font-bold text-ink">{notStarted.length}</span>
              <span className="text-xs text-muted">destinados</span>
            </div>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-accent">
              <Clock3 size={14} />~{formatMinutes(notStartedMinutes)} para começar
            </p>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-canvas">
            <div className="h-full w-full rounded-full bg-accent/40" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOpenKpi('certificados')}
          aria-label="Ver origem de Certificados"
          className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-elevated p-3.5 text-left active:bg-fill sm:p-4 shadow-lg transition-all hover:border-accent-2/40"
        >
          <div className="mb-2 flex items-center justify-between gap-2 sm:mb-3">
            <span className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">Certificados</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-accent-2/30 bg-accent-2/15 text-accent-2">
              <BadgeCheck size={18} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl leading-8 font-bold text-ink">{certificatesCount}</span>
              <span className="text-xs text-muted">emitidos</span>
            </div>
            <span className="mt-1 flex items-center gap-1 font-display text-xs font-medium text-accent-2">
              Ver origem <ArrowRight size={14} />
            </span>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-canvas">
            <div className="h-full w-full rounded-full bg-accent-2" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOpenKpi('meta')}
          aria-label="Ver origem de Meta anual"
          className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-elevated p-3.5 text-left active:bg-fill sm:p-4 shadow-lg transition-all hover:border-accent/40"
        >
          <div className="mb-2 flex items-center justify-between gap-2 sm:mb-3">
            <span className="font-display text-[11px] font-semibold tracking-wider text-muted uppercase">Meta anual</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-fill text-accent">
              <TrendingUp size={18} />
            </div>
          </div>
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="font-display text-2xl leading-8 font-bold text-ink">{annualPercent}%</span>
              <span className="font-display text-xs font-medium text-muted">
                {summary.studiedHours}h / {formatNumber(summary.targetHours)}h
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full border border-line/60 bg-canvas">
              <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-strong" style={{ width: `${annualPercent}%` }} />
            </div>
          </div>
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-canvas">
            <div className="h-full rounded-full bg-accent" style={{ width: `${annualPercent}%` }} />
          </div>
        </button>
      </div>

      {trails.length > 0 ? (
        <section data-tour="courses-trails" className="mb-8 rounded-3xl border border-line bg-surface p-5 shadow-card max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none sm:p-6">
          <SectionHeader
            icon={<Route size={18} />}
            title="Minhas trilhas"
            subtitle="Sequências de cursos pensadas para você."
            count={`${trails.length} ${trails.length === 1 ? 'trilha' : 'trilhas'}`}
          />
          <div className="soaco-shelf soaco-shelf-trails grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {trails.map((trail) => (
              <TrailCard key={trail.id} trail={trail} onOpen={() => navigate(`/trilha/${trail.id}`)} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-3xl border border-line bg-surface p-5 shadow-card max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none sm:p-6">
        <SectionHeader
          icon={<BookOpen size={18} />}
          title="Cursos"
          subtitle="Todos os cursos destinados a você, inclusive os das trilhas."
          count={`${courses.length} ${courses.length === 1 ? 'curso' : 'cursos'}`}
        />

        <div className="mb-5 flex flex-col gap-3 sm:gap-4 sm:rounded-2xl sm:border sm:border-line sm:bg-elevated sm:p-4">
          <div data-tour="courses-filters" className="flex justify-between gap-2 sm:flex-col sm:gap-3 lg:flex-row lg:items-center">
            <label className="flex max-w-xl min-w-0 flex-1 items-center rounded-xl border border-line bg-fill px-3 py-2.5 sm:px-4 sm:py-2 shadow-inner transition-colors focus-within:border-accent/60">
              <Search size={20} className="mr-2 text-muted" />
              <input
                value={query}
                onChange={(event) => changeQuery(event.target.value)}
                placeholder="Buscar curso ou instrutor..."
                className="w-full bg-transparent text-xs text-ink placeholder:text-muted focus:outline-none"
              />
              {query ? (
                <button type="button" aria-label="Limpar busca" onClick={() => changeQuery('')} className="text-muted hover:text-ink">
                  <X size={18} />
                </button>
              ) : null}
            </label>

            <div className="flex shrink-0 items-center sm:flex-wrap sm:gap-3">
              {isPhone ? null : (
                <>
                  {categorySelect}
                  {sortSelect}
                  <div className="h-6 w-px bg-line" />
                </>
              )}
              <div className="flex items-center rounded-xl border border-line bg-fill p-1 shadow-inner">
                <button
                  type="button"
                  title="Visualização em grade"
                  onClick={() => setView('grid')}
                  className={cn('flex items-center justify-center rounded-lg p-2.5 transition-all sm:p-1.5', view === 'grid' ? 'bg-elevated text-accent shadow-sm' : 'text-muted hover:text-ink')}
                >
                  <LayoutGrid size={18} />
                </button>
                <button
                  type="button"
                  title="Visualização em lista"
                  onClick={() => setView('list')}
                  className={cn('flex items-center justify-center rounded-lg p-2.5 transition-all sm:p-1.5', view === 'list' ? 'bg-elevated text-accent shadow-sm' : 'text-muted hover:text-ink')}
                >
                  <List size={18} />
                </button>
              </div>
            </div>
          </div>

          {/* No celular os filtros e as situações dividem uma linha só, que rola para o lado. */}
          <div ref={tabsRef} data-tour="courses-tabs" className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] max-sm:-mx-4 max-sm:gap-2 max-sm:px-4 sm:pb-1 [&::-webkit-scrollbar]:hidden">
            {isPhone ? (
              <>
                {categorySelect}
                {sortSelect}
              </>
            ) : null}
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={filter === tab.value}
                onClick={() => changeFilter(tab.value)}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2.5 font-display sm:px-4 sm:py-1.5 text-xs whitespace-nowrap transition-colors',
                  filter === tab.value
                    ? 'border-accent bg-accent font-semibold text-accent-ink shadow-sm'
                    : 'border-transparent text-muted hover:border-line hover:bg-fill hover:text-ink',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {pageItems.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-7 text-center text-sm text-muted">
            <AmigacoPose pose="busca" className="h-24" />
            {courses.length === 0
              ? 'Nenhum curso foi destinado a você ainda.'
              : 'Nenhum curso encontrado com esses filtros.'}
          </div>
        ) : asShelves ? (
          <div data-tour="courses-grid" className="flex flex-col gap-6">
            {shelves.map((shelf) => {
              const items = filtered.filter((course) => course.status === shelf.status)
              if (items.length === 0) return null
              return (
                <section key={shelf.status} aria-label={shelf.title}>
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <h3 className="font-display text-base font-semibold text-ink">{shelf.title}</h3>
                    <button
                      type="button"
                      onClick={() => changeFilter(shelf.status)}
                      aria-label={`Ver todos: ${shelf.title}`}
                      className="-mr-2 flex min-h-11 shrink-0 items-center gap-0.5 px-2 font-display text-xs font-semibold text-accent"
                    >
                      Ver todos ({items.length}) <ChevronRight size={15} />
                    </button>
                  </div>
                  <div className="soaco-shelf soaco-shelf-courses">
                    {items.map((course) => (
                      <CourseCard key={course.id} course={course} onOpen={() => openCourse(course)} />
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        ) : (
          <div data-tour="courses-grid" className={cn(view === 'grid' ? 'grid grid-cols-2 gap-3 overflow-visible sm:px-1 sm:pt-2 max-sm:[&_.aspect-video]:aspect-[4/3] lg:grid-cols-3 xl:grid-cols-4' : 'flex flex-col gap-1')}>
            {pageItems.map((course) => (
              <CourseCard key={course.id} course={course} view={view} onOpen={() => openCourse(course)} />
            ))}
          </div>
        )}

        <div className={cn('mt-4 flex items-center justify-between gap-4 border-t border-line pt-4 sm:mt-6 sm:pt-5', asShelves && 'hidden')}>
          <div className="text-xs text-muted">
            Exibindo <span className="font-bold text-ink">{rangeStart}-{rangeEnd}</span> de{' '}
            <span className="font-bold text-ink">{filtered.length}</span> cursos
          </div>
          <div className={cn('flex items-center gap-1', totalPages === 1 && 'max-sm:hidden')}>
            <button
              type="button"
              aria-label="Página anterior"
              disabled={page === 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="rounded-xl border border-line bg-fill p-3 text-muted transition-colors hover:text-ink disabled:opacity-40 sm:p-2 sm:disabled:opacity-70"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="px-2 text-xs whitespace-nowrap text-muted sm:hidden">
              {page} de {totalPages}
            </span>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
              <button
                key={number}
                type="button"
                onClick={() => setPage(number)}
                className={cn(
                  'hidden h-9 w-9 items-center justify-center rounded-xl font-display text-xs transition-colors sm:flex',
                  number === page
                    ? 'bg-accent font-bold text-accent-ink shadow-md'
                    : 'border border-line bg-fill text-ink hover:border-accent/40',
                )}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              aria-label="Próxima página"
              disabled={page === totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              className="rounded-xl border border-line bg-fill p-3 text-ink transition-colors hover:border-accent/40 disabled:opacity-40 sm:p-2 sm:disabled:opacity-70"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <CourseKpiOriginModal
        card={openKpi}
        courses={courses}
        trails={trails}
        summary={summary}
        onClose={() => setOpenKpi(null)}
        onOpenCourse={openCourse}
      />
      {courseOpener}
    </div>
  )
}
